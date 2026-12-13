import crypto from "node:crypto";
import {
  normalizeThaiNationalId,
  validateThaiNationalId,
} from "./trade-in-pricing";

export type KycCryptoErrorCode =
  | "KYC_CONFIG_INVALID"
  | "KYC_INVALID_ID"
  | "KYC_DECRYPT_FAILED";

export class KycCryptoError extends Error {
  readonly code: KycCryptoErrorCode;

  constructor(code: KycCryptoErrorCode, message: string) {
    super(message);
    this.name = "KycCryptoError";
    this.code = code;
  }
}

const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Parses and strictly validates a 32-byte base64 key (AES-256-GCM key or HMAC pepper).
 * Fails closed on empty, malformed base64, or incorrect byte length.
 */
export function parse32ByteBase64Key(
  raw: string | undefined,
  envName: string
): Buffer {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    throw new KycCryptoError(
      "KYC_CONFIG_INVALID",
      `Missing required environment variable ${envName}`
    );
  }
  if (trimmed.length % 4 !== 0 || !BASE64_REGEX.test(trimmed)) {
    throw new KycCryptoError(
      "KYC_CONFIG_INVALID",
      `Invalid base64 encoding in ${envName}`
    );
  }
  const buf = Buffer.from(trimmed, "base64");
  if (buf.length !== 32) {
    throw new KycCryptoError(
      "KYC_CONFIG_INVALID",
      `${envName} must decode to exactly 32 bytes (got ${buf.length})`
    );
  }
  return buf;
}

export function assertKycCryptoConfig(
  env: NodeJS.ProcessEnv = process.env
): { aesKey: Buffer; hmacPepper: Buffer } {
  const aesKey = parse32ByteBase64Key(env.KYC_AES_KEY, "KYC_AES_KEY");
  const hmacPepper = parse32ByteBase64Key(env.KYC_HMAC_PEPPER, "KYC_HMAC_PEPPER");
  return { aesKey, hmacPepper };
}

export function validateKycCryptoAtStartup(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  try {
    assertKycCryptoConfig(env);
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown KYC crypto config error";
    console.error(
      `[KYC_CRYPTO_STARTUP_ERROR] ${msg} — KYC endpoints will return HTTP 503 while storefront remains available`
    );
    return false;
  }
}

/**
 * Produces the exact legacy SHA-256 hex digest of the normalized 13-digit Thai National ID
 * so blind-index HMACs match migrated legacy rows 1-for-1:
 *   HMAC-SHA256(KYC_HMAC_PEPPER, SHA256(normalized_id))
 */
export function sha256NormalizedIdHex(rawNationalId: string): string {
  const clean = normalizeThaiNationalId(rawNationalId);
  if (!validateThaiNationalId(clean)) {
    throw new KycCryptoError(
      "KYC_INVALID_ID",
      "เลขบัตรประชาชน 13 หลักไม่ถูกต้อง"
    );
  }
  return crypto.createHash("sha256").update(clean, "utf8").digest("hex");
}

export function computeKycHmacFromSha256Hex(
  sha256HexLower: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const normalizedHex = String(sha256HexLower || "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalizedHex)) {
    throw new KycCryptoError(
      "KYC_INVALID_ID",
      "Invalid SHA-256 hex digest for KYC blind index"
    );
  }
  const { hmacPepper } = assertKycCryptoConfig(env);
  return crypto
    .createHmac("sha256", hmacPepper)
    .update(normalizedHex, "utf8")
    .digest("hex");
}

export function computeKycNationalIdHmac(
  rawNationalId: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  return computeKycHmacFromSha256Hex(sha256NormalizedIdHex(rawNationalId), env);
}

export function verifyKycNationalIdHmac(
  rawNationalId: string,
  expectedHmacHex: string,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  const expectedNorm = String(expectedHmacHex || "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expectedNorm)) return false;
  const actualHex = computeKycNationalIdHmac(rawNationalId, env);
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedNorm, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Encrypts a validated 13-digit Thai National ID using AES-256-GCM:
 * - Fresh 12-byte random IV per encryption
 * - AAD bound to trade_in.id to prevent cross-row ciphertext swapping
 * - Output format: v1:<iv_b64>:<tag_b64>:<ciphertext_b64>
 */
export function encryptKycNationalId(
  rawNationalId: string,
  tradeInId: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const aadId = String(tradeInId || "").trim();
  if (!aadId) {
    throw new KycCryptoError(
      "KYC_INVALID_ID",
      "tradeInId is required for AAD binding"
    );
  }
  const clean = normalizeThaiNationalId(rawNationalId);
  if (!validateThaiNationalId(clean)) {
    throw new KycCryptoError(
      "KYC_INVALID_ID",
      "เลขบัตรประชาชน 13 หลักไม่ถูกต้อง"
    );
  }
  const { aesKey } = assertKycCryptoConfig(env);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv, {
    authTagLength: 16,
  });
  cipher.setAAD(Buffer.from(aadId, "utf8"));
  const ciphertext = Buffer.concat([
    cipher.update(clean, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${ciphertext.toString("base64")}`;
}

export function decryptKycNationalId(
  envelope: string,
  tradeInId: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const aadId = String(tradeInId || "").trim();
  if (!aadId) {
    throw new KycCryptoError(
      "KYC_DECRYPT_FAILED",
      "tradeInId is required for AAD verification"
    );
  }
  const { aesKey } = assertKycCryptoConfig(env);
  const parts = String(envelope || "").trim().split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new KycCryptoError(
      "KYC_DECRYPT_FAILED",
      "รูปแบบข้อมูลเข้ารหัส KYC ไม่ถูกต้อง"
    );
  }

  let iv: Buffer;
  let tag: Buffer;
  let ciphertext: Buffer;
  try {
    iv = Buffer.from(parts[1], "base64");
    tag = Buffer.from(parts[2], "base64");
    ciphertext = Buffer.from(parts[3], "base64");
  } catch {
    throw new KycCryptoError(
      "KYC_DECRYPT_FAILED",
      "ไม่สามารถถอดรหัสข้อมูล KYC ได้"
    );
  }

  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new KycCryptoError(
      "KYC_DECRYPT_FAILED",
      "ไม่สามารถถอดรหัสข้อมูล KYC ได้"
    );
  }

  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", aesKey, iv, {
      authTagLength: 16,
    });
    decipher.setAAD(Buffer.from(aadId, "utf8"));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    if (!validateThaiNationalId(plaintext)) {
      throw new Error("Decrypted payload failed national ID checksum");
    }
    return plaintext;
  } catch {
    throw new KycCryptoError(
      "KYC_DECRYPT_FAILED",
      "ไม่สามารถถอดรหัสข้อมูล KYC ได้ (Authentication tag หรือ AAD ไม่ถูกต้อง)"
    );
  }
}

export function sanitizeTradeInRow<T extends Record<string, unknown>>(
  row: T
): Omit<
  T,
  "kyc_national_id_encrypted" | "kyc_national_id_hmac" | "kyc_national_id_hash"
> {
  const clone = { ...row };
  delete clone.kyc_national_id_encrypted;
  delete clone.kyc_national_id_hmac;
  delete clone.kyc_national_id_hash;
  return clone;
}

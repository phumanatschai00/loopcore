import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  assertKycCryptoConfig,
  computeKycHmacFromSha256Hex,
  computeKycNationalIdHmac,
  decryptKycNationalId,
  encryptKycNationalId,
  KycCryptoError,
  sha256NormalizedIdHex,
  verifyKycNationalIdHmac,
} from "../src/lib/kyc-crypto.ts";

const BASE = "http://localhost:3000";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

async function loginAs(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, `Missing cookie for ${email}`);
  return cookie.split(";")[0];
}

async function run() {
  console.log("=== 1. PURE CRYPTO TESTS: AES-256-GCM & BLIND INDEX HMAC ===");
  assertKycCryptoConfig();
  const validId = "1101700203450";
  const rowIdA = "11111111-1111-4111-8111-111111111111";
  const rowIdB = "22222222-2222-4222-8222-222222222222";

  // 1a. Roundtrip + fresh random 12-byte IV
  const enc1 = encryptKycNationalId(validId, rowIdA);
  const enc2 = encryptKycNationalId(validId, rowIdA);
  assert.ok(enc1.startsWith("v1:"));
  assert.notEqual(enc1, enc2, "Each encryption must use a fresh random 12-byte IV");
  assert.equal(decryptKycNationalId(enc1, rowIdA), validId);
  assert.equal(decryptKycNationalId(enc2, rowIdA), validId);

  // 1b. Invalid checksum rejected before encrypt
  assert.throws(
    () => encryptKycNationalId("1101700203459", rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_INVALID_ID"
  );

  // 1c. Tampered tag or ciphertext fails decryption
  const parts = enc1.split(":");
  const tagBuf = Buffer.from(parts[2], "base64");
  tagBuf[0] ^= 0xff;
  const tamperedTag = `v1:${parts[1]}:${tagBuf.toString("base64")}:${parts[3]}`;
  assert.throws(
    () => decryptKycNationalId(tamperedTag, rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  const ctBuf = Buffer.from(parts[3], "base64");
  ctBuf[0] ^= 0xff;
  const tamperedCt = `v1:${parts[1]}:${parts[2]}:${ctBuf.toString("base64")}`;
  assert.throws(
    () => decryptKycNationalId(tamperedCt, rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  // 1d. Wrong AAD (another trade_in.id) fails decryption
  assert.throws(
    () => decryptKycNationalId(enc1, rowIdB),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  // 1e. Missing or invalid key fails closed
  assert.throws(
    () => assertKycCryptoConfig({ KYC_AES_KEY: "", KYC_HMAC_PEPPER: process.env.KYC_HMAC_PEPPER }),
    (err) => err instanceof KycCryptoError && err.code === "KYC_CONFIG_INVALID"
  );
  assert.throws(
    () =>
      assertKycCryptoConfig({
        KYC_AES_KEY: Buffer.from("short").toString("base64"),
        KYC_HMAC_PEPPER: process.env.KYC_HMAC_PEPPER,
      }),
    (err) => err instanceof KycCryptoError && err.code === "KYC_CONFIG_INVALID"
  );

  // 1f. Deterministic HMAC(pepper, SHA256(normalized_id)) & legacy match
  const h1 = computeKycNationalIdHmac(validId);
  const h2 = computeKycNationalIdHmac("1-1017-00203-45-0");
  assert.equal(h1, h2, "Normalized ID HMAC must be deterministic");
  const legacySha = sha256NormalizedIdHex(validId);
  assert.equal(computeKycHmacFromSha256Hex(legacySha), h1);
  assert.equal(verifyKycNationalIdHmac(validId, h1), true);
  assert.equal(verifyKycNationalIdHmac("1101700203468", h1), false);
  console.log("  Passed: AES-256-GCM roundtrip, tamper/AAD/key-fail-closed, and nested HMAC.");

  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdTradeInIds = [];
  const uploadedFiles = [];

  try {
    console.log("\n=== 2. MIGRATED LEGACY ROW MATCH & ONSITE UPGRADE ===");
    const legacyRow = await pool.query(
      "SELECT id, kyc_national_id_hmac, kyc_crypto_status FROM trade_ins WHERE kyc_crypto_status = 'legacy_hmac_only' LIMIT 1"
    );
    assert.ok(legacyRow.rows.length === 1, "Expected at least 1 legacy_hmac_only row");
    assert.equal(
      verifyKycNationalIdHmac(validId, legacyRow.rows[0].kyc_national_id_hmac),
      true,
      "Migrated legacy_hmac_only row must match 1101700203450"
    );

    const adminCookie = await loginAs("admin@loopcore.th", "Loop@2026!");
    const superCookie = await loginAs("superadmin@loopcore.th", "Loop@2026!");
    const salesCookie = await loginAs("sales@loopcore.th", "Loop@2026!");
    const techCookie = await loginAs("tech@loopcore.th", "Loop@2026!");
    const warehouseCookie = await loginAs("warehouse@loopcore.th", "Loop@2026!");
    const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");

    // Create a temporary legacy_hmac_only row to test mismatch + upgrade without mutating existing rows
    const custRes = await pool.query("SELECT id FROM customers LIMIT 1");
    const tmpLegacyRes = await pool.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_full_name, kyc_national_id_masked,
         kyc_national_id_hmac, kyc_crypto_status, pdpa_consent_accepted
       ) VALUES ($1,$2,'submitted','received_request',5000,6000,10,'store_credit','store_dropoff','Legacy Test','1-XXXX-XXXXX-X5-0',$3,'legacy_hmac_only',TRUE)
       RETURNING id`,
      [`TI-TMP-${Date.now()}`, custRes.rows[0].id, h1]
    );
    const tmpLegacyId = tmpLegacyRes.rows[0].id;
    createdTradeInIds.push(tmpLegacyId);

    // Mismatch -> 400 + audit log
    const mismatchRes = await fetch(`${BASE}/api/admin/trade-ins`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: salesCookie },
      body: JSON.stringify({
        tradeInId: tmpLegacyId,
        action: "upgrade_legacy_kyc",
        kycNationalId: "1101700203468",
      }),
    });
    assert.equal(mismatchRes.status, 400, "Mismatched ID onsite upgrade must return 400");

    // Match -> 200 -> aes_gcm_v1
    const matchRes = await fetch(`${BASE}/api/admin/trade-ins`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: salesCookie },
      body: JSON.stringify({
        tradeInId: tmpLegacyId,
        action: "upgrade_legacy_kyc",
        kycNationalId: validId,
      }),
    });
    assert.equal(matchRes.status, 200, "Matching ID onsite upgrade must return 200");
    console.log("  Passed: Legacy HMAC verification and onsite upgrade to aes_gcm_v1.");

    console.log("\n=== 3. REVEAL ENDPOINT RBAC, REASON, AUDIT LOG & RATE LIMIT ===");
    // Unauthenticated -> 401
    const revUnauth = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(revUnauth.status, 401);

    // Non-admin roles -> 403
    for (const [roleName, cookie] of [
      ["sales", salesCookie],
      ["technician", techCookie],
      ["warehouse", warehouseCookie],
      ["customer", memberCookie],
    ]) {
      const r = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ reason: "onsite_verification" }),
      });
      assert.equal(r.status, 403, `Role ${roleName} must receive 403 on reveal-kyc`);
    }

    // Missing / invalid reason -> 400
    const revBadReason = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({}),
    });
    assert.equal(revBadReason.status, 400, "Missing reason must return 400");

    // Valid reveal -> 200 + no-store + audit_logs without plaintext/ciphertext
    const revOk = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        "User-Agent": "verify-kyc-crypto-test",
      },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(revOk.status, 200);
    assert.ok(
      (revOk.headers.get("cache-control") || "").includes("no-store"),
      "reveal-kyc must return Cache-Control: no-store"
    );
    const revJson = await revOk.json();
    assert.equal(revJson.nationalId, validId);

    const auditCheck = await pool.query(
      `SELECT actor_email, actor_role, action, after_data
       FROM audit_logs
       WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_NATIONAL_ID_REVEALED'
       ORDER BY created_at DESC LIMIT 1`,
      [tmpLegacyId]
    );
    assert.equal(auditCheck.rows.length, 1, "Missing reveal audit log");
    const logSerialized = JSON.stringify(auditCheck.rows[0]);
    assert.equal(auditCheck.rows[0].after_data.reason, "onsite_verification");
    assert.equal(logSerialized.includes(validId), false, "Audit log leaked plaintext ID!");
    assert.equal(logSerialized.includes("v1:"), false, "Audit log leaked ciphertext!");
    assert.equal(logSerialized.includes(h1), false, "Audit log leaked HMAC!");

    // Rate limit test (20 per hour -> 21st returns 429)
    for (let i = 1; i < 20; i++) {
      const rr = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ reason: "dispute" }),
      });
      assert.equal(rr.status, 200, `Reveal #${i + 1} should succeed under rate limit`);
    }
    const revRateLimited = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ reason: "police_request" }),
    });
    assert.equal(revRateLimited.status, 429, "21st reveal within 1 hour must return 429");
    console.log("  Passed: Reveal RBAC (403), reason (400), audit log hygiene, no-store, and 20/h rate limit (429).");

    console.log("\n=== 4. KYC & SLIP FILE UPLOAD ACCESS CONTROL ===");
    for (const bucket of ["kyc", "slips"]) {
      const fd = new FormData();
      fd.append(
        "file",
        new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" }),
        "secret-1101700203450.png"
      );
      fd.append("bucket", bucket);
      const upRes = await fetch(`${BASE}/api/upload`, {
        method: "POST",
        headers: { Cookie: memberCookie },
        body: fd,
      });
      assert.equal(upRes.status, 200, `Upload to ${bucket} failed`);
      const upJson = await upRes.json();
      assert.match(upJson.filename, /^[0-9a-f]{32}\.png$/, "Filename must be random 32-hex");
      uploadedFiles.push(
        path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads", bucket, upJson.filename)
      );

      // Unauthenticated -> 401
      const getUnauth = await fetch(`${BASE}${upJson.url}`);
      assert.equal(getUnauth.status, 401, `Unauth GET ${upJson.url} must be 401`);

      // Non-admin -> 403
      const getCust = await fetch(`${BASE}${upJson.url}`, { headers: { Cookie: memberCookie } });
      assert.equal(getCust.status, 403, `Customer GET ${upJson.url} must be 403`);
      const getSales = await fetch(`${BASE}${upJson.url}`, { headers: { Cookie: salesCookie } });
      assert.equal(getSales.status, 403, `Sales GET ${upJson.url} must be 403`);

      // Admin -> 200 + no-store
      const getAdmin = await fetch(`${BASE}${upJson.url}`, { headers: { Cookie: adminCookie } });
      assert.equal(getAdmin.status, 200, `Admin GET ${upJson.url} must be 200`);
      assert.ok((getAdmin.headers.get("cache-control") || "").includes("no-store"));
    }
    console.log("  Passed: KYC & slips upload randomization, 401/403 isolation, and no-store headers.");

    console.log("\n=== 5. ZERO LEAKAGE ACROSS LIST & BACKUP APIS ===");
    for (const [ep, cookie] of [
      ["/api/trade-ins", memberCookie],
      ["/api/admin/trade-ins", adminCookie],
      ["/api/account/overview", memberCookie],
      ["/api/admin/backup", superCookie],
    ]) {
      const r = await fetch(`${BASE}${ep}`, { headers: { Cookie: cookie } });
      assert.equal(r.status, 200, `${ep} failed`);
      const txt = await r.text();
      assert.equal(txt.includes("kyc_national_id_encrypted"), false, `${ep} leaked encrypted column`);
      assert.equal(txt.includes("kyc_national_id_hmac"), false, `${ep} leaked hmac column`);
    }
    console.log("  Passed: 0 encrypted/hmac leakage across list, overview, and backup APIs.");
  } finally {
    for (const f of uploadedFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
    await pool.query(
      "DELETE FROM audit_logs WHERE entity_id = ANY($1::text[])",
      [createdTradeInIds]
    );
    await pool.query(
      "DELETE FROM trade_ins WHERE id = ANY($1::uuid[])",
      [createdTradeInIds]
    );
    await pool.end();
  }

  console.log("\nALL KYC CRYPTO & COMPLIANCE CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

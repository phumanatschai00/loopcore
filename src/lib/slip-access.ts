import crypto from "node:crypto";

export const SLIP_GRANT_COOKIE = "loopcore_slip_grants";
const UPLOAD_GRANT_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_GRANTS = 18;

export type UploadGrantBucket = "slips" | "trade-ins" | "repairs";

interface UploadGrantEntry {
  b?: UploadGrantBucket;
  f: string;
  cid: string | null;
  exp: number;
}

function getSecret(): string {
  return process.env.AUTH_SECRET || "loopcore-dev-secret-change-in-production";
}

function signPayload(b64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(b64)
    .digest("base64url");
}

export function parseSlipGrantsCookie(
  cookieValue: string | undefined
): UploadGrantEntry[] {
  if (!cookieValue || !cookieValue.includes(".")) return [];
  const [b64, sig] = cookieValue.split(".", 2);
  if (!b64 || !sig) return [];

  const expected = signPayload(b64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return [];
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(b64, "base64url").toString("utf8")
    ) as { grants?: UploadGrantEntry[] };
    const now = Date.now();
    return Array.isArray(parsed.grants)
      ? parsed.grants.filter(
          (g) =>
            typeof g?.f === "string" &&
            typeof g?.exp === "number" &&
            g.exp > now
        )
      : [];
  } catch {
    return [];
  }
}

export function appendUploadGrantCookieValue(
  existingValue: string | undefined,
  bucket: UploadGrantBucket,
  filename: string,
  customerId: string | null
): string {
  const existing = parseSlipGrantsCookie(existingValue).filter(
    (g) => !((g.b ?? "slips") === bucket && g.f === filename)
  );
  const next: UploadGrantEntry[] = [
    {
      b: bucket,
      f: filename,
      cid: customerId,
      exp: Date.now() + UPLOAD_GRANT_TTL_MS,
    },
    ...existing,
  ].slice(0, MAX_GRANTS);

  const b64 = Buffer.from(JSON.stringify({ grants: next }), "utf8").toString(
    "base64url"
  );
  return `${b64}.${signPayload(b64)}`;
}

export function appendSlipGrantCookieValue(
  existingValue: string | undefined,
  filename: string,
  customerId: string | null
): string {
  return appendUploadGrantCookieValue(existingValue, "slips", filename, customerId);
}

export function hasValidUploadGrant(
  cookieValue: string | undefined,
  bucket: UploadGrantBucket,
  filename: string,
  sessionCustomerId: string | null | undefined,
  isLoggedIn: boolean
): "allow" | "unauth" | "forbidden" {
  const grants = parseSlipGrantsCookie(cookieValue);
  const match = grants.find(
    (g) => (g.b ?? "slips") === bucket && g.f === filename
  );
  if (!match) {
    return isLoggedIn ? "forbidden" : "unauth";
  }

  if (match.cid !== null) {
    if (!isLoggedIn) return "unauth";
    return sessionCustomerId === match.cid ? "allow" : "forbidden";
  }

  return !isLoggedIn ? "allow" : "forbidden";
}

export function hasValidSlipGrant(
  cookieValue: string | undefined,
  filename: string,
  sessionCustomerId: string | null | undefined,
  isLoggedIn: boolean
): "allow" | "unauth" | "forbidden" {
  return hasValidUploadGrant(
    cookieValue,
    "slips",
    filename,
    sessionCustomerId,
    isLoggedIn
  );
}

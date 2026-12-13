import crypto from "node:crypto";

export const SLIP_GRANT_COOKIE = "loopcore_slip_grants";
const SLIP_GRANT_TTL_MS = 2 * 60 * 60 * 1000;
const MAX_GRANTS = 6;

interface SlipGrantEntry {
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
): SlipGrantEntry[] {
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
    ) as { grants?: SlipGrantEntry[] };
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

export function appendSlipGrantCookieValue(
  existingValue: string | undefined,
  filename: string,
  customerId: string | null
): string {
  const existing = parseSlipGrantsCookie(existingValue).filter(
    (g) => g.f !== filename
  );
  const next: SlipGrantEntry[] = [
    {
      f: filename,
      cid: customerId,
      exp: Date.now() + SLIP_GRANT_TTL_MS,
    },
    ...existing,
  ].slice(0, MAX_GRANTS);

  const b64 = Buffer.from(JSON.stringify({ grants: next }), "utf8").toString(
    "base64url"
  );
  return `${b64}.${signPayload(b64)}`;
}

export function hasValidSlipGrant(
  cookieValue: string | undefined,
  filename: string,
  sessionCustomerId: string | null | undefined,
  isLoggedIn: boolean
): "allow" | "unauth" | "forbidden" {
  const grants = parseSlipGrantsCookie(cookieValue);
  const match = grants.find((g) => g.f === filename);
  if (!match) {
    return isLoggedIn ? "forbidden" : "unauth";
  }

  if (match.cid !== null) {
    if (!isLoggedIn) return "unauth";
    return sessionCustomerId === match.cid ? "allow" : "forbidden";
  }

  return !isLoggedIn ? "allow" : "forbidden";
}

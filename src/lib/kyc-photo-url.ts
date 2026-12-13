import crypto from "node:crypto";
import { queryOne } from "@/lib/db";

export const KYC_HOURLY_QUOTA_LIMIT = 20;
export const KYC_PHOTO_URL_TTL_SECONDS = 60;

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    "loopcore_super_secret_hmac_key_2026_change_in_production_9f8a7b6c5d4e"
  );
}

function normalizeBucketAndFilename(photoPath: string): string {
  const clean = photoPath.split("?")[0].trim();
  const prefix = "/api/uploads/";
  if (clean.startsWith(prefix)) {
    return clean.slice(prefix.length);
  }
  return clean.replace(/^\/+/, "");
}

function signKycPhotoPayload(
  bucketAndFilename: string,
  tradeInId: string,
  actorUserId: string,
  expMs: number
): string {
  const payload = `${bucketAndFilename}|${tradeInId}|${actorUserId}|${expMs}`;
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
}

/**
 * Counts ONLY successful KYC reveal and KYC photo URL issue events in the trailing 1 hour.
 * Forbidden (403) and rate-limited (429) audit entries do NOT consume quota.
 */
export async function getKycHourlyUsageCount(userId: string): Promise<number> {
  const row = await queryOne<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt
     FROM audit_logs
     WHERE actor_user_id = $1
       AND action IN ('TRADE_IN_KYC_NATIONAL_ID_REVEALED', 'TRADE_IN_KYC_PHOTO_URL_ISSUED')
       AND created_at > NOW() - INTERVAL '1 hour'`,
    [userId]
  );
  return row?.cnt ?? 0;
}

export function createSignedKycPhotoUrl(params: {
  photoPath: string;
  tradeInId: string;
  actorUserId: string;
  ttlSeconds?: number;
}): { signedUrl: string; expiresInSeconds: number; expiresAt: string } {
  const ttlSeconds = params.ttlSeconds ?? KYC_PHOTO_URL_TTL_SECONDS;
  const expMs = Date.now() + ttlSeconds * 1000;
  const bucketAndFilename = normalizeBucketAndFilename(params.photoPath);
  const sig = signKycPhotoPayload(
    bucketAndFilename,
    params.tradeInId,
    params.actorUserId,
    expMs
  );

  const search = new URLSearchParams({
    tid: params.tradeInId,
    uid: params.actorUserId,
    exp: String(expMs),
    sig,
  });

  return {
    signedUrl: `/api/uploads/${bucketAndFilename}?${search.toString()}`,
    expiresInSeconds: ttlSeconds,
    expiresAt: new Date(expMs).toISOString(),
  };
}

export function verifySignedKycPhotoRequest(params: {
  bucketAndFilename: string;
  tid: string;
  uid: string;
  exp: string;
  sig: string;
  currentUserId: string;
}): boolean {
  const { bucketAndFilename, tid, uid, exp, sig, currentUserId } = params;
  if (!bucketAndFilename || !tid || !uid || !exp || !sig || !currentUserId) {
    return false;
  }
  if (uid !== currentUserId) {
    return false;
  }

  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || Date.now() > expMs) {
    return false;
  }

  const expectedSig = signKycPhotoPayload(bucketAndFilename, tid, uid, expMs);
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

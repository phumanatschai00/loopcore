import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  assertKycCryptoConfig,
  decryptKycNationalId,
  KycCryptoError,
} from "@/lib/kyc-crypto";

const REVEAL_ALLOWED_ROLES = new Set(["super_admin", "admin"]);
const REVEAL_RATE_LIMIT_PER_HOUR = 20;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

const revealSchema = z.object({
  reason: z.enum(["police_request", "dispute", "onsite_verification"]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบ" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;
  const userAgent = req.headers.get("user-agent") || null;
  const { id } = await context.params;

  if (!REVEAL_ALLOWED_ROLES.has(user.roleCode)) {
    await recordAuditLog({
      actor: user,
      action: "TRADE_IN_KYC_REVEAL_FORBIDDEN",
      entityType: "trade_in",
      entityId: id,
      ipAddress,
      afterData: { userAgent },
    });
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์เปิดดูเลขบัตรประชาชนเต็ม (เฉพาะ Super Admin / Admin)" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "รูปแบบคำขอไม่ถูกต้อง" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = revealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "กรุณาระบุเหตุผลที่ถูกต้อง (police_request | dispute | onsite_verification)",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    assertKycCryptoConfig();
  } catch {
    return NextResponse.json(
      { error: "ระบบถอดรหัส KYC ไม่พร้อมใช้งานชั่วคราว" },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const rateRow = await queryOne<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt
     FROM audit_logs
     WHERE actor_user_id = $1
       AND action = 'TRADE_IN_KYC_NATIONAL_ID_REVEALED'
       AND created_at > NOW() - INTERVAL '1 hour'`,
    [user.id]
  );
  if ((rateRow?.cnt ?? 0) >= REVEAL_RATE_LIMIT_PER_HOUR) {
    await recordAuditLog({
      actor: user,
      action: "TRADE_IN_KYC_REVEAL_RATE_LIMITED",
      entityType: "trade_in",
      entityId: id,
      ipAddress,
      afterData: { reason: parsed.data.reason, userAgent },
    });
    return NextResponse.json(
      { error: "เกินโควตาการเปิดดูเลขบัตรประชาชน (สูงสุด 20 ครั้ง/ชั่วโมง)" },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const row = await queryOne<{
    id: string;
    request_number: string;
    kyc_national_id_encrypted: string | null;
    kyc_crypto_status: string;
  }>(
    `SELECT id, request_number, kyc_national_id_encrypted, kyc_crypto_status
     FROM trade_ins
     WHERE id = $1`,
    [id]
  );

  if (!row) {
    return NextResponse.json(
      { error: "ไม่พบคำขอ Trade-in" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (!row.kyc_national_id_encrypted || row.kyc_crypto_status !== "aes_gcm_v1") {
    return NextResponse.json(
      {
        error:
          row.kyc_crypto_status === "legacy_hmac_only"
            ? "รายการนี้เป็นข้อมูลเก่าแบบ legacy_hmac_only ต้องยืนยันตัวตนหน้างานเพื่อเข้ารหัสก่อน"
            : "รายการนี้ยังไม่มีข้อมูลเลขบัตรประชาชนที่เข้ารหัสไว้",
      },
      { status: 409, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const nationalId = decryptKycNationalId(row.kyc_national_id_encrypted, row.id);

    await recordAuditLog({
      actor: user,
      action: "TRADE_IN_KYC_NATIONAL_ID_REVEALED",
      entityType: "trade_in",
      entityId: row.id,
      ipAddress,
      afterData: {
        requestNumber: row.request_number,
        reason: parsed.data.reason,
        revealedAt: new Date().toISOString(),
        ipAddress,
        userAgent,
      },
    });

    return NextResponse.json(
      {
        nationalId,
        requestNumber: row.request_number,
        expiresInSeconds: 30,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    if (err instanceof KycCryptoError) {
      return NextResponse.json(
        { error: err.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }
    return NextResponse.json(
      { error: "ไม่สามารถถอดรหัสข้อมูล KYC ได้" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

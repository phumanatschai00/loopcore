import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { canViewTradeInKycFile } from "@/lib/rbac";
import {
  createSignedKycPhotoUrl,
  getKycHourlyUsageCount,
  KYC_HOURLY_QUOTA_LIMIT,
} from "@/lib/kyc-photo-url";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "Referrer-Policy": "no-referrer",
};

const requestSchema = z.object({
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

  if (!canViewTradeInKycFile(user.roleCode, user.permissions)) {
    await recordAuditLog({
      actor: user,
      action: "TRADE_IN_KYC_PHOTO_URL_FORBIDDEN",
      entityType: "trade_in",
      entityId: id,
      ipAddress,
      afterData: { userAgent },
    });
    return NextResponse.json(
      { error: "ไม่มีสิทธิ์ขอดูรูปภาพบัตรประชาชน KYC" },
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

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "กรุณาระบุเหตุผลที่ถูกต้อง (police_request | dispute | onsite_verification)",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const row = await queryOne<{
    id: string;
    request_number: string;
    kyc_id_photo_url: string | null;
  }>(
    `SELECT id, request_number, kyc_id_photo_url
     FROM trade_ins
     WHERE id = $1`,
    [id]
  );

  if (!row || !row.kyc_id_photo_url) {
    return NextResponse.json(
      { error: "ไม่พบคำขอ Trade-in หรือไม่มีรูปภาพบัตรประชาชน KYC" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const hourlyUsed = await getKycHourlyUsageCount(user.id);
  if (hourlyUsed >= KYC_HOURLY_QUOTA_LIMIT) {
    await recordAuditLog({
      actor: user,
      action: "TRADE_IN_KYC_PHOTO_URL_RATE_LIMITED",
      entityType: "trade_in",
      entityId: row.id,
      ipAddress,
      afterData: {
        requestNumber: row.request_number,
        reason: parsed.data.reason,
        userAgent,
      },
    });
    return NextResponse.json(
      { error: "เกินโควตาการเข้าถึงข้อมูล KYC (สูงสุด 20 ครั้ง/ชั่วโมง)" },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  const { signedUrl, expiresInSeconds, expiresAt } = createSignedKycPhotoUrl({
    photoPath: row.kyc_id_photo_url,
    tradeInId: row.id,
    actorUserId: user.id,
  });

  await recordAuditLog({
    actor: user,
    action: "TRADE_IN_KYC_PHOTO_URL_ISSUED",
    entityType: "trade_in",
    entityId: row.id,
    ipAddress,
    afterData: {
      requestNumber: row.request_number,
      reason: parsed.data.reason,
      expiresAt,
      expiresInSeconds,
      userAgent,
    },
  });

  return NextResponse.json(
    {
      signedUrl,
      expiresInSeconds,
      expiresAt,
      requestNumber: row.request_number,
    },
    { headers: NO_STORE_HEADERS }
  );
}

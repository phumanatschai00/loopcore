import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { queryOne } from "@/lib/db";
import { canVerifyPaymentSlip, canViewTradeInKycFile } from "@/lib/rbac";
import { hasValidSlipGrant, SLIP_GRANT_COOKIE } from "@/lib/slip-access";

const UPLOAD_ROOT =
  process.env.UPLOAD_DIR || "/home/antigravity/loopcore/storage/uploads";

const MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  const safeSegments = segments.map((s) => path.basename(s));
  const resolved = path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT, ...safeSegments);

  if (!resolved.startsWith(path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT))) {
    return NextResponse.json(
      { error: "Invalid path" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const bucket = safeSegments[0] || "";
  const filename = safeSegments[safeSegments.length - 1] || "";
  const requestedUrl = `/api/uploads/${safeSegments.join("/")}`;
  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;
  const userAgent = req.headers.get("user-agent") || null;
  const tokenParam = req.nextUrl.searchParams.get("token")?.trim() || "";

  let isKycDocument = bucket === "kyc";
  let linkedTradeIn: { id: string; request_number: string } | null = null;
  if (isKycDocument || bucket === "trade-ins") {
    linkedTradeIn = await queryOne<{ id: string; request_number: string }>(
      "SELECT id, request_number FROM trade_ins WHERE kyc_id_photo_url = $1 LIMIT 1",
      [requestedUrl]
    );
    if (linkedTradeIn) {
      isKycDocument = true;
    }
  }

  if (isKycDocument) {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!canViewTradeInKycFile(user.roleCode, user.permissions)) {
      await recordAuditLog({
        actor: user,
        action: "KYC_DOCUMENT_FILE_FORBIDDEN",
        entityType: "kyc_file",
        entityId: linkedTradeIn?.id || filename,
        ipAddress,
        afterData: {
          bucket,
          filename,
          requestNumber: linkedTradeIn?.request_number ?? null,
          userAgent,
        },
      });
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงเอกสารบัตรประชาชน KYC" },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      return NextResponse.json(
        { error: "Not found" },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    await recordAuditLog({
      actor: user,
      action: "KYC_DOCUMENT_FILE_VIEWED",
      entityType: "kyc_file",
      entityId: linkedTradeIn?.id || filename,
      ipAddress,
      afterData: {
        bucket,
        filename,
        requestNumber: linkedTradeIn?.request_number ?? null,
        userAgent,
      },
    });
  } else if (bucket === "slips") {
    const user = await getSessionUser();
    const isPaymentStaff = Boolean(
      user && canVerifyPaymentSlip(user.roleCode, user.permissions)
    );

    if (!isPaymentStaff) {
      const slipGrantCookie = req.cookies.get(SLIP_GRANT_COOKIE)?.value;
      const grantStatus = hasValidSlipGrant(
        slipGrantCookie,
        filename,
        user?.customerId,
        Boolean(user)
      );

      const linkedOrder = await queryOne<{
        id: string;
        order_number: string;
        customer_id: string | null;
        is_guest: boolean;
        guest_access_token: string | null;
      }>(
        `SELECT o.id, o.order_number, o.customer_id, o.is_guest, o.guest_access_token
         FROM payments p
         JOIN orders o ON o.id = p.order_id
         WHERE p.slip_image_url = $1
         ORDER BY p.created_at DESC
         LIMIT 1`,
        [requestedUrl]
      );

      if (linkedOrder) {
        const isMemberOwner = Boolean(
          user?.customerId && linkedOrder.customer_id === user.customerId
        );
        let isGuestOwner = false;
        if (linkedOrder.is_guest) {
          if (linkedOrder.guest_access_token && tokenParam) {
            const expectedBuf = Buffer.from(linkedOrder.guest_access_token, "utf8");
            const actualBuf = Buffer.from(tokenParam, "utf8");
            isGuestOwner =
              expectedBuf.length === actualBuf.length &&
              crypto.timingSafeEqual(expectedBuf, actualBuf);
          }
          if (!isGuestOwner && grantStatus === "allow") {
            isGuestOwner = true;
          }
        }

        if (!isMemberOwner && !isGuestOwner) {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงสลิปโอนเงินของคำสั่งซื้อนี้" },
            { status: user ? 403 : 401, headers: NO_STORE_HEADERS }
          );
        }
      } else {
        if (grantStatus === "unauth") {
          return NextResponse.json(
            { error: "กรุณาเข้าสู่ระบบ" },
            { status: 401, headers: NO_STORE_HEADERS }
          );
        }
        if (grantStatus === "forbidden") {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงสลิปโอนเงินนี้" },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      }
    }
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_MAP[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(resolved);

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      ...NO_STORE_HEADERS,
    },
  });
}

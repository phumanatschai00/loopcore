import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { queryOne } from "@/lib/db";
import {
  canVerifyPaymentSlip,
  canViewTradeInKycFile,
  hasRbacPermission,
} from "@/lib/rbac";
import { verifySignedKycPhotoRequest } from "@/lib/kyc-photo-url";
import { hasValidUploadGrant, SLIP_GRANT_COOKIE } from "@/lib/slip-access";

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
  "Referrer-Policy": "no-referrer",
};

const PUBLIC_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

const GUEST_SLIP_TOKEN_MAX_AGE_MS = 15 * 60 * 1000;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  const safeSegments = segments.map((s) => path.basename(s));
  const resolved = path.resolve(
    /*turbopackIgnore: true*/ UPLOAD_ROOT,
    ...safeSegments
  );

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

  const isPublicBucket = bucket === "products" || bucket === "banners";

  if (isKycDocument) {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const tid = req.nextUrl.searchParams.get("tid")?.trim() || "";
    const uid = req.nextUrl.searchParams.get("uid")?.trim() || "";
    const exp = req.nextUrl.searchParams.get("exp")?.trim() || "";
    const sig = req.nextUrl.searchParams.get("sig")?.trim() || "";

    if (!tid || !uid || !exp || !sig) {
      await recordAuditLog({
        actor: user,
        action: "KYC_DOCUMENT_FILE_DIRECT_BLOCKED",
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
        { error: "ไม่อนุญาตให้เข้าถึงไฟล์เอกสาร KYC โดยตรง ต้องใช้ Signed URL เท่านั้น" },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const hasPerm = canViewTradeInKycFile(user.roleCode, user.permissions);
    const sigValid = verifySignedKycPhotoRequest({
      bucketAndFilename: `${bucket}/${filename}`,
      tid,
      uid,
      exp,
      sig,
      currentUserId: user.id,
    });
    const dbMatch = Boolean(linkedTradeIn && linkedTradeIn.id === tid);

    if (!hasPerm || !sigValid || !dbMatch) {
      await recordAuditLog({
        actor: user,
        action: "KYC_DOCUMENT_FILE_FORBIDDEN",
        entityType: "kyc_file",
        entityId: linkedTradeIn?.id || filename,
        ipAddress,
        afterData: {
          bucket,
          filename,
          tid,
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
      entityId: linkedTradeIn!.id,
      ipAddress,
      afterData: {
        bucket,
        filename,
        requestNumber: linkedTradeIn!.request_number,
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
      const grantStatus = hasValidUploadGrant(
        slipGrantCookie,
        "slips",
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
        created_at: string;
      }>(
        `SELECT o.id, o.order_number, o.customer_id, o.is_guest, o.guest_access_token, o.created_at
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
          if (grantStatus === "allow") {
            isGuestOwner = true;
          } else if (linkedOrder.guest_access_token && tokenParam) {
            const expectedBuf = Buffer.from(linkedOrder.guest_access_token, "utf8");
            const actualBuf = Buffer.from(tokenParam, "utf8");
            const tokenMatches =
              expectedBuf.length === actualBuf.length &&
              crypto.timingSafeEqual(expectedBuf, actualBuf);
            const orderAgeMs =
              Date.now() - new Date(linkedOrder.created_at).getTime();
            if (tokenMatches && orderAgeMs <= GUEST_SLIP_TOKEN_MAX_AGE_MS) {
              isGuestOwner = true;
            }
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
  } else if (bucket === "trade-ins") {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    const canManage = hasRbacPermission(
      user.roleCode,
      user.permissions,
      "trade_ins.manage"
    );
    if (!canManage) {
      const linkedItem = await queryOne<{ customer_id: string | null }>(
        `SELECT t.customer_id
         FROM trade_in_items ti
         JOIN trade_ins t ON t.id = ti.trade_in_id
         WHERE ti.photos @> $1::jsonb
         LIMIT 1`,
        [JSON.stringify([requestedUrl])]
      );
      if (linkedItem) {
        if (!user.customerId || linkedItem.customer_id !== user.customerId) {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงรูปภาพ Trade-in นี้" },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      } else {
        const grantStatus = hasValidUploadGrant(
          req.cookies.get(SLIP_GRANT_COOKIE)?.value,
          "trade-ins",
          filename,
          user.customerId,
          true
        );
        if (grantStatus !== "allow") {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงรูปภาพ Trade-in นี้" },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      }
    }
  } else if (bucket === "repairs") {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    const canManage = hasRbacPermission(
      user.roleCode,
      user.permissions,
      "repairs.manage"
    );
    if (!canManage) {
      const linkedRepair = await queryOne<{ customer_id: string | null }>(
        `SELECT r.customer_id
         FROM repairs r
         WHERE r.photos @> $1::jsonb
         LIMIT 1`,
        [JSON.stringify([requestedUrl])]
      );
      if (linkedRepair) {
        if (!user.customerId || linkedRepair.customer_id !== user.customerId) {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงรูปภาพงานซ่อมนี้" },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      } else {
        const grantStatus = hasValidUploadGrant(
          req.cookies.get(SLIP_GRANT_COOKIE)?.value,
          "repairs",
          filename,
          user.customerId,
          true
        );
        if (grantStatus !== "allow") {
          return NextResponse.json(
            { error: "ไม่มีสิทธิ์เข้าถึงรูปภาพงานซ่อมนี้" },
            { status: 403, headers: NO_STORE_HEADERS }
          );
        }
      }
    }
  } else if (bucket === "general") {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (user.roleCode === "customer") {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงไฟล์ในหมวด general" },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  } else if (!isPublicBucket) {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404, headers: isPublicBucket ? PUBLIC_HEADERS : NO_STORE_HEADERS }
    );
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType = MIME_MAP[ext] || "application/octet-stream";
  const fileBuffer = fs.readFileSync(resolved);

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      ...(isPublicBucket ? PUBLIC_HEADERS : NO_STORE_HEADERS),
    },
  });
}

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit";
import { hasRbacPermission } from "@/lib/rbac";
import { compressUploadedImage } from "@/lib/image-compress";
import {
  appendUploadGrantCookieValue,
  SLIP_GRANT_COOKIE,
  type UploadGrantBucket,
} from "@/lib/slip-access";

const UPLOAD_ROOT =
  process.env.UPLOAD_DIR || "/home/antigravity/loopcore/storage/uploads";

const ALLOWED_BUCKETS = new Set([
  "slips",
  "kyc",
  "trade-ins",
  "repairs",
  "products",
  "banners",
  "general",
]);

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const MAX_BYTES_DEFAULT = 5 * 1024 * 1024;
const MAX_BYTES_GENERAL = 2 * 1024 * 1024;
const GENERAL_HOURLY_UPLOAD_LIMIT = 20;

function detectImageMagicType(buf: Buffer): "jpeg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg";
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

function isGrantBucket(bucket: string): bucket is UploadGrantBucket {
  return bucket === "slips" || bucket === "trade-ins" || bucket === "repairs";
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const formData = await req.formData();
    const file = formData.get("file");
    const bucketField = formData.get("bucket");
    const bucketRaw = bucketField === null ? "general" : String(bucketField).trim();

    if (!ALLOWED_BUCKETS.has(bucketRaw)) {
      return NextResponse.json(
        { error: "bucket ไม่ถูกต้อง" },
        { status: 400 }
      );
    }
    const bucket = bucketRaw;

    if (bucket !== "slips" && !user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนอัปโหลดไฟล์" },
        { status: 401 }
      );
    }

    if (bucket === "kyc" || bucket === "trade-ins") {
      const allowed =
        user!.roleCode === "customer" ||
        hasRbacPermission(user!.roleCode, user!.permissions, "trade_ins.manage");
      if (!allowed) {
        return NextResponse.json(
          { error: "ไม่มีสิทธิ์อัปโหลดไฟล์สำหรับ Trade-in / KYC" },
          { status: 403 }
        );
      }
    } else if (bucket === "repairs") {
      const allowed =
        user!.roleCode === "customer" ||
        hasRbacPermission(user!.roleCode, user!.permissions, "repairs.manage");
      if (!allowed) {
        return NextResponse.json(
          { error: "ไม่มีสิทธิ์อัปโหลดไฟล์สำหรับงานซ่อม" },
          { status: 403 }
        );
      }
    } else if (bucket === "products") {
      const canManageProducts =
        hasRbacPermission(user!.roleCode, user!.permissions, "products.manage") ||
        hasRbacPermission(user!.roleCode, user!.permissions, "qc.manage") ||
        hasRbacPermission(user!.roleCode, user!.permissions, "inventory.manage");
      if (!canManageProducts) {
        return NextResponse.json(
          { error: "ไม่มีสิทธิ์อัปโหลดรูปภาพสินค้า" },
          { status: 403 }
        );
      }
    } else if (bucket === "banners") {
      if (!hasRbacPermission(user!.roleCode, user!.permissions, "cms.manage")) {
        return NextResponse.json(
          { error: "ไม่มีสิทธิ์อัปโหลดรูปภาพแบนเนอร์" },
          { status: 403 }
        );
      }
    } else if (bucket === "general") {
      const isStaffAllowed =
        user!.roleCode !== "customer" &&
        (hasRbacPermission(user!.roleCode, user!.permissions, "cms.manage") ||
          hasRbacPermission(user!.roleCode, user!.permissions, "settings.manage"));
      if (!isStaffAllowed) {
        return NextResponse.json(
          { error: "ไม่มีสิทธิ์อัปโหลดไฟล์ในหมวด general" },
          { status: 403 }
        );
      }

      const rateRow = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM audit_logs
         WHERE actor_user_id = $1
           AND action = 'GENERAL_UPLOAD_CREATED'
           AND created_at > NOW() - INTERVAL '1 hour'`,
        [user!.id]
      );
      if ((rateRow?.cnt ?? 0) >= GENERAL_HOURLY_UPLOAD_LIMIT) {
        return NextResponse.json(
          { error: "เกินโควตาอัปโหลดไฟล์ general (สูงสุด 20 ครั้ง/ชั่วโมง)" },
          { status: 429 }
        );
      }
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์ที่อัปโหลด" },
        { status: 400 }
      );
    }

    const maxBytes = bucket === "general" ? MAX_BYTES_GENERAL : MAX_BYTES_DEFAULT;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            bucket === "general"
              ? "ขนาดไฟล์ต้องไม่เกิน 2 MB"
              : "ขนาดไฟล์ต้องไม่เกิน 5 MB",
        },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase() || ".png";
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพ .jpg, .jpeg, .png, .webp" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buf = Buffer.from(bytes);

    if (bucket === "general") {
      const magic = detectImageMagicType(buf);
      if (!magic) {
        return NextResponse.json(
          { error: "ไฟล์รูปภาพไม่ถูกต้อง (ไม่ผ่านการตรวจสอบ magic bytes)" },
          { status: 400 }
        );
      }
    }

    const compressed = await compressUploadedImage(buf, ext);

    const destDir = path.join(/*turbopackIgnore: true*/ UPLOAD_ROOT, bucket);
    fs.mkdirSync(destDir, { recursive: true });
    const filename = `${crypto.randomBytes(16).toString("hex")}${compressed.ext}`;
    const fullPath = path.join(/*turbopackIgnore: true*/ destDir, filename);

    fs.writeFileSync(fullPath, compressed.buffer);

    if (bucket === "general" && user) {
      await recordAuditLog({
        actor: user,
        action: "GENERAL_UPLOAD_CREATED",
        entityType: "upload",
        entityId: filename,
        afterData: {
          bucket,
          filename,
          size: compressed.compressedBytes,
          originalBytes: compressed.originalBytes,
        },
      });
    }

    const url = `/api/uploads/${bucket}/${filename}`;
    const res = NextResponse.json(
      {
        url,
        filename,
        bucket,
        compressed: compressed.compressed,
        originalBytes: compressed.originalBytes,
        compressedBytes: compressed.compressedBytes,
        savedPercent: compressed.savedPercent,
        width: compressed.width,
        height: compressed.height,
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );

    if (isGrantBucket(bucket)) {
      const nextCookieVal = appendUploadGrantCookieValue(
        req.cookies.get(SLIP_GRANT_COOKIE)?.value,
        bucket,
        filename,
        user?.customerId ?? null
      );
      res.cookies.set(SLIP_GRANT_COOKIE, nextCookieVal, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 7200,
      });
    }

    return res;
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "อัปโหลดไฟล์ไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

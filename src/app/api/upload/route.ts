import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  appendSlipGrantCookieValue,
  SLIP_GRANT_COOKIE,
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

const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg"]);

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const formData = await req.formData();
    const file = formData.get("file");
    const bucketRaw = String(formData.get("bucket") || "general");
    const bucket = ALLOWED_BUCKETS.has(bucketRaw) ? bucketRaw : "general";

    if (bucket !== "slips" && !user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนอัปโหลดไฟล์" },
        { status: 401 }
      );
    }

    if (
      bucket === "products" &&
      user &&
      user.roleCode !== "super_admin" &&
      !user.permissions.includes("products.manage")
    ) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์อัปโหลดรูปภาพสินค้า" },
        { status: 403 }
      );
    }

    if (
      bucket === "banners" &&
      user &&
      user.roleCode !== "super_admin" &&
      !user.permissions.includes("cms.manage")
    ) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์อัปโหลดรูปภาพแบนเนอร์" },
        { status: 403 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์ที่อัปโหลด" },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "ขนาดไฟล์ต้องไม่เกิน 5 MB" },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase() || ".png";
    if (!ALLOWED_EXT.has(ext)) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพ .jpg, .png, .webp, .svg" },
        { status: 400 }
      );
    }

    const destDir = path.join(/*turbopackIgnore: true*/ UPLOAD_ROOT, bucket);
    fs.mkdirSync(destDir, { recursive: true });
    const filename = `${crypto.randomBytes(16).toString("hex")}${ext}`;
    const fullPath = path.join(/*turbopackIgnore: true*/ destDir, filename);

    const bytes = await file.arrayBuffer();
    fs.writeFileSync(fullPath, Buffer.from(bytes));

    const url = `/api/uploads/${bucket}/${filename}`;
    const res = NextResponse.json(
      { url, filename, bucket },
      { headers: { "Cache-Control": "no-store, private" } }
    );

    if (bucket === "slips") {
      const nextCookieVal = appendSlipGrantCookieValue(
        req.cookies.get(SLIP_GRANT_COOKIE)?.value,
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

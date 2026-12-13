import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";

const UPLOAD_ROOT =
  process.env.UPLOAD_DIR || "/home/antigravity/loopcore/storage/uploads";

const ADMIN_ONLY_BUCKETS = new Set(["kyc", "slips"]);
const ADMIN_ROLES = new Set(["super_admin", "admin"]);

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
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  const safeSegments = segments.map((s) => path.basename(s));
  const resolved = path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT, ...safeSegments);

  if (!resolved.startsWith(path.resolve(/*turbopackIgnore: true*/ UPLOAD_ROOT))) {
    return NextResponse.json({ error: "Invalid path" }, { status: 403, headers: NO_STORE_HEADERS });
  }

  const bucket = safeSegments[0] || "";
  const requestedUrl = `/api/uploads/${safeSegments.join("/")}`;

  let requiresAdmin = ADMIN_ONLY_BUCKETS.has(bucket);
  if (!requiresAdmin && bucket === "trade-ins") {
    const kycLinked = await queryOne<{ id: string }>(
      "SELECT id FROM trade_ins WHERE kyc_id_photo_url = $1 LIMIT 1",
      [requestedUrl]
    );
    if (kycLinked) {
      requiresAdmin = true;
    }
  }

  if (requiresAdmin) {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบ" },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
    if (!ADMIN_ROLES.has(user.roleCode)) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงไฟล์เอกสาร KYC หรือสลิปโอนเงิน" },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE_HEADERS });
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

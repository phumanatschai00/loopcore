import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const BACKUP_DIR =
  process.env.BACKUP_DIR || "/home/antigravity/loopcore/storage/backups";

export async function GET(req: NextRequest) {
  const auth = await requireStaffPermission("settings.manage");
  if (auth.error) return auth.error;

  if (auth.user.roleCode !== "super_admin") {
    return NextResponse.json(
      { error: "อนุญาตเฉพาะ Super Admin ในการส่งออกข้อมูลสำรองระบบ" },
      { status: 403 }
    );
  }

  const tables = [
    "roles",
    "categories",
    "products",
    "inventory",
    "orders",
    "order_items",
    "payments",
    "shipments",
    "trade_ins",
    "repairs",
    "warranties",
    "promotions",
    "coupons",
    "settings",
  ];

  const snapshot: Record<string, unknown> = {
    generatedAt: new Date().toISOString(),
    generatedBy: auth.user.email,
    tables: {},
  };

  for (const t of tables) {
    const rows = await query<Record<string, unknown>>(`SELECT * FROM ${t}`);
    (snapshot.tables as Record<string, unknown>)[t] =
      t === "trade_ins"
        ? rows.map((r) => {
            const clone = { ...r };
            // Never export blind-index HMAC in JSON backups; encrypted KYC is included for super_admin recovery only.
            delete clone.kyc_national_id_hmac;
            delete clone.kyc_national_id_hash;
            return clone;
          })
        : rows;
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const fileName = `loopcore-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  const payload = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(path.join(/*turbopackIgnore: true*/ BACKUP_DIR, fileName), payload, "utf8");

  const ipAddress =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    null;
  const userAgent = req.headers.get("user-agent") || null;

  await recordAuditLog({
    actor: auth.user,
    action: "DATABASE_BACKUP_EXPORTED",
    entityType: "system",
    entityId: fileName,
    ipAddress,
    afterData: {
      fileName,
      includesEncryptedKyc: true,
      excludesHmac: true,
      userAgent,
    },
  });

  return new NextResponse(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store, private",
    },
  });
}

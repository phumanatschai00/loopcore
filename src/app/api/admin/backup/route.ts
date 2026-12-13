import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { sanitizeTradeInRow } from "@/lib/kyc-crypto";

const BACKUP_DIR =
  process.env.BACKUP_DIR || "/home/antigravity/loopcore/storage/backups";

export async function GET() {
  const auth = await requireStaffPermission("settings.manage");
  if (auth.error) return auth.error;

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
      t === "trade_ins" ? rows.map((r) => sanitizeTradeInRow(r)) : rows;
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const fileName = `loopcore-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  const payload = JSON.stringify(snapshot, null, 2);
  fs.writeFileSync(path.join(/*turbopackIgnore: true*/ BACKUP_DIR, fileName), payload, "utf8");

  await recordAuditLog({
    actor: auth.user,
    action: "DATABASE_BACKUP_EXPORTED",
    entityType: "system",
    entityId: fileName,
  });

  return new NextResponse(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store, private",
    },
  });
}

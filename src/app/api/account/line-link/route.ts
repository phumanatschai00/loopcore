import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const [uRow, logs] = await Promise.all([
    queryOne<{ line_user_id: string | null; line_notify_enabled: boolean }>(
      "SELECT line_user_id, line_notify_enabled FROM users WHERE id = $1",
      [auth.user.id]
    ),
    query(
      `SELECT id, event_type, reference_code, message, delivery_status, created_at
       FROM line_notification_logs
       WHERE user_id = $1
       ORDER BY created_at DESC LIMIT 10`,
      [auth.user.id]
    ),
  ]);

  const rawId = uRow?.line_user_id || "";
  const masked = rawId ? `${rawId.slice(0, 4)}••••${rawId.slice(-4)}` : null;

  return NextResponse.json({
    lineLinked: Boolean(uRow?.line_user_id),
    lineUserIdMasked: masked,
    lineNotifyEnabled: Boolean(uRow?.line_notify_enabled),
    recentLogs: logs,
  });
}

const linkSchema = z.object({
  lineUserId: z.string().min(3).max(120).optional(),
  lineNotifyEnabled: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = linkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูล LINE ไม่ถูกต้อง" }, { status: 400 });
  }

  const d = parsed.data;
  const generatedId = d.lineUserId?.trim() || `U_LINE_${auth.user.id.slice(0, 8)}`;

  await query(
    `UPDATE users
     SET line_user_id = COALESCE(NULLIF($1, ''), line_user_id),
         line_notify_enabled = COALESCE($2, TRUE),
         updated_at = NOW()
     WHERE id = $3`,
    [d.lineUserId ? generatedId : "", d.lineNotifyEnabled ?? true, auth.user.id]
  );

  const updated = await queryOne<{ line_user_id: string | null; line_notify_enabled: boolean }>(
    "SELECT line_user_id, line_notify_enabled FROM users WHERE id = $1",
    [auth.user.id]
  );

  // If user didn't have line_user_id yet and didn't pass one, set sandbox ID
  if (!updated?.line_user_id) {
    await query(
      `UPDATE users SET line_user_id = $1, line_notify_enabled = $2, updated_at = NOW() WHERE id = $3`,
      [generatedId, d.lineNotifyEnabled ?? true, auth.user.id]
    );
  }

  return NextResponse.json({
    ok: true,
    lineLinked: true,
    lineNotifyEnabled: d.lineNotifyEnabled ?? true,
    message: "บันทึกการเชื่อมต่อ LINE Official แล้ว",
  });
}

export async function DELETE() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  await query(
    `UPDATE users SET line_user_id = NULL, line_notify_enabled = FALSE, updated_at = NOW() WHERE id = $1`,
    [auth.user.id]
  );

  return NextResponse.json({
    ok: true,
    lineLinked: false,
    message: "ยกเลิกการเชื่อมต่อ LINE Official แล้ว",
  });
}

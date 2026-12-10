import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { hashPassword, requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("settings.manage");
  if (auth.error) return auth.error;

  const [settingsRows, roles, users, auditLogs] = await Promise.all([
    query("SELECT * FROM settings ORDER BY key ASC"),
    query(`
      SELECT r.*,
             COALESCE((SELECT json_agg(p.code ORDER BY p.code)
                       FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
                       WHERE rp.role_id = r.id), '[]'::json) AS permissions
      FROM roles r ORDER BY r.id ASC
    `),
    query(`
      SELECT u.id, u.email, u.full_name, u.phone, u.is_active, u.last_login_at, u.created_at,
             r.id AS role_id, r.code AS role_code, r.name AS role_name, r.name_th AS role_name_th
      FROM users u
      JOIN roles r ON r.id = u.role_id
      ORDER BY r.id ASC, u.created_at DESC
    `),
    query("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40"),
  ]);

  return NextResponse.json({ settings: settingsRows, roles, users, auditLogs });
}

const createStaffSchema = z.object({
  action: z.literal("create_staff"),
  email: z.string().email("อีเมลไม่ถูกต้อง"),
  fullName: z.string().min(2, "กรุณาระบุชื่อ-นามสกุล"),
  phone: z.string().optional().default(""),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร").optional().default("Loop@2026!"),
  roleId: z.number().int().positive(),
});

export async function POST(req: NextRequest) {
  const auth = await requireStaffPermission("users.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createStaffSchema.safeParse({
      ...body,
      roleId: Number(body?.roleId),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลพนักงานไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "อีเมลนี้มีอยู่ในระบบแล้ว" },
        { status: 409 }
      );
    }

    const passHash = hashPassword(parsed.data.password);
    await query(
      `INSERT INTO users (email, password_hash, full_name, phone, role_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [email, passHash, parsed.data.fullName.trim(), parsed.data.phone, parsed.data.roleId]
    );

    await recordAuditLog({
      actor: auth.user,
      action: "STAFF_USER_CREATED",
      entityType: "user",
      afterData: { email, roleId: parsed.data.roleId },
    });

    return NextResponse.json({ message: "เพิ่มบัญชีพนักงานเรียบร้อยแล้ว" });
  } catch (err) {
    console.error("Create staff error:", err);
    return NextResponse.json({ error: "เพิ่มพนักงานไม่สำเร็จ" }, { status: 500 });
  }
}

const patchUserRoleSchema = z.object({
  kind: z.literal("user_role"),
  userId: z.string().uuid(),
  roleId: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

const patchSettingSchema = z.object({
  kind: z.literal("setting"),
  key: z.string().min(2).max(100),
  value: z.unknown(),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();

    if (body?.kind === "user_role") {
      const auth = await requireStaffPermission("users.manage");
      if (auth.error) return auth.error;

      const parsed = patchUserRoleSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "ข้อมูลอัปเดตสิทธิ์ไม่ถูกต้อง" }, { status: 400 });
      }

      if (parsed.data.userId === auth.user.id) {
        if (parsed.data.isActive === false) {
          return NextResponse.json(
            { error: "ไม่สามารถปิดใช้งานบัญชี Super Admin ที่กำลังใช้งานอยู่ได้" },
            { status: 400 }
          );
        }
        if (parsed.data.roleId) {
          const targetRole = await queryOne<{ code: string }>(
            "SELECT code FROM roles WHERE id = $1",
            [parsed.data.roleId]
          );
          if (targetRole && targetRole.code !== "super_admin") {
            return NextResponse.json(
              { error: "ไม่สามารถลดระดับสิทธิ์บัญชีของตนเองได้" },
              { status: 400 }
            );
          }
        }
      }

      await query(
        "UPDATE users SET role_id = COALESCE($1, role_id), is_active = COALESCE($2, is_active), updated_at = NOW() WHERE id = $3",
        [parsed.data.roleId ?? null, parsed.data.isActive ?? null, parsed.data.userId]
      );
      await recordAuditLog({
        actor: auth.user,
        action: "USER_ROLE_UPDATED",
        entityType: "user",
        entityId: parsed.data.userId,
        afterData: { roleId: parsed.data.roleId, isActive: parsed.data.isActive },
      });
      return NextResponse.json({ message: "อัปเดตสิทธิ์ผู้ใช้แล้ว" });
    }

    if (body?.kind === "setting") {
      const auth = await requireStaffPermission("settings.manage");
      if (auth.error) return auth.error;

      const parsed = patchSettingSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "ข้อมูลการตั้งค่าไม่ถูกต้อง" }, { status: 400 });
      }

      await query(
        `INSERT INTO settings (key, value, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [parsed.data.key, JSON.stringify(parsed.data.value ?? {})]
      );
      await recordAuditLog({
        actor: auth.user,
        action: "SETTING_UPDATED",
        entityType: "settings",
        entityId: parsed.data.key,
      });
      return NextResponse.json({ message: "บันทึกการตั้งค่าระบบเรียบร้อย" });
    }

    return NextResponse.json({ error: "Invalid update kind" }, { status: 400 });
  } catch (err) {
    console.error("Settings PATCH error:", err);
    return NextResponse.json({ error: "บันทึกข้อมูลไม่สำเร็จ" }, { status: 500 });
  }
}

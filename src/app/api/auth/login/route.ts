import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryOne, query } from "@/lib/db";
import {
  attachSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const userRow = await queryOne<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      is_active: boolean;
      role_code: string;
      role_name: string;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.full_name, u.is_active,
              r.code AS role_code, r.name AS role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.email = $1`,
      [email]
    );

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      return NextResponse.json(
        { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" },
        { status: 401 }
      );
    }

    if (!userRow.is_active) {
      return NextResponse.json(
        { error: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ" },
        { status: 403 }
      );
    }

    await query("UPDATE users SET last_login_at = NOW() WHERE id = $1", [
      userRow.id,
    ]);

    await recordAuditLog({
      action: "USER_LOGIN",
      entityType: "user",
      entityId: userRow.id,
      afterData: { email: userRow.email, role: userRow.role_code },
    });

    const token = signSessionToken(userRow.id, userRow.role_code);
    const response = NextResponse.json({
      message: "เข้าสู่ระบบสำเร็จ",
      user: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        roleCode: userRow.role_code,
        roleName: userRow.role_name,
      },
    });
    return attachSessionCookie(response, token);
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" },
      { status: 500 }
    );
  }
}

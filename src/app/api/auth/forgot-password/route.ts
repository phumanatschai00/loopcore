import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const requestSchema = z.object({
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง"),
});

const resetSchema = z.object({
  token: z.string().min(6),
  newPassword: z.string().min(6, "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "อีเมลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await queryOne<{ id: string }>(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );

    if (!user) {
      return NextResponse.json({
        message: "หากอีเมลนี้อยู่ในระบบ รหัสยืนยันการรีเซ็ตรหัสผ่านจะถูกส่งให้ทันที",
      });
    }

    const resetToken = crypto.randomBytes(4).toString("hex").toUpperCase();
    await query(
      `INSERT INTO password_resets (user_id, token, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [user.id, resetToken]
    );

    return NextResponse.json({
      message: "สร้างรหัสรีเซ็ตรหัสผ่านสำเร็จ (อายุ 30 นาที)",
      demoResetToken: resetToken,
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างคำขอรีเซ็ตรหัสผ่านได้" },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const token = parsed.data.token.trim().toUpperCase();
    const userId = await withTransaction(async (client) => {
      const row = await client.query(
        `SELECT id, user_id FROM password_resets
         WHERE token = $1 AND used_at IS NULL AND expires_at > NOW()
         ORDER BY created_at DESC LIMIT 1`,
        [token]
      );
      if (row.rows.length === 0) {
        throw new Error("INVALID_TOKEN");
      }
      const resetRow = row.rows[0];
      const newHash = hashPassword(parsed.data.newPassword);
      await client.query(
        "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
        [newHash, resetRow.user_id]
      );
      await client.query(
        "UPDATE password_resets SET used_at = NOW() WHERE id = $1",
        [resetRow.id]
      );
      return resetRow.user_id as string;
    });

    await recordAuditLog({
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: userId,
    });

    return NextResponse.json({ message: "เปลี่ยนรหัสผ่านใหม่เรียบร้อยแล้ว" });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_TOKEN") {
      return NextResponse.json(
        { error: "รหัสยืนยันไม่ถูกต้องหรือหมดอายุแล้ว" },
        { status: 400 }
      );
    }
    console.error("Reset password error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถเปลี่ยนรหัสผ่านได้" },
      { status: 500 }
    );
  }
}

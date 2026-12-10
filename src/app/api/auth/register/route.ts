import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const registerSchema = z.object({
  email: z.string().email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z.string().min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"),
  fullName: z.string().min(2, "กรุณากรอกชื่อ-นามสกุล"),
  phone: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const passwordHash = hashPassword(parsed.data.password);

    const created = await withTransaction(async (client) => {
      const exists = await client.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );
      if (exists.rows.length > 0) {
        throw new Error("EMAIL_EXISTS");
      }

      const roleRes = await client.query(
        "SELECT id FROM roles WHERE code = 'customer'"
      );
      const customerRoleId = roleRes.rows[0]?.id;
      if (!customerRoleId) throw new Error("CUSTOMER_ROLE_MISSING");

      const userRes = await client.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, email, full_name`,
        [
          email,
          passwordHash,
          parsed.data.fullName.trim(),
          parsed.data.phone.trim(),
          customerRoleId,
        ]
      );
      const user = userRes.rows[0];
      const memberCode = `LC-M${String(
        Math.floor(10000 + Math.random() * 89999)
      )}`;

      await client.query(
        `INSERT INTO customers (user_id, member_code, tier, points, trade_in_credit)
         VALUES ($1, $2, 'Standard', 100, 0)`,
        [user.id, memberCode]
      );

      await client.query(
        `INSERT INTO notifications (user_id, title, message, type, link_url)
         VALUES ($1, 'ยินดีต้อนรับสู่ LOOPCORE!', 'รับฟรี 100 คะแนนสะสมต้อนรับสมาชิกใหม่ พร้อมสิทธิ์ใช้บริการ PC Builder และ Trade-in', 'system', '/account')`,
        [user.id]
      );

      return { user, memberCode };
    });

    await recordAuditLog({
      action: "CUSTOMER_REGISTERED",
      entityType: "user",
      entityId: created.user.id,
      afterData: { email, memberCode: created.memberCode },
    });

    const token = signSessionToken(created.user.id, "customer");
    const response = NextResponse.json({
      message: "สมัครสมาชิกสำเร็จ",
      user: {
        id: created.user.id,
        email: created.user.email,
        fullName: created.user.full_name,
        roleCode: "customer",
      },
    });
    return attachSessionCookie(response, token);
  } catch (err) {
    if (err instanceof Error && err.message === "EMAIL_EXISTS") {
      return NextResponse.json(
        { error: "อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบ" },
        { status: 409 }
      );
    }
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการสมัครสมาชิก" },
      { status: 500 }
    );
  }
}

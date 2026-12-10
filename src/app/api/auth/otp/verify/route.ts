import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { hashOtpCode } from "@/app/api/auth/otp/request/route";

const verifySchema = z.object({
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^0[0-9]{8,9}$/.test(v), "เบอร์โทรศัพท์ไม่ถูกต้อง"),
  code: z.string().regex(/^\d{6}$/, "กรุณากรอกรหัส OTP 6 หลัก"),
  fullName: z.string().trim().optional(),
  pdpaAccepted: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูล OTP ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const { phone, code, fullName, pdpaAccepted } = parsed.data;

    const result = await withTransaction(async (client) => {
      const chRes = await client.query<{
        id: string;
        code_hash: string;
        attempts: number;
      }>(
        `SELECT id, code_hash, attempts
         FROM otp_challenges
         WHERE phone = $1 AND verified_at IS NULL AND expires_at > NOW()
         ORDER BY created_at DESC LIMIT 1
         FOR UPDATE`,
        [phone]
      );

      const challenge = chRes.rows[0];
      if (!challenge) {
        throw new Error("OTP_EXPIRED_OR_MISSING");
      }
      if (challenge.attempts >= 5) {
        throw new Error("OTP_TOO_MANY_ATTEMPTS");
      }

      const expectedHash = Buffer.from(challenge.code_hash, "hex");
      const actualHash = Buffer.from(hashOtpCode(phone, code), "hex");
      const matched =
        expectedHash.length === actualHash.length &&
        crypto.timingSafeEqual(expectedHash, actualHash);

      if (!matched) {
        await client.query(
          "UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1",
          [challenge.id]
        );
        throw new Error("OTP_INVALID");
      }

      await client.query(
        "UPDATE otp_challenges SET verified_at = NOW() WHERE id = $1",
        [challenge.id]
      );

      // Find user by normalized phone (strip hyphens)
      const userRes = await client.query<{
        id: string;
        email: string;
        full_name: string;
        role_code: string;
        is_active: boolean;
      }>(
        `SELECT u.id, u.email, u.full_name, u.is_active, r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE REPLACE(REPLACE(COALESCE(u.phone, ''), '-', ''), ' ', '') = $1
         LIMIT 1`,
        [phone]
      );

      let userId: string;
      let roleCode: string;
      let isNewUser = false;

      if (userRes.rows.length > 0) {
        const u = userRes.rows[0];
        if (!u.is_active) throw new Error("USER_DISABLED");
        userId = u.id;
        roleCode = u.role_code;
        await client.query(
          "UPDATE users SET phone_verified = TRUE, last_login_at = NOW(), updated_at = NOW() WHERE id = $1",
          [userId]
        );
      } else {
        isNewUser = true;
        const roleRes = await client.query<{ id: number }>(
          "SELECT id FROM roles WHERE code = 'customer' LIMIT 1"
        );
        const roleId = roleRes.rows[0].id;
        const syntheticEmail = `phone-${phone}@loopcore.local`;
        const randomHash = hashPassword(crypto.randomBytes(16).toString("hex"));
        const displayName = fullName && fullName.length >= 2 ? fullName : `สมาชิก ${phone.slice(-4)}`;

        const insertedUser = await client.query<{ id: string }>(
          `INSERT INTO users (email, password_hash, full_name, phone, phone_verified, role_id, pdpa_accepted_at, last_login_at)
           VALUES ($1, $2, $3, $4, TRUE, $5, $6, NOW())
           RETURNING id`,
          [syntheticEmail, randomHash, displayName, phone, roleId, pdpaAccepted ? new Date() : new Date()]
        );
        userId = insertedUser.rows[0].id;
        roleCode = "customer";

        const memberCode = `LC-M${String(Math.floor(10000 + Math.random() * 89999))}`;
        await client.query(
          `INSERT INTO customers (user_id, member_code, tier, points)
           VALUES ($1, $2, 'Standard', 100)`,
          [userId, memberCode]
        );
      }

      return { userId, roleCode, isNewUser };
    });

    const res = NextResponse.json({
      ok: true,
      isNewUser: result.isNewUser,
      welcomePoints: result.isNewUser ? 100 : 0,
      message: result.isNewUser
        ? "ยืนยันเบอร์โทรและสมัครสมาชิกสำเร็จ! รับ 100 LOOP Points ต้อนรับ"
        : "เข้าสู่ระบบด้วยเบอร์โทรศัพท์สำเร็จ",
    });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      signSessionToken(result.userId, result.roleCode),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      }
    );
    return res;
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "OTP_EXPIRED_OR_MISSING") {
        return NextResponse.json(
          { error: "รหัส OTP หมดอายุหรือไม่พบ กรุณาขอรหัสใหม่" },
          { status: 400 }
        );
      }
      if (err.message === "OTP_TOO_MANY_ATTEMPTS") {
        return NextResponse.json(
          { error: "กรอกรหัส OTP ผิดเกินกำหนด กรุณาขอรหัสใหม่" },
          { status: 429 }
        );
      }
      if (err.message === "OTP_INVALID") {
        return NextResponse.json(
          { error: "รหัส OTP ไม่ถูกต้อง" },
          { status: 400 }
        );
      }
      if (err.message === "USER_DISABLED") {
        return NextResponse.json(
          { error: "บัญชีนี้ถูกระงับการใช้งาน" },
          { status: 403 }
        );
      }
    }
    console.error("OTP verify error:", err);
    return NextResponse.json(
      { error: "ยืนยัน OTP ไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

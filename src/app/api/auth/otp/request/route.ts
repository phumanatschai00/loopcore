import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  "loopcore_super_secret_hmac_key_2026_change_in_production_9f8a7b6c5d4e";

const requestSchema = z.object({
  phone: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => /^0[0-9]{8,9}$/.test(v), "กรอกเบอร์มือถือ 10 หลัก ขึ้นต้นด้วย 06, 08 หรือ 09"),
  purpose: z.enum(["login", "verify"]).default("login"),
});

export function hashOtpCode(phone: string, code: string): string {
  return crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(`${phone}:${code}`)
    .digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "เบอร์โทรศัพท์ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const { phone, purpose } = parsed.data;

    // Rate limit: max 5 OTP requests per 15 minutes per phone
    const recent = await queryOne<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt
       FROM otp_challenges
       WHERE phone = $1 AND created_at > NOW() - INTERVAL '15 minutes'`,
      [phone]
    );
    if ((recent?.cnt ?? 0) >= 5) {
      return NextResponse.json(
        { error: "ขอรหัส OTP บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่" },
        { status: 429 }
      );
    }

    const smsUrl = process.env.SMS_PROVIDER_URL?.trim();
    const smsApiKey = process.env.SMS_PROVIDER_API_KEY?.trim();
    const hasSmsProvider = Boolean(smsUrl && smsApiKey);
    const isLocalHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(
      process.env.APP_URL || "http://localhost:3000"
    );

    if (
      !hasSmsProvider &&
      process.env.NODE_ENV === "production" &&
      !isLocalHost &&
      process.env.ALLOW_DEV_OTP_SANDBOX !== "true"
    ) {
      return NextResponse.json(
        { error: "ระบบส่ง SMS OTP ยังไม่พร้อมใช้งาน" },
        { status: 503 }
      );
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = hashOtpCode(phone, code);

    await query(
      `INSERT INTO otp_challenges (phone, code_hash, purpose, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '5 minutes')`,
      [phone, codeHash, purpose]
    );

    if (hasSmsProvider && smsUrl && smsApiKey) {
      const smsRes = await fetch(smsUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${smsApiKey}`,
        },
        body: JSON.stringify({
          to: phone,
          message: `รหัส OTP LOOPCORE ของคุณคือ ${code} (หมดอายุใน 5 นาที)`,
        }),
      });
      if (!smsRes.ok) {
        return NextResponse.json(
          { error: "ไม่สามารถส่งรหัส OTP ทาง SMS ได้" },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: "sms",
        expiresInSeconds: 300,
        message: `ส่งรหัส OTP ไปยัง ${phone} แล้ว`,
      });
    }

    return NextResponse.json({
      ok: true,
      mode: "sandbox",
      devOtp: code,
      expiresInSeconds: 300,
      message: `ส่งรหัส OTP (โหมดทดสอบ) ไปยัง ${phone} แล้ว`,
    });
  } catch (err) {
    console.error("OTP request error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างรหัส OTP ได้" },
      { status: 500 }
    );
  }
}

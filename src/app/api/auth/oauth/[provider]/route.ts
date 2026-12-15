import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { isOAuthLoginEnabledServer } from "@/lib/feature-flags";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "line" && provider !== "google") {
    return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
  }
  if (!isOAuthLoginEnabledServer()) {
    return NextResponse.json(
      { error: "OAuth login is disabled" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const state = crypto.randomBytes(16).toString("hex");
  const appUrl = process.env.APP_URL || "http://localhost:3000";

  if (provider === "line" && process.env.LINE_LOGIN_CHANNEL_ID) {
    const redirectUri = encodeURIComponent(`${appUrl}/api/auth/oauth/line/callback`);
    const url = `https://access.line.me/oauth2/v2.1/authorize?response_type=code&client_id=${process.env.LINE_LOGIN_CHANNEL_ID}&redirect_uri=${redirectUri}&state=${state}&scope=profile%20openid%20email`;
    const res = NextResponse.redirect(url);
    res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300 });
    return res;
  }

  if (provider === "google" && process.env.GOOGLE_CLIENT_ID) {
    const redirectUri = encodeURIComponent(`${appUrl}/api/auth/oauth/google/callback`);
    const url = `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${process.env.GOOGLE_CLIENT_ID}&redirect_uri=${redirectUri}&state=${state}&scope=openid%20email%20profile`;
    const res = NextResponse.redirect(url);
    res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 300 });
    return res;
  }

  return NextResponse.redirect(new URL(`/account?oauth_sandbox=${provider}`, req.url));
}

const sandboxSchema = z.object({
  fullName: z.string().min(2, "กรุณาระบุชื่อแสดงผล"),
  email: z.string().email().optional(),
  providerId: z.string().min(3).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "line" && provider !== "google") {
    return NextResponse.json({ error: "Unsupported provider" }, { status: 400 });
  }
  if (!isOAuthLoginEnabledServer()) {
    return NextResponse.json(
      { error: "OAuth login is disabled" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "Sandbox OAuth disabled in production" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = sandboxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const extId =
      d.providerId ||
      `${provider}_${crypto.createHash("sha1").update(d.email || d.fullName).digest("hex").slice(0, 12)}`;
    const email = d.email || `${extId}@${provider}.loopcore.local`;

    const result = await withTransaction(async (client) => {
      const col = provider === "line" ? "line_user_id" : "google_sub";
      const existing = await client.query<{
        id: string;
        role_code: string;
      }>(
        `SELECT u.id, r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.${col} = $1 OR LOWER(u.email) = LOWER($2)
         LIMIT 1`,
        [extId, email]
      );

      let userId: string;
      let roleCode: string;
      let isNewUser = false;

      if (existing.rows.length > 0) {
        userId = existing.rows[0].id;
        roleCode = existing.rows[0].role_code;
        if (provider === "line") {
          await client.query(
            `UPDATE users SET line_user_id = $1, line_notify_enabled = TRUE, last_login_at = NOW(), updated_at = NOW() WHERE id = $2`,
            [extId, userId]
          );
        } else {
          await client.query(
            `UPDATE users SET google_sub = $1, last_login_at = NOW(), updated_at = NOW() WHERE id = $2`,
            [extId, userId]
          );
        }
      } else {
        isNewUser = true;
        const roleRes = await client.query<{ id: number }>(
          "SELECT id FROM roles WHERE code = 'customer' LIMIT 1"
        );
        const randomHash = hashPassword(crypto.randomBytes(16).toString("hex"));
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO users (
             email, password_hash, full_name, role_id,
             line_user_id, google_sub, line_notify_enabled, pdpa_accepted_at, last_login_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW())
           RETURNING id`,
          [
            email,
            randomHash,
            d.fullName,
            roleRes.rows[0].id,
            provider === "line" ? extId : null,
            provider === "google" ? extId : null,
            provider === "line",
          ]
        );
        userId = inserted.rows[0].id;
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
      provider,
      isNewUser: result.isNewUser,
      message:
        provider === "line"
          ? "เข้าสู่ระบบและผูกการแจ้งเตือน LINE สำเร็จ"
          : "เข้าสู่ระบบด้วย Google สำเร็จ",
    });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      signSessionToken(result.userId, result.roleCode),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      }
    );
    return res;
  } catch (err) {
    console.error("OAuth sandbox error:", err);
    return NextResponse.json({ error: "เข้าสู่ระบบไม่สำเร็จ" }, { status: 500 });
  }
}

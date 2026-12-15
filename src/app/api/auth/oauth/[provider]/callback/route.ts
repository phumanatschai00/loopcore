import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { isOAuthLoginEnabledServer } from "@/lib/feature-flags";

type OAuthProvider = "line" | "google";

interface OAuthProfile {
  extId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
}

function isValidOAuthState(
  state: string | null,
  cookieState: string | undefined
): boolean {
  if (!state || !cookieState) return false;
  const stateBuf = Buffer.from(state, "utf8");
  const cookieBuf = Buffer.from(cookieState, "utf8");
  if (stateBuf.length === 0 || stateBuf.length !== cookieBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(stateBuf, cookieBuf);
}

function clearOAuthStateCookie(res: NextResponse): void {
  res.cookies.set("oauth_state", "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

function redirectWithOAuthError(
  req: NextRequest,
  errorCode: string,
  clearState = true
): NextResponse {
  const baseUrl = process.env.APP_URL || req.url;
  const res = NextResponse.redirect(
    new URL(`/account?oauth_error=${encodeURIComponent(errorCode)}`, baseUrl)
  );
  if (clearState) {
    clearOAuthStateCookie(res);
  }
  return res;
}

async function fetchLineProfile(
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string
): Promise<OAuthProfile> {
  const tokenRes = await fetch("https://api.line.me/oauth2/v2.1/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`LINE token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    id_token?: string;
  };
  if (!tokenData.access_token) {
    throw new Error("LINE token response missing access_token");
  }

  const profileRes = await fetch("https://api.line.me/v2/profile", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!profileRes.ok) {
    throw new Error(`LINE profile fetch failed (${profileRes.status})`);
  }

  const profile = (await profileRes.json()) as {
    userId?: string;
    displayName?: string;
    pictureUrl?: string;
  };
  if (!profile.userId) {
    throw new Error("LINE profile missing userId");
  }

  let email = `${profile.userId}@line.loopcore.local`;
  if (tokenData.id_token) {
    const parts = tokenData.id_token.split(".");
    if (parts.length === 3) {
      try {
        const claims = JSON.parse(
          Buffer.from(parts[1], "base64url").toString("utf8")
        ) as { email?: string };
        if (claims.email) {
          email = claims.email;
        }
      } catch {
        // Ignore malformed id_token claims and use fallback email
      }
    }
  }

  return {
    extId: profile.userId,
    fullName: profile.displayName || "LINE Member",
    email,
    avatarUrl: profile.pictureUrl || null,
  };
}

async function fetchGoogleProfile(
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string
): Promise<OAuthProfile> {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error("Google token response missing access_token");
  }

  const userInfoRes = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    }
  );
  if (!userInfoRes.ok) {
    throw new Error(`Google userinfo fetch failed (${userInfoRes.status})`);
  }

  const profile = (await userInfoRes.json()) as {
    sub?: string;
    name?: string;
    email?: string;
    picture?: string;
  };
  if (!profile.sub) {
    throw new Error("Google userinfo missing sub");
  }

  return {
    extId: profile.sub,
    fullName: profile.name || profile.email || "Google Member",
    email: profile.email || `${profile.sub}@google.loopcore.local`,
    avatarUrl: profile.picture || null,
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "line" && provider !== "google") {
    return NextResponse.json(
      { error: "Unsupported provider" },
      { status: 400 }
    );
  }
  if (!isOAuthLoginEnabledServer()) {
    return NextResponse.json(
      { error: "OAuth login is disabled" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const typedProvider: OAuthProvider = provider;
  const searchParams = req.nextUrl.searchParams;
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  const cookieState = req.cookies.get("oauth_state")?.value;

  if (!isValidOAuthState(state, cookieState)) {
    return redirectWithOAuthError(req, "invalid_state", true);
  }

  if (!code) {
    return redirectWithOAuthError(req, "missing_code", true);
  }

  const clientId =
    typedProvider === "line"
      ? process.env.LINE_LOGIN_CHANNEL_ID
      : process.env.GOOGLE_CLIENT_ID;
  const clientSecret =
    typedProvider === "line"
      ? process.env.LINE_LOGIN_CHANNEL_SECRET
      : process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return redirectWithOAuthError(req, "provider_not_configured", true);
  }

  const appUrl = (process.env.APP_URL || new URL(req.url).origin).replace(
    /\/+$/,
    ""
  );
  const redirectUri = `${appUrl}/api/auth/oauth/${typedProvider}/callback`;

  try {
    const profile =
      typedProvider === "line"
        ? await fetchLineProfile(code, redirectUri, clientId, clientSecret)
        : await fetchGoogleProfile(code, redirectUri, clientId, clientSecret);

    const result = await withTransaction(async (client) => {
      const col = typedProvider === "line" ? "line_user_id" : "google_sub";
      const existing = await client.query<{
        id: string;
        role_code: string;
      }>(
        `SELECT u.id, r.code AS role_code
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.${col} = $1 OR LOWER(u.email) = LOWER($2)
         LIMIT 1`,
        [profile.extId, profile.email]
      );

      let userId: string;
      let roleCode: string;

      if (existing.rows.length > 0) {
        userId = existing.rows[0].id;
        roleCode = existing.rows[0].role_code;
        if (typedProvider === "line") {
          await client.query(
            `UPDATE users
             SET line_user_id = $1,
                 line_notify_enabled = TRUE,
                 avatar_url = COALESCE(avatar_url, $2),
                 last_login_at = NOW(),
                 updated_at = NOW()
             WHERE id = $3`,
            [profile.extId, profile.avatarUrl, userId]
          );
        } else {
          await client.query(
            `UPDATE users
             SET google_sub = $1,
                 avatar_url = COALESCE(avatar_url, $2),
                 last_login_at = NOW(),
                 updated_at = NOW()
             WHERE id = $3`,
            [profile.extId, profile.avatarUrl, userId]
          );
        }
      } else {
        const roleRes = await client.query<{ id: number }>(
          "SELECT id FROM roles WHERE code = 'customer' LIMIT 1"
        );
        if (roleRes.rows.length === 0) {
          throw new Error("Missing customer role");
        }
        const randomHash = hashPassword(
          crypto.randomBytes(16).toString("hex")
        );
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO users (
             email, password_hash, full_name, avatar_url, role_id,
             line_user_id, google_sub, line_notify_enabled, pdpa_accepted_at, last_login_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),NOW())
           RETURNING id`,
          [
            profile.email,
            randomHash,
            profile.fullName,
            profile.avatarUrl,
            roleRes.rows[0].id,
            typedProvider === "line" ? profile.extId : null,
            typedProvider === "google" ? profile.extId : null,
            typedProvider === "line",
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

      return { userId, roleCode };
    });

    const redirectRes = NextResponse.redirect(
      new URL(
        `/account?oauth=success&provider=${encodeURIComponent(typedProvider)}`,
        appUrl
      )
    );
    attachSessionCookie(
      redirectRes,
      signSessionToken(result.userId, result.roleCode)
    );
    clearOAuthStateCookie(redirectRes);
    return redirectRes;
  } catch (err) {
    console.error("OAuth callback error:", err);
    return redirectWithOAuthError(req, "oauth_failed", true);
  }
}

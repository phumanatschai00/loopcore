import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { query, queryOne } from "./db";

export const SESSION_COOKIE_NAME = "loopcore_session";

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  "loopcore_super_secret_hmac_key_2026_change_in_production_9f8a7b6c5d4e";

export type RoleCode =
  | "super_admin"
  | "admin"
  | "sales"
  | "technician"
  | "warehouse"
  | "customer";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  roleCode: RoleCode;
  roleName: string;
  roleNameTh: string;
  permissions: string[];
  customerId: string | null;
  memberCode: string | null;
  tier: string | null;
  points: number;
  tradeInCredit: number;
  lineLinked: boolean;
  lineNotifyEnabled: boolean;
  phoneVerified: boolean;
}

export function setSessionCookie(
  res: NextResponse,
  userId: string,
  roleCode: string
): void {
  const token = signSessionToken(userId, roleCode);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = crypto.scryptSync(password, salt, 64);
  const actual = Buffer.from(keyHex, "hex");
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

interface TokenPayload {
  uid: string;
  role: string;
  exp: number;
}

export function signSessionToken(userId: string, roleCode: string): string {
  const payload: TokenPayload = {
    uid: userId,
    role: roleCode,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", AUTH_SECRET)
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as TokenPayload;
    if (!payload.uid || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const payload = verifySessionToken(token);
    if (!payload) return null;

    const userRow = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      phone: string | null;
      avatar_url: string | null;
      is_active: boolean;
      role_id: number;
      role_code: RoleCode;
      role_name: string;
      role_name_th: string;
      customer_id: string | null;
      member_code: string | null;
      tier: string | null;
      points: number | null;
      trade_in_credit: string | null;
      line_user_id: string | null;
      line_notify_enabled: boolean | null;
      phone_verified: boolean | null;
    }>(
      `SELECT u.id, u.email, u.full_name, u.phone, u.avatar_url, u.is_active,
              u.line_user_id, u.line_notify_enabled, u.phone_verified,
              r.id AS role_id, r.code AS role_code, r.name AS role_name, r.name_th AS role_name_th,
              c.id AS customer_id, c.member_code, c.tier, c.points, c.trade_in_credit
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN customers c ON c.user_id = u.id
       WHERE u.id = $1`,
      [payload.uid]
    );

    if (!userRow || !userRow.is_active) return null;

    const permRows = await query<{ code: string }>(
      `SELECT p.code
       FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = $1`,
      [userRow.role_id]
    );

    return {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.full_name,
      phone: userRow.phone,
      avatarUrl: userRow.avatar_url,
      roleCode: userRow.role_code,
      roleName: userRow.role_name,
      roleNameTh: userRow.role_name_th,
      permissions: permRows.map((p) => p.code),
      customerId: userRow.customer_id,
      memberCode: userRow.member_code,
      tier: userRow.tier,
      points: Number(userRow.points ?? 0),
      tradeInCredit: Number(userRow.trade_in_credit ?? 0),
      lineLinked: Boolean(userRow.line_user_id),
      lineNotifyEnabled: Boolean(userRow.line_notify_enabled),
      phoneVerified: Boolean(userRow.phone_verified),
    };
  } catch {
    return null;
  }
}

export const STAFF_ROLES: RoleCode[] = [
  "super_admin",
  "admin",
  "sales",
  "technician",
  "warehouse",
];

export function hasPermission(
  user: SessionUser | null,
  permission: string
): boolean {
  if (!user) return false;
  if (user.roleCode === "super_admin") return true;
  return user.permissions.includes(permission);
}

export async function requireUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ (Unauthorized)" },
        { status: 401 }
      ),
    };
  }
  return { user };
}

export async function requireStaffPermission(
  permission?: string
): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const res = await requireUser();
  if (res.error) return res;
  if (!STAFF_ROLES.includes(res.user.roleCode)) {
    return {
      error: NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงระบบหลังบ้าน (Forbidden)" },
        { status: 403 }
      ),
    };
  }
  if (permission && !hasPermission(res.user, permission)) {
    return {
      error: NextResponse.json(
        {
          error: `สิทธิ์ของคุณ (${res.user.roleName}) ไม่สามารถดำเนินการในส่วนนี้ได้`,
        },
        { status: 403 }
      ),
    };
  }
  return { user: res.user };
}

export function attachSessionCookie(
  response: NextResponse,
  token: string
): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
  });
  return response;
}

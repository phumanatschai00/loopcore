import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser, STAFF_ROLES } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;
  const tokenParam = req.nextUrl.searchParams.get("token")?.trim() || "";
  const sessionUser = await getSessionUser();

  const order = await queryOne<{
    id: string;
    customer_id: string | null;
    is_guest: boolean;
    guest_access_token: string | null;
    [key: string]: unknown;
  }>(
    `SELECT o.*, c.member_code, u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
     FROM orders o
     LEFT JOIN customers c ON c.id = o.customer_id
     LEFT JOIN users u ON u.id = c.user_id
     WHERE o.order_number = $1 OR o.id::text = $1`,
    [orderNumber]
  );

  if (!order) {
    return NextResponse.json({ error: "ไม่พบคำสั่งซื้อ" }, { status: 404 });
  }

  const isStaff = Boolean(sessionUser && STAFF_ROLES.includes(sessionUser.roleCode));
  const isOwner = Boolean(
    sessionUser?.customerId && order.customer_id === sessionUser.customerId
  );

  let hasValidGuestToken = false;
  if (order.is_guest && order.guest_access_token && tokenParam) {
    const expected = Buffer.from(order.guest_access_token, "utf8");
    const actual = Buffer.from(tokenParam, "utf8");
    hasValidGuestToken =
      expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }

  if (!isStaff && !isOwner && !hasValidGuestToken) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบหรือใช้ลิงก์ยืนยันคำสั่งซื้อที่ถูกต้อง" },
      { status: 401 }
    );
  }

  const [items, payments, shipment, warranties] = await Promise.all([
    query("SELECT * FROM order_items WHERE order_id = $1", [order.id]),
    query("SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at DESC", [order.id]),
    queryOne("SELECT * FROM shipments WHERE order_id = $1", [order.id]),
    query(
      `SELECT w.* FROM warranties w
       JOIN order_items oi ON oi.id = w.order_item_id
       WHERE oi.order_id = $1`,
      [order.id]
    ),
  ]);

  const safeOrder = { ...order };
  delete (safeOrder as { guest_access_token?: string | null }).guest_access_token;

  return NextResponse.json({ order: safeOrder, items, payments, shipment, warranties });
}

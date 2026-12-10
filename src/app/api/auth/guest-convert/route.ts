import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

const convertSchema = z.object({
  orderNumber: z.string().min(4),
  guestToken: z.string().min(16),
  fullName: z.string().min(2).optional(),
  password: z.string().min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"),
  pdpaAccepted: z.literal(true, {
    error: "กรุณายอมรับนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)",
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = convertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const result = await withTransaction(async (client) => {
      const ordRes = await client.query<{
        id: string;
        order_number: string;
        customer_id: string | null;
        is_guest: boolean;
        guest_email: string | null;
        guest_phone: string | null;
        guest_access_token: string | null;
        total_amount: string;
        payment_status: string;
        shipping_address_snapshot: { recipient_name?: string; phone?: string };
      }>(
        `SELECT id, order_number, customer_id, is_guest, guest_email, guest_phone,
                guest_access_token, total_amount, payment_status, shipping_address_snapshot
         FROM orders
         WHERE order_number = $1
         FOR UPDATE`,
        [d.orderNumber]
      );

      const order = ordRes.rows[0];
      if (!order || !order.is_guest || !order.guest_access_token) {
        throw new Error("ORDER_NOT_GUEST");
      }

      const expected = Buffer.from(order.guest_access_token, "utf8");
      const actual = Buffer.from(d.guestToken, "utf8");
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        throw new Error("INVALID_TOKEN");
      }

      if (order.customer_id) {
        throw new Error("ALREADY_CONVERTED");
      }

      const email = order.guest_email?.trim().toLowerCase();
      if (!email) {
        throw new Error("MISSING_GUEST_EMAIL");
      }

      const dup = await client.query(
        "SELECT id FROM users WHERE LOWER(email) = $1",
        [email]
      );
      if (dup.rows.length > 0) {
        throw new Error("EMAIL_EXISTS");
      }

      const roleRes = await client.query<{ id: number }>(
        "SELECT id FROM roles WHERE code = 'customer' LIMIT 1"
      );

      const name =
        d.fullName?.trim() ||
        order.shipping_address_snapshot?.recipient_name ||
        "สมาชิก LOOPCORE";
      const phone = order.guest_phone || order.shipping_address_snapshot?.phone || null;
      const passHash = hashPassword(d.password);

      const userRes = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, phone, role_id, pdpa_accepted_at, last_login_at)
         VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
         RETURNING id`,
        [email, passHash, name, phone, roleRes.rows[0].id]
      );
      const userId = userRes.rows[0].id;

      const totalAmount = Number(order.total_amount || 0);
      const orderPoints = Math.floor(totalAmount / 100);
      const welcomePoints = 100;
      const memberCode = `LC-M${String(Math.floor(10000 + Math.random() * 89999))}`;

      const custRes = await client.query<{ id: string }>(
        `INSERT INTO customers (user_id, member_code, tier, points, total_spent)
         VALUES ($1, $2, 'Standard', $3, $4)
         RETURNING id`,
        [userId, memberCode, welcomePoints + orderPoints, totalAmount]
      );
      const customerId = custRes.rows[0].id;

      await client.query(
        `UPDATE orders SET customer_id = $1, is_guest = FALSE, updated_at = NOW() WHERE id = $2`,
        [customerId, order.id]
      );

      // Bind warranties for paid orders
      if (order.payment_status === "paid") {
        const itemsRes = await client.query<{
          id: string;
          product_id: string;
          sku_snapshot: string;
          serial_number: string | null;
          warranty_days: number;
        }>("SELECT id, product_id, sku_snapshot, serial_number, warranty_days FROM order_items WHERE order_id = $1", [order.id]);

        for (const it of itemsRes.rows) {
          if (it.warranty_days > 0) {
            await client.query(
              `INSERT INTO warranties (
                 warranty_code, product_id, order_item_id, customer_id,
                 serial_number, warranty_days, expires_at
               ) VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(days => $6::int))
               ON CONFLICT (warranty_code) DO NOTHING`,
              [
                `WRN-${order.order_number}-${it.sku_snapshot.slice(-4)}`,
                it.product_id,
                it.id,
                customerId,
                it.serial_number,
                it.warranty_days,
              ]
            );
          }
        }
      }

      return { userId, welcomePoints, orderPoints };
    });

    const res = NextResponse.json({
      ok: true,
      welcomePoints: result.welcomePoints,
      orderPoints: result.orderPoints,
      message: `สมัครสมาชิกสำเร็จ! ได้รับ ${result.welcomePoints} LOOP Points ต้อนรับ`,
    });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      signSessionToken(result.userId, "customer"),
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
      if (err.message === "EMAIL_EXISTS") {
        return NextResponse.json(
          { error: "อีเมลนี้มีบัญชีสมาชิกอยู่แล้ว กรุณาเข้าสู่ระบบ" },
          { status: 409 }
        );
      }
      if (err.message === "INVALID_TOKEN" || err.message === "ORDER_NOT_GUEST") {
        return NextResponse.json(
          { error: "ไม่พบคำสั่งซื้อ Guest ที่ตรงกัน" },
          { status: 400 }
        );
      }
      if (err.message === "ALREADY_CONVERTED") {
        return NextResponse.json(
          { error: "คำสั่งซื้อนี้ถูกผูกกับบัญชีสมาชิกแล้ว" },
          { status: 400 }
        );
      }
    }
    console.error("Guest convert error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างบัญชีสมาชิกจากคำสั่งซื้อได้" },
      { status: 500 }
    );
  }
}

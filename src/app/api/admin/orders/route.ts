import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { createNotification, recordAuditLog } from "@/lib/audit";
import { canVerifyPaymentSlip } from "@/lib/rbac";

export async function GET() {
  const auth = await requireStaffPermission("orders.manage");
  if (auth.error) return auth.error;
  const canSeeSlips = canVerifyPaymentSlip(auth.user.roleCode, auth.user.permissions);

  const rawOrders = await query<Record<string, unknown>>(`
    SELECT o.*, o.subtotal::float8, o.shipping_fee::float8, o.discount_amount::float8,
           o.trade_in_credit_used::float8, o.total_amount::float8, o.total_cost::float8,
           u.id AS user_id,
           COALESCE(u.full_name, o.shipping_address_snapshot->>'recipient_name', 'Guest') AS customer_name,
           COALESCE(u.email, o.guest_email) AS customer_email,
           COALESCE(u.phone, o.guest_phone) AS customer_phone,
           c.member_code,
           s.carrier, s.tracking_number, s.status AS shipment_status,
           COALESCE((SELECT json_agg(oi.*) FROM order_items oi WHERE oi.order_id = o.id), '[]'::json) AS items,
           COALESCE((SELECT json_agg(p.* ORDER BY p.created_at DESC) FROM payments p WHERE p.order_id = o.id), '[]'::json) AS payments
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = c.user_id
    LEFT JOIN shipments s ON s.order_id = o.id
    ORDER BY o.created_at DESC
  `);

  const orders = canSeeSlips
    ? rawOrders
    : rawOrders.map((o) => ({
        ...o,
        payments: Array.isArray(o.payments)
          ? o.payments.map((p: Record<string, unknown>) => ({
              ...p,
              slip_image_url: null,
            }))
          : [],
      }));

  return NextResponse.json({ orders });
}

const orderPatchSchema = z.object({
  orderId: z.string().uuid(),
  orderStatus: z
    .enum([
      "pending_payment",
      "payment_review",
      "confirmed",
      "preparing",
      "shipped",
      "delivered",
      "cancelled",
      "refunded",
    ])
    .optional(),
  paymentDecision: z.enum(["verified", "rejected"]).optional(),
  rejectionReason: z.string().optional(),
  carrier: z.string().optional(),
  trackingNumber: z.string().optional(),
  adminNotes: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("orders.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = orderPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }
    const d = parsed.data;
    if (
      d.paymentDecision &&
      !canVerifyPaymentSlip(auth.user.roleCode, auth.user.permissions)
    ) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์ตรวจสอบหรืออนุมัติสลิปการชำระเงิน" },
        { status: 403 }
      );
    }

    const updatedInfo = await withTransaction(async (client) => {
      const ordRes = await client.query(
        `SELECT o.*, c.user_id
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         WHERE o.id = $1 FOR UPDATE`,
        [d.orderId]
      );
      if (ordRes.rows.length === 0) throw new Error("ORDER_NOT_FOUND");
      const order = ordRes.rows[0];

      let nextOrderStatus = d.orderStatus ?? order.order_status;
      let nextPaymentStatus = order.payment_status;

      // Payment verification
      if (d.paymentDecision === "verified") {
        nextPaymentStatus = "paid";
        if (
          (!d.orderStatus || d.orderStatus === order.order_status) &&
          (order.order_status === "pending_payment" ||
            order.order_status === "payment_review")
        ) {
          nextOrderStatus = "confirmed";
        }
        await client.query(
          `UPDATE payments SET status = 'verified', verified_by = $1, verified_at = NOW()
           WHERE order_id = $2 AND status = 'pending'`,
          [auth.user.id, d.orderId]
        );

        // Ensure warranties exist for all items
        const itemsRes = await client.query(
          "SELECT * FROM order_items WHERE order_id = $1",
          [d.orderId]
        );
        for (const item of itemsRes.rows) {
          const wExists = await client.query(
            "SELECT id FROM warranties WHERE order_item_id = $1",
            [item.id]
          );
          if (wExists.rows.length === 0) {
            await client.query(
              `INSERT INTO warranties (warranty_code, product_id, order_item_id, customer_id, serial_number, warranty_days, expires_at)
               VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(days => $6::int))`,
              [
                `WRN-${order.order_number}-${String(item.sku_snapshot).slice(-4)}`,
                item.product_id,
                item.id,
                order.customer_id,
                item.serial_number,
                item.warranty_days,
              ]
            );
          }
        }
      } else if (d.paymentDecision === "rejected") {
        nextPaymentStatus = "rejected";
        nextOrderStatus = "pending_payment";
        await client.query(
          `UPDATE payments SET status = 'rejected', rejection_reason = $1, verified_by = $2, verified_at = NOW()
           WHERE order_id = $3 AND status = 'pending'`,
          [d.rejectionReason || "สลิปไม่ถูกต้อง", auth.user.id, d.orderId]
        );
      }

      // Restore stock if cancelling or refunding from an active state
      const isCancelling =
        (nextOrderStatus === "cancelled" || nextOrderStatus === "refunded") &&
        order.order_status !== "cancelled" &&
        order.order_status !== "refunded";

      if (isCancelling) {
        if (nextOrderStatus === "refunded") {
          nextPaymentStatus = "refunded";
        }
        const itemsRes = await client.query(
          "SELECT * FROM order_items WHERE order_id = $1",
          [d.orderId]
        );
        for (const item of itemsRes.rows) {
          const invRes = await client.query(
            "SELECT id, quantity_on_hand FROM inventory WHERE product_id = $1 FOR UPDATE",
            [item.product_id]
          );
          if (invRes.rows[0]) {
            const newBal = invRes.rows[0].quantity_on_hand + item.quantity;
            await client.query(
              "UPDATE inventory SET quantity_on_hand = $1, updated_at = NOW() WHERE id = $2",
              [newBal, invRes.rows[0].id]
            );
            await client.query(
              `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, balance_after, reference_type, reference_id, notes, created_by)
               VALUES ($1, 'return_in', $2, $3, 'order_cancel', $4, $5, $6)`,
              [
                item.product_id,
                item.quantity,
                newBal,
                d.orderId,
                `Restored from ${order.order_number} (${nextOrderStatus})`,
                auth.user.id,
              ]
            );
          }
        }
      }

      await client.query(
        `UPDATE orders
         SET order_status = $1,
             payment_status = $2,
             admin_notes = COALESCE($3, admin_notes),
             updated_at = NOW()
         WHERE id = $4`,
        [nextOrderStatus, nextPaymentStatus, d.adminNotes ?? null, d.orderId]
      );

      // Update shipment carrier / tracking
      if (d.carrier !== undefined || d.trackingNumber !== undefined || nextOrderStatus === "shipped" || nextOrderStatus === "delivered") {
        const shipStatus =
          nextOrderStatus === "delivered"
            ? "delivered"
            : nextOrderStatus === "shipped"
              ? "in_transit"
              : nextOrderStatus === "preparing"
                ? "packed"
                : "pending";
        await client.query(
          `UPDATE shipments
           SET carrier = COALESCE($1, carrier),
               tracking_number = COALESCE($2, tracking_number),
               status = $3::varchar,
               shipped_at = CASE WHEN $3::varchar = 'in_transit' AND shipped_at IS NULL THEN NOW() ELSE shipped_at END,
               delivered_at = CASE WHEN $3::varchar = 'delivered' AND delivered_at IS NULL THEN NOW() ELSE delivered_at END,
               updated_at = NOW()
           WHERE order_id = $4`,
          [d.carrier || null, d.trackingNumber || null, shipStatus, d.orderId]
        );
      }

      return {
        userId: order.user_id as string,
        orderNumber: order.order_number as string,
        nextOrderStatus,
        nextPaymentStatus,
      };
    });

    await createNotification({
      userId: updatedInfo.userId,
      title: `อัปเดตคำสั่งซื้อ ${updatedInfo.orderNumber}`,
      message: `สถานะคำสั่งซื้อ: ${updatedInfo.nextOrderStatus} | ชำระเงิน: ${updatedInfo.nextPaymentStatus}${d.trackingNumber ? ` | Tracking: ${d.trackingNumber}` : ""}`,
      type: "order",
      linkUrl: "/account",
    });

    await recordAuditLog({
      actor: auth.user,
      action: "ORDER_UPDATED",
      entityType: "order",
      entityId: d.orderId,
      afterData: updatedInfo,
    });

    return NextResponse.json({ message: "อัปเดตคำสั่งซื้อเรียบร้อยแล้ว" });
  } catch (err) {
    console.error("Admin order PATCH error:", err);
    return NextResponse.json({ error: "อัปเดตคำสั่งซื้อไม่สำเร็จ" }, { status: 500 });
  }
}

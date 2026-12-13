import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const user = auth.user;
  const cid = user.customerId;

  const [
    addresses,
    orders,
    repairs,
    claims,
    tradeIns,
    warranties,
    pcBuilds,
    notifications,
    coupons,
    wishlist,
  ] = await Promise.all([
    cid
      ? query(
          "SELECT * FROM addresses WHERE customer_id = $1 ORDER BY is_default DESC, created_at DESC",
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          `SELECT o.*, o.subtotal::float8, o.shipping_fee::float8, o.discount_amount::float8,
                  o.trade_in_credit_used::float8, o.total_amount::float8,
                  s.carrier, s.tracking_number, s.status AS shipment_status,
                  COALESCE((SELECT json_agg(oi.*) FROM order_items oi WHERE oi.order_id = o.id), '[]'::json) AS items
           FROM orders o
           LEFT JOIN shipments s ON s.order_id = o.id
           WHERE o.customer_id = $1
           ORDER BY o.created_at DESC`,
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          `SELECT r.*, r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8,
                  u_tech.full_name AS technician_name,
                  COALESCE((SELECT json_agg(h.* ORDER BY h.created_at ASC) FROM repair_status_history h WHERE h.repair_id = r.id), '[]'::json) AS history
           FROM repairs r
           LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
           WHERE r.customer_id = $1
           ORDER BY r.created_at DESC`,
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          `SELECT wc.*
           FROM warranty_claims wc
           WHERE wc.customer_id = $1
           ORDER BY wc.created_at DESC`,
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          `SELECT t.id, t.request_number, t.customer_id, t.status, t.work_status,
                  t.estimated_min_value::float8, t.estimated_max_value::float8,
                  t.offered_cash_price::float8, t.bonus_percent::float8, t.offered_credit_price::float8,
                  t.payout_type, t.dropoff_method, t.appointment_date, t.inspection_notes,
                  t.kyc_full_name, t.kyc_national_id_masked, t.kyc_crypto_status, t.kyc_phone,
                  t.pdpa_consent_accepted, t.return_requested, t.counter_offer_reason,
                  t.converted_product_id, t.created_at, t.updated_at,
                  COALESCE((SELECT json_agg(ti.*) FROM trade_in_items ti WHERE ti.trade_in_id = t.id), '[]'::json) AS items
           FROM trade_ins t
           WHERE t.customer_id = $1
           ORDER BY t.created_at DESC`,
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          `SELECT w.*, p.name_th AS product_name_th, p.slug AS product_slug
           FROM warranties w
           JOIN products p ON p.id = w.product_id
           WHERE w.customer_id = $1
           ORDER BY w.created_at DESC`,
          [cid]
        )
      : Promise.resolve([]),
    cid
      ? query(
          "SELECT *, total_price::float8 FROM pc_builds WHERE customer_id = $1 ORDER BY updated_at DESC",
          [cid]
        )
      : Promise.resolve([]),
    query(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20",
      [user.id]
    ),
    query(
      "SELECT code, description, discount_type, discount_value::float8, min_order_amount::float8, ends_at FROM coupons WHERE is_active = TRUE AND ends_at > NOW() ORDER BY created_at DESC"
    ),
    cid
      ? query(
          `SELECT p.id, p.slug, p.name_th, p.brand, p.sale_price::float8, p.condition_type, p.condition_grade, p.is_loop_certified,
                  COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
                  COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.svg') AS image_url
           FROM wishlists w
           JOIN products p ON p.id = w.product_id
           LEFT JOIN inventory inv ON inv.product_id = p.id
           WHERE w.customer_id = $1`,
          [cid]
        )
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    user,
    addresses,
    orders,
    repairs,
    claims,
    tradeIns,
    warranties,
    pcBuilds,
    notifications,
    coupons,
    wishlist,
  });
}

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { canVerifyPaymentSlip } from "@/lib/rbac";
import { resolveWarrantyRoute } from "@/lib/warranty-routing";
import { mapRepairStatusToWorkStatus, mapTradeInStatusToWorkStatus } from "@/lib/work-status";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!q) {
    return NextResponse.json({ records: [] });
  }

  const sessionUser = await getSessionUser();
  const tokenParam = req.nextUrl.searchParams.get("token")?.trim() || "";
  const records: Array<Record<string, unknown>> = [];

  try {
    // 1) Search Warranty Claims (LC-..., serial_number, order_number)
    const claims = await query<{
      id: string;
      claim_code: string;
      serial_number: string | null;
      order_number: string | null;
      product_name: string | null;
      issue_description: string;
      work_status: string;
      warranty_route: string | null;
      resolution_type: string | null;
      technician_notes: string | null;
      created_at: string;
      updated_at: string;
      warranty_type: string | null;
      warranty_days: number | null;
      expires_at: string | null;
      condition_type: string | null;
    }>(
      `SELECT wc.id, wc.claim_code, wc.serial_number, wc.order_number, wc.product_name,
              wc.issue_description, wc.work_status, wc.warranty_route, wc.resolution_type,
              wc.technician_notes, wc.created_at, wc.updated_at,
              p.warranty_type, w.warranty_days, w.expires_at, p.condition_type
       FROM warranty_claims wc
       LEFT JOIN warranties w ON w.id = wc.warranty_id
       LEFT JOIN products p ON p.id = w.product_id
       WHERE UPPER(wc.claim_code) = UPPER($1)
          OR UPPER(COALESCE(wc.serial_number, '')) = UPPER($1)
          OR UPPER(COALESCE(wc.order_number, '')) = UPPER($1)
       ORDER BY wc.created_at DESC
       LIMIT 5`,
      [q]
    );

    for (const c of claims) {
      const history = await query(
        `SELECT new_work_status, note, created_at
         FROM work_status_history
         WHERE entity_type = 'claim' AND entity_id = $1
         ORDER BY created_at ASC`,
        [c.id]
      );
      const routing = resolveWarrantyRoute({
        warrantyType: c.warranty_type || (c.warranty_route === "manufacturer_center" ? "official" : c.warranty_route === "shop_lab" ? "shop" : "none"),
        warrantyDays: c.warranty_days ?? (c.warranty_route === "paid_repair" ? 0 : 90),
        expiresAt: c.expires_at,
        conditionType: c.condition_type,
      });
      records.push({
        entityType: "claim",
        code: c.claim_code,
        title: c.product_name || "รายการแจ้งเคลมประกัน",
        subtitle: c.issue_description,
        serialNumber: c.serial_number,
        orderNumber: c.order_number,
        workStatus: c.work_status,
        timelineMode: "full",
        warrantyRouting: routing,
        technicianNotes: c.technician_notes || "",
        history,
        updatedAt: c.updated_at,
      });
    }

    // 2) Search Repairs (REP-..., serial_number)
    const repairs = await query<{
      id: string;
      repair_code: string;
      service_type: string;
      device_description: string;
      symptom_description: string;
      serial_number: string | null;
      status: string;
      work_status: string | null;
      quoted_total: number;
      technician_notes: string | null;
      technician_name: string | null;
      updated_at: string;
    }>(
      `SELECT r.id, r.repair_code, r.service_type, r.device_description, r.symptom_description,
              r.serial_number, r.status, r.work_status, r.quoted_total::float8,
              r.technician_notes, u_tech.full_name AS technician_name, r.updated_at
       FROM repairs r
       LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
       WHERE UPPER(r.repair_code) = UPPER($1)
          OR UPPER(COALESCE(r.serial_number, '')) = UPPER($1)
       ORDER BY r.created_at DESC
       LIMIT 5`,
      [q]
    );

    for (const r of repairs) {
      let history = await query(
        `SELECT new_work_status, note, created_at
         FROM work_status_history
         WHERE entity_type = 'repair' AND entity_id = $1
         ORDER BY created_at ASC`,
        [r.id]
      );
      if (history.length === 0) {
        const legacy = await query<{ new_status: string; note: string; created_at: string }>(
          `SELECT new_status, note, created_at FROM repair_status_history WHERE repair_id = $1 ORDER BY created_at ASC`,
          [r.id]
        );
        history = legacy.map((h) => ({
          new_work_status: mapRepairStatusToWorkStatus(h.new_status),
          note: h.note,
          created_at: h.created_at,
        }));
      }
      records.push({
        entityType: "repair",
        code: r.repair_code,
        title: r.device_description,
        subtitle: r.symptom_description,
        serialNumber: r.serial_number,
        workStatus: r.work_status || mapRepairStatusToWorkStatus(r.status),
        timelineMode: "full",
        quotedTotal: r.quoted_total,
        technicianName: r.technician_name,
        technicianNotes: r.technician_notes || "",
        history,
        updatedAt: r.updated_at,
      });
    }

    // 3) Search Trade-ins (TI-..., trade_in_items.serial_number)
    const tradeIns = await query<{
      id: string;
      request_number: string;
      status: string;
      work_status: string | null;
      offered_cash_price: number | null;
      offered_credit_price: number | null;
      estimated_min_value: number;
      estimated_max_value: number;
      return_requested: boolean;
      updated_at: string;
      brand: string | null;
      model: string | null;
      serial_number: string | null;
    }>(
      `SELECT t.id, t.request_number, t.status, t.work_status,
              t.offered_cash_price::float8, t.offered_credit_price::float8,
              t.estimated_min_value::float8, t.estimated_max_value::float8,
              t.return_requested, t.updated_at,
              ti.brand, ti.model, ti.serial_number
       FROM trade_ins t
       LEFT JOIN trade_in_items ti ON ti.trade_in_id = t.id
       WHERE UPPER(t.request_number) = UPPER($1)
          OR UPPER(COALESCE(ti.serial_number, '')) = UPPER($1)
       ORDER BY t.created_at DESC
       LIMIT 5`,
      [q]
    );

    for (const ti of tradeIns) {
      const history = await query(
        `SELECT new_work_status, note, created_at
         FROM work_status_history
         WHERE entity_type = 'trade_in' AND entity_id = $1
         ORDER BY created_at ASC`,
        [ti.id]
      );
      records.push({
        entityType: "trade_in",
        code: ti.request_number,
        title: `${ti.brand || ""} ${ti.model || "อุปกรณ์ Trade-in"}`.trim(),
        subtitle: ti.offered_credit_price
          ? `ราคาเสนอซื้อ ฿${Number(ti.offered_cash_price ?? 0).toLocaleString()} / เครดิตร้าน ฿${Number(ti.offered_credit_price).toLocaleString()}`
          : `ประเมินเบื้องต้น ฿${ti.estimated_min_value.toLocaleString()}–฿${ti.estimated_max_value.toLocaleString()}`,
        serialNumber: ti.serial_number,
        workStatus: ti.work_status || mapTradeInStatusToWorkStatus(ti.status),
        timelineMode: "trade_in",
        returnRequested: ti.return_requested,
        history,
        updatedAt: ti.updated_at,
      });
    }

    // 4) Search Orders / Warranties by Order Number, Serial Number, or Warranty Code
    const warrantyHits = await query<{
      warranty_code: string;
      serial_number: string | null;
      warranty_days: number;
      expires_at: string;
      product_name: string;
      warranty_type: string | null;
      condition_type: string | null;
      order_number: string | null;
    }>(
      `SELECT w.warranty_code, w.serial_number, w.warranty_days, w.expires_at,
              p.name_th AS product_name, p.warranty_type, p.condition_type,
              o.order_number
       FROM warranties w
       JOIN products p ON p.id = w.product_id
       LEFT JOIN order_items oi ON oi.id = w.order_item_id
       LEFT JOIN orders o ON o.id = oi.order_id
       WHERE UPPER(COALESCE(w.serial_number, '')) = UPPER($1)
          OR UPPER(w.warranty_code) = UPPER($1)
          OR UPPER(COALESCE(o.order_number, '')) = UPPER($1)
       LIMIT 5`,
      [q]
    );

    const orderHits = await query<{
      order_number: string;
      order_status: string;
      customer_id: string | null;
      is_guest: boolean;
      guest_access_token: string | null;
      slip_image_url: string | null;
      total_amount: number;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT o.order_number, o.order_status, o.customer_id, o.is_guest, o.guest_access_token,
              o.total_amount::float8, o.created_at, o.updated_at,
              (SELECT p.slip_image_url
               FROM payments p
               WHERE p.order_id = o.id AND p.slip_image_url IS NOT NULL
               ORDER BY p.created_at DESC
               LIMIT 1) AS slip_image_url
       FROM orders o
       WHERE UPPER(o.order_number) = UPPER($1)
       LIMIT 3`,
      [q]
    );

    for (const o of orderHits) {
      let hasGuestToken = false;
      if (o.is_guest && o.guest_access_token && tokenParam) {
        const expected = Buffer.from(o.guest_access_token, "utf8");
        const actual = Buffer.from(tokenParam, "utf8");
        hasGuestToken =
          expected.length === actual.length &&
          crypto.timingSafeEqual(expected, actual);
      }

      const canSeeSlip = Boolean(
        (sessionUser && canVerifyPaymentSlip(sessionUser.roleCode, sessionUser.permissions)) ||
          (sessionUser?.customerId && o.customer_id === sessionUser.customerId) ||
          hasGuestToken
      );

      const slipImageUrl =
        canSeeSlip && o.slip_image_url
          ? o.is_guest && hasGuestToken
            ? `${o.slip_image_url}?token=${encodeURIComponent(tokenParam)}`
            : o.slip_image_url
          : null;

      records.push({
        entityType: "order",
        code: o.order_number,
        title: `คำสั่งซื้อ ${o.order_number}`,
        subtitle: `สถานะออเดอร์: ${o.order_status} • ยอดรวม ฿${o.total_amount.toLocaleString()}`,
        orderNumber: o.order_number,
        slipImageUrl,
        workStatus: o.order_status === "delivered" ? "closed" : o.order_status === "shipped" ? "shipping_return" : "received_request",
        timelineMode: "full",
        history: [
          {
            new_work_status: "received_request",
            note: `สร้างคำสั่งซื้อ ${o.order_number} เรียบร้อย`,
            created_at: o.created_at,
          },
        ],
        updatedAt: o.updated_at,
      });
    }

    for (const w of warrantyHits) {
      const routing = resolveWarrantyRoute({
        warrantyType: w.warranty_type,
        warrantyDays: w.warranty_days,
        expiresAt: w.expires_at,
        conditionType: w.condition_type,
      });
      // Avoid duplicating if already matched as claim on same serial
      const alreadyClaimed = records.some(
        (r) => r.entityType === "claim" && r.serialNumber === w.serial_number
      );
      if (!alreadyClaimed) {
        records.push({
          entityType: "warranty",
          code: w.warranty_code,
          title: w.product_name,
          subtitle: `ใบรับประกัน ${w.warranty_code} (หมดอายุ ${new Date(w.expires_at).toLocaleDateString("th-TH")})`,
          serialNumber: w.serial_number,
          orderNumber: w.order_number,
          workStatus: "received_request",
          timelineMode: "full",
          warrantyRouting: routing,
          history: [],
          updatedAt: w.expires_at,
        });
      }
    }

    return NextResponse.json({ records });
  } catch (err) {
    console.error("Unified tracking GET error:", err);
    return NextResponse.json(
      { error: "ค้นหาสถานะไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

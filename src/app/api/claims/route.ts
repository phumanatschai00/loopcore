import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";
import { requireStaffPermission, requireUser } from "@/lib/auth";
import { generateCode } from "@/lib/format";
import { notifyStaffRoles, recordAuditLog } from "@/lib/audit";
import { resolveWarrantyRoute } from "@/lib/warranty-routing";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";
import { WORK_STATUS_LABELS } from "@/lib/work-status";

export async function GET(req: NextRequest) {
  const lookup = req.nextUrl.searchParams.get("lookup")?.trim();

  if (lookup) {
    const warranty = await queryOne<{
      id: string;
      warranty_code: string;
      serial_number: string | null;
      warranty_days: number;
      expires_at: string;
      product_id: string;
      order_item_id: string | null;
      product_name: string;
      warranty_type: string;
      condition_type: string;
      order_number: string | null;
    }>(
      `SELECT w.id, w.warranty_code, w.serial_number, w.warranty_days, w.expires_at,
              w.product_id, w.order_item_id,
              p.name_th AS product_name, p.warranty_type, p.condition_type,
              o.order_number
       FROM warranties w
       JOIN products p ON p.id = w.product_id
       LEFT JOIN order_items oi ON oi.id = w.order_item_id
       LEFT JOIN orders o ON o.id = oi.order_id
       WHERE UPPER(COALESCE(w.serial_number, '')) = UPPER($1)
          OR UPPER(w.warranty_code) = UPPER($1)
          OR UPPER(COALESCE(o.order_number, '')) = UPPER($1)
       ORDER BY w.created_at DESC
       LIMIT 1`,
      [lookup]
    );

    if (!warranty) {
      const routing = resolveWarrantyRoute({
        warrantyType: "none",
        warrantyDays: 0,
      });
      return NextResponse.json({ found: false, warranty: null, routing });
    }

    const routing = resolveWarrantyRoute({
      warrantyType: warranty.warranty_type,
      warrantyDays: warranty.warranty_days,
      expiresAt: warranty.expires_at,
      conditionType: warranty.condition_type,
    });

    return NextResponse.json({
      found: true,
      warranty: {
        id: warranty.id,
        warrantyCode: warranty.warranty_code,
        serialNumber: warranty.serial_number,
        orderNumber: warranty.order_number,
        productName: warranty.product_name,
        warrantyType: warranty.warranty_type,
        warrantyDays: warranty.warranty_days,
        expiresAt: warranty.expires_at,
      },
      routing,
    });
  }

  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json({ claims: [], warranties: [] });
  }

  const [claims, warranties] = await Promise.all([
    query(
      `SELECT wc.*,
              COALESCE(
                (SELECT json_agg(wsh.* ORDER BY wsh.created_at ASC)
                 FROM work_status_history wsh
                 WHERE wsh.entity_type = 'claim' AND wsh.entity_id = wc.id),
                '[]'::json
              ) AS history
       FROM warranty_claims wc
       WHERE wc.customer_id = $1
       ORDER BY wc.created_at DESC`,
      [auth.user.customerId]
    ),
    query(
      `SELECT w.id, w.warranty_code, w.serial_number, w.warranty_days, w.expires_at, w.status,
              p.name_th AS product_name, p.warranty_type, p.condition_type
       FROM warranties w
       JOIN products p ON p.id = w.product_id
       WHERE w.customer_id = $1
       ORDER BY w.created_at DESC`,
      [auth.user.customerId]
    ),
  ]);

  return NextResponse.json({ claims, warranties });
}

const createClaimSchema = z.object({
  serialNumber: z.string().optional().default(""),
  orderNumber: z.string().optional().default(""),
  warrantyId: z.string().uuid().optional().nullable(),
  productName: z.string().optional().default(""),
  issueDescription: z.string().min(5, "กรุณาระบุอาการเสียหรือปัญหาที่พบ"),
  photos: z.array(z.string()).default([]),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json({ error: "สำหรับบัญชีลูกค้าสมาชิก" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = createClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลแจ้งเคลมไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const lookupKey = d.serialNumber.trim() || d.orderNumber.trim();

    let warrantyRow: {
      id: string;
      order_item_id: string | null;
      serial_number: string | null;
      warranty_days: number;
      expires_at: string;
      product_name: string;
      warranty_type: string;
      condition_type: string;
    } | null = null;

    if (d.warrantyId) {
      warrantyRow = await queryOne(
        `SELECT w.id, w.order_item_id, w.serial_number, w.warranty_days, w.expires_at,
                p.name_th AS product_name, p.warranty_type, p.condition_type
         FROM warranties w
         JOIN products p ON p.id = w.product_id
         WHERE w.id = $1`,
        [d.warrantyId]
      );
    } else if (lookupKey) {
      warrantyRow = await queryOne(
        `SELECT w.id, w.order_item_id, w.serial_number, w.warranty_days, w.expires_at,
                p.name_th AS product_name, p.warranty_type, p.condition_type
         FROM warranties w
         JOIN products p ON p.id = w.product_id
         LEFT JOIN order_items oi ON oi.id = w.order_item_id
         LEFT JOIN orders o ON o.id = oi.order_id
         WHERE UPPER(COALESCE(w.serial_number, '')) = UPPER($1)
            OR UPPER(w.warranty_code) = UPPER($1)
            OR UPPER(COALESCE(o.order_number, '')) = UPPER($1)
         ORDER BY w.created_at DESC
         LIMIT 1`,
        [lookupKey]
      );
    }

    const routing = warrantyRow
      ? resolveWarrantyRoute({
          warrantyType: warrantyRow.warranty_type,
          warrantyDays: warrantyRow.warranty_days,
          expiresAt: warrantyRow.expires_at,
          conditionType: warrantyRow.condition_type,
        })
      : resolveWarrantyRoute({ warrantyType: "none", warrantyDays: 0 });

    const claimCode = generateCode("LC");
    const productName = warrantyRow?.product_name || d.productName || "อุปกรณ์ที่แจ้งเคลม";
    const serialNumber = d.serialNumber.trim() || warrantyRow?.serial_number || "";

    const claim = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO warranty_claims (
           claim_code, customer_id, order_item_id, warranty_id,
           serial_number, order_number, product_name, issue_description,
           photos, work_status, warranty_route
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'received_request',$10)
         RETURNING *`,
        [
          claimCode,
          auth.user.customerId,
          warrantyRow?.order_item_id ?? null,
          warrantyRow?.id ?? null,
          serialNumber || null,
          d.orderNumber.trim() || null,
          productName,
          d.issueDescription,
          JSON.stringify(d.photos),
          routing.route,
        ]
      );
      const row = res.rows[0];

      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('claim', $1, NULL, 'received_request', $2, $3)`,
        [row.id, `รับเรื่องแจ้งเคลม (${routing.labelTh})`, auth.user.id]
      );

      return row;
    });

    await dispatchStatusChangeNotification({
      userId: auth.user.id,
      email: auth.user.email,
      eventType: "claim",
      referenceCode: claimCode,
      title: `เปิดใบเคลม ${claimCode} สำเร็จ`,
      message: `${productName} • เส้นทาง: ${routing.labelTh}`,
      linkUrl: `/services?q=${claimCode}`,
    });

    await notifyStaffRoles(
      ["super_admin", "admin", "technician"],
      `ใบเคลมใหม่ ${claimCode}`,
      `${auth.user.fullName}: ${productName} (${routing.labelTh})`,
      "repair",
      "/admin/repairs"
    );

    await recordAuditLog({
      actor: auth.user,
      action: "WARRANTY_CLAIM_CREATED",
      entityType: "warranty_claim",
      entityId: claim.id,
      afterData: { claimCode, route: routing.route, serialNumber },
    });

    return NextResponse.json({
      claim,
      routing,
      message: `เปิดใบเคลมสำเร็จ! รหัสเคลมคือ ${claimCode} (${routing.labelTh})`,
    });
  } catch (err) {
    console.error("Claims POST error:", err);
    return NextResponse.json(
      { error: "ส่งเรื่องแจ้งเคลมไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

const patchClaimSchema = z.object({
  claimId: z.string().uuid(),
  workStatus: z.enum([
    "received_request",
    "item_received",
    "inspecting",
    "service_or_parts",
    "repaired_or_replaced",
    "shipping_return",
    "closed",
    "cancelled",
  ]),
  resolutionType: z.enum(["repair", "replace", "refund", "rejected"]).optional().nullable(),
  technicianNotes: z.string().optional(),
  note: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("repairs.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = patchClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const existingRes = await client.query(
        `SELECT wc.*, c.user_id, u.email AS user_email
         FROM warranty_claims wc
         JOIN customers c ON c.id = wc.customer_id
         JOIN users u ON u.id = c.user_id
         WHERE wc.id = $1 FOR UPDATE`,
        [d.claimId]
      );
      if (existingRes.rows.length === 0) throw new Error("NOT_FOUND");
      const cur = existingRes.rows[0];

      await client.query(
        `UPDATE warranty_claims
         SET work_status = $1,
             resolution_type = COALESCE($2, resolution_type),
             technician_notes = COALESCE($3, technician_notes),
             updated_at = NOW()
         WHERE id = $4`,
        [d.workStatus, d.resolutionType ?? null, d.technicianNotes ?? null, d.claimId]
      );

      const labelTh = WORK_STATUS_LABELS[d.workStatus]?.labelTh || d.workStatus;
      const historyNote = d.note || d.technicianNotes || `อัปเดตสถานะเป็น "${labelTh}"`;
      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('claim', $1, $2, $3, $4, $5)`,
        [d.claimId, cur.work_status, d.workStatus, historyNote, auth.user.id]
      );

      return {
        claimCode: cur.claim_code as string,
        userId: cur.user_id as string,
        email: cur.user_email as string,
        labelTh,
        historyNote,
      };
    });

    await dispatchStatusChangeNotification({
      userId: updated.userId,
      email: updated.email,
      eventType: "claim",
      referenceCode: updated.claimCode,
      title: `อัปเดตใบเคลม ${updated.claimCode}: ${updated.labelTh}`,
      message: updated.historyNote,
      linkUrl: `/services?q=${updated.claimCode}`,
    });

    await recordAuditLog({
      actor: auth.user,
      action: "WARRANTY_CLAIM_UPDATED",
      entityType: "warranty_claim",
      entityId: d.claimId,
      afterData: { workStatus: d.workStatus, resolutionType: d.resolutionType },
    });

    return NextResponse.json({ message: "อัปเดตสถานะเคลมและแจ้งเตือนลูกค้าแล้ว" });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "ไม่พบใบเคลมนี้" }, { status: 404 });
    }
    console.error("Claims PATCH error:", err);
    return NextResponse.json({ error: "อัปเดตใบเคลมไม่สำเร็จ" }, { status: 500 });
  }
}

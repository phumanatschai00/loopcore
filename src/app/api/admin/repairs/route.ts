import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { REPAIR_STATUS_LABELS } from "@/lib/format";
import { mapRepairStatusToWorkStatus } from "@/lib/work-status";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";

export async function GET() {
  const auth = await requireStaffPermission("repairs.manage");
  if (auth.error) return auth.error;

  const [repairs, technicians, submittedBuilds, claims] = await Promise.all([
    query(`
      SELECT r.*, r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8, r.customer_budget::float8,
             u.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
             c.member_code, u_tech.full_name AS technician_name,
             COALESCE((SELECT json_agg(h.* ORDER BY h.created_at ASC) FROM repair_status_history h WHERE h.repair_id = r.id), '[]'::json) AS history
      FROM repairs r
      JOIN customers c ON c.id = r.customer_id
      JOIN users u ON u.id = c.user_id
      LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
      ORDER BY r.created_at DESC
    `),
    query(`
      SELECT u.id, u.full_name, u.email
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE r.code IN ('technician', 'admin', 'super_admin') AND u.is_active = TRUE
    `),
    query(`
      SELECT pb.*, pb.total_price::float8, u.full_name AS customer_name, u.email AS customer_email
      FROM pc_builds pb
      LEFT JOIN customers c ON c.id = pb.customer_id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE pb.status IN ('submitted_for_review', 'reviewed')
      ORDER BY pb.updated_at DESC
    `),
    query(`
      SELECT wc.*, u.full_name AS customer_name, u.phone AS customer_phone
      FROM warranty_claims wc
      JOIN customers c ON c.id = wc.customer_id
      JOIN users u ON u.id = c.user_id
      ORDER BY wc.created_at DESC
    `),
  ]);

  return NextResponse.json({ repairs, technicians, submittedBuilds, claims });
}

const repairPatchSchema = z.object({
  repairId: z.string().uuid(),
  status: z.enum([
    "received",
    "diagnosing",
    "awaiting_approval",
    "repairing",
    "waiting_parts",
    "completed",
    "delivered",
  ]),
  assignedTechnicianId: z.string().uuid().nullable().optional(),
  partsCost: z.number().nonnegative().optional(),
  laborCost: z.number().nonnegative().optional(),
  estimatedCompletionDate: z.string().nullable().optional(),
  technicianNotes: z.string().optional(),
  historyNote: z.string().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("repairs.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = repairPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }
    const d = parsed.data;

    const info = await withTransaction(async (client) => {
      const repRes = await client.query(
        `SELECT r.*, c.user_id
         FROM repairs r
         JOIN customers c ON c.id = r.customer_id
         WHERE r.id = $1 FOR UPDATE`,
        [d.repairId]
      );
      if (repRes.rows.length === 0) throw new Error("NOT_FOUND");
      const cur = repRes.rows[0];

      const parts = d.partsCost ?? Number(cur.parts_cost);
      const labor = d.laborCost ?? Number(cur.labor_cost);
      const quoted = parts + labor;
      const nextWorkStatus = mapRepairStatusToWorkStatus(d.status);

      await client.query(
        `UPDATE repairs SET
           status = $1,
           work_status = $2,
           assigned_technician_id = COALESCE($3, assigned_technician_id),
           parts_cost = $4,
           labor_cost = $5,
           quoted_total = $6,
           estimated_completion_date = COALESCE($7, estimated_completion_date),
           technician_notes = COALESCE($8, technician_notes),
           updated_at = NOW()
         WHERE id = $9`,
        [
          d.status,
          nextWorkStatus,
          d.assignedTechnicianId ?? null,
          parts,
          labor,
          quoted,
          d.estimatedCompletionDate ?? null,
          d.technicianNotes ?? null,
          d.repairId,
        ]
      );

      if (cur.status !== d.status || d.historyNote) {
        const statusLabel = REPAIR_STATUS_LABELS[d.status]?.th || d.status;
        await client.query(
          `INSERT INTO repair_status_history (repair_id, previous_status, new_status, note, changed_by)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            d.repairId,
            cur.status,
            d.status,
            d.historyNote || `อัปเดตสถานะเป็น "${statusLabel}"`,
            auth.user.id,
          ]
        );
        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES ('repair', $1, $2, $3, $4, $5)`,
          [
            d.repairId,
            cur.work_status || mapRepairStatusToWorkStatus(cur.status),
            nextWorkStatus,
            d.historyNote || `อัปเดตสถานะเป็น "${statusLabel}"`,
            auth.user.id,
          ]
        );
      }

      return {
        userId: cur.user_id as string,
        repairCode: cur.repair_code as string,
        statusLabel: REPAIR_STATUS_LABELS[d.status]?.th || d.status,
        quoted,
      };
    });

    await dispatchStatusChangeNotification({
      userId: info.userId,
      eventType: "repair",
      referenceCode: info.repairCode,
      title: `อัปเดตงานซ่อม ${info.repairCode}: ${info.statusLabel}`,
      message: `${d.historyNote || d.technicianNotes || "ทีมช่างอัปเดตสถานะงานบริการของคุณแล้ว"} (ยอดประเมิน ฿${info.quoted.toLocaleString()})`,
      linkUrl: `/services?q=${info.repairCode}`,
    });

    await recordAuditLog({
      actor: auth.user,
      action: "REPAIR_STATUS_UPDATED",
      entityType: "repair",
      entityId: d.repairId,
      afterData: { status: d.status, quotedTotal: info.quoted },
    });

    return NextResponse.json({ message: "อัปเดตงานซ่อมและแจ้งเตือนลูกค้าแล้ว" });
  } catch (err) {
    console.error("Admin repair PATCH error:", err);
    return NextResponse.json({ error: "อัปเดตงานซ่อมไม่สำเร็จ" }, { status: 500 });
  }
}

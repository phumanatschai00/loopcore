import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";
import { getSessionUser, requireUser } from "@/lib/auth";
import { generateCode } from "@/lib/format";
import { notifyStaffRoles, recordAuditLog } from "@/lib/audit";
import { mapRepairStatusToWorkStatus } from "@/lib/work-status";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code")?.trim();
  const user = await getSessionUser();

  if (code) {
    const repair = await queryOne(
      `SELECT r.id, r.repair_code, r.service_type, r.device_description,
              r.symptom_description, r.serial_number, r.appointment_date, r.appointment_slot,
              r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8,
              r.estimated_completion_date, r.status, r.work_status, r.technician_notes,
              r.created_at, r.updated_at,
              u_tech.full_name AS technician_name
       FROM repairs r
       LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
       WHERE UPPER(r.repair_code) = UPPER($1)`,
      [code]
    );
    if (!repair) {
      return NextResponse.json(
        { error: "ไม่พบรหัสงานซ่อมนี้ในระบบ" },
        { status: 404 }
      );
    }
    const history = await query(
      "SELECT * FROM repair_status_history WHERE repair_id = $1 ORDER BY created_at ASC",
      [repair.id]
    );
    return NextResponse.json({ repair, history });
  }

  if (!user?.customerId) {
    return NextResponse.json({ repairs: [] });
  }

  const repairs = await query(
    `SELECT r.*, r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8,
            u_tech.full_name AS technician_name,
            COALESCE(
              (SELECT json_agg(h.* ORDER BY h.created_at ASC)
               FROM repair_status_history h WHERE h.repair_id = r.id),
              '[]'::json
            ) AS history
     FROM repairs r
     LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
     WHERE r.customer_id = $1
     ORDER BY r.created_at DESC`,
    [user.customerId]
  );

  return NextResponse.json({ repairs });
}

const createRepairSchema = z.object({
  serviceType: z.enum([
    "custom_build",
    "upgrade",
    "repair",
    "cleaning",
    "diagnostic",
    "os_software",
    "bios_flash",
  ]),
  deviceDescription: z.string().min(3, "กรุณาระบุรุ่นอุปกรณ์/สเปกเครื่อง"),
  symptomDescription: z.string().min(5, "กรุณาระบุอาการหรือความต้องการ"),
  serialNumber: z.string().optional().default(""),
  appointmentDate: z.string().min(8, "กรุณาเลือกวันนัดหมาย"),
  appointmentSlot: z.string().min(3, "กรุณาเลือกช่วงเวลา"),
  customerBudget: z.number().nonnegative().optional().nullable(),
  photos: z.array(z.string()).default([]),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json(
      { error: "กรุณาเข้าสู่ระบบด้วยบัญชีลูกค้าสมาชิก" },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createRepairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const repairCode = generateCode("REP");

    const repair = await withTransaction(async (client) => {
      const repRes = await client.query(
        `INSERT INTO repairs (
           repair_code, customer_id, service_type, device_description,
           symptom_description, serial_number, photos, appointment_date, appointment_slot,
           customer_budget, status, work_status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'received',$11)
         RETURNING *`,
        [
          repairCode,
          auth.user.customerId,
          d.serviceType,
          d.deviceDescription,
          d.symptomDescription,
          d.serialNumber.trim() || null,
          JSON.stringify(d.photos),
          d.appointmentDate,
          d.appointmentSlot,
          d.customerBudget ?? null,
          mapRepairStatusToWorkStatus("received"),
        ]
      );
      const row = repRes.rows[0];

      await client.query(
        `INSERT INTO repair_status_history (repair_id, previous_status, new_status, note, changed_by)
         VALUES ($1, NULL, 'received', 'สร้างใบนัดหมายบริการออนไลน์เรียบร้อย รอรับเครื่องเข้าศูนย์ LOOPCORE Lab', $2)`,
        [row.id, auth.user.id]
      );

      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('repair', $1, NULL, $2, 'รับเรื่องนัดหมายบริการเข้าสู่ระบบติดตามงาน 7 ขั้นตอน', $3)`,
        [row.id, mapRepairStatusToWorkStatus("received"), auth.user.id]
      );

      return row;
    });

    await dispatchStatusChangeNotification({
      userId: auth.user.id,
      email: auth.user.email,
      eventType: "repair",
      referenceCode: repairCode,
      title: `จองบริการ ${repairCode} สำเร็จ`,
      message: `นัดหมายวันที่ ${d.appointmentDate} เวลา ${d.appointmentSlot} — ติดตามสถานะได้แบบ Real-time`,
      linkUrl: `/services?q=${repairCode}`,
    });

    await notifyStaffRoles(
      ["super_admin", "admin", "technician"],
      `นัดหมายงานบริการใหม่ ${repairCode}`,
      `${auth.user.fullName}: ${d.deviceDescription} (${d.appointmentDate})`,
      "repair",
      "/admin/repairs"
    );

    await recordAuditLog({
      actor: auth.user,
      action: "REPAIR_BOOKING_CREATED",
      entityType: "repair",
      entityId: repair.id,
      afterData: { repairCode, serviceType: d.serviceType },
    });

    return NextResponse.json({
      repair,
      message: `จองบริการสำเร็จ! รหัสงานซ่อมของคุณคือ ${repairCode}`,
    });
  } catch (err) {
    console.error("Repair POST error:", err);
    return NextResponse.json(
      { error: "สร้างใบนัดหมายบริการไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const { repairId, approve } = (await req.json()) as {
    repairId?: string;
    approve?: boolean;
  };
  if (!repairId) {
    return NextResponse.json({ error: "ไม่พบรหัสงานซ่อม" }, { status: 400 });
  }

  const repair = await queryOne<{
    id: string;
    customer_id: string;
    repair_code: string;
    status: string;
    work_status: string;
    quoted_total: string;
  }>(
    "SELECT id, customer_id, repair_code, status, work_status, quoted_total FROM repairs WHERE id = $1",
    [repairId]
  );

  if (!repair || repair.customer_id !== auth.user.customerId) {
    return NextResponse.json({ error: "ไม่พบรายการงานซ่อม" }, { status: 404 });
  }
  if (repair.status !== "awaiting_approval") {
    return NextResponse.json(
      { error: "รายการนี้ไม่ได้อยู่ในสถานะรออนุมัติราคา" },
      { status: 400 }
    );
  }

  const nextStatus = approve ? "repairing" : "delivered";
  const nextWorkStatus = mapRepairStatusToWorkStatus(nextStatus);
  const note = approve
    ? `ลูกค้าอนุมัติใบเสนอราคา ฿${Number(repair.quoted_total).toLocaleString()} แล้ว`
    : "ลูกค้าไม่อนุมัติซ่อม ขอรับเครื่องคืน";

  await withTransaction(async (client) => {
    await client.query(
      "UPDATE repairs SET status = $1, work_status = $2, updated_at = NOW() WHERE id = $3",
      [nextStatus, nextWorkStatus, repair.id]
    );
    await client.query(
      `INSERT INTO repair_status_history (repair_id, previous_status, new_status, note, changed_by)
       VALUES ($1, 'awaiting_approval', $2, $3, $4)`,
      [repair.id, nextStatus, note, auth.user.id]
    );
    await client.query(
      `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
       VALUES ('repair', $1, $2, $3, $4, $5)`,
      [repair.id, repair.work_status, nextWorkStatus, note, auth.user.id]
    );
  });

  await dispatchStatusChangeNotification({
    userId: auth.user.id,
    email: auth.user.email,
    eventType: "repair",
    referenceCode: repair.repair_code,
    title: `อัปเดตงานซ่อม ${repair.repair_code}`,
    message: note,
    linkUrl: `/services?q=${repair.repair_code}`,
  });

  await notifyStaffRoles(
    ["super_admin", "admin", "technician"],
    `อัปเดตงานซ่อม ${repair.repair_code}`,
    note,
    "repair",
    "/admin/repairs"
  );

  return NextResponse.json({ status: nextStatus, message: note });
}

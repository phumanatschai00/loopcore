import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";

export async function GET() {
  const auth = await requireStaffPermission("inventory.manage");
  if (auth.error) return auth.error;

  const [stockItems, transactions, serials, claimIntakeQueue] = await Promise.all([
    query(`
      SELECT p.id AS product_id, p.sku, p.name_th, p.condition_type, p.condition_grade,
             p.cost_price::float8, p.sale_price::float8, c.name_th AS category_name_th,
             inv.quantity_on_hand, inv.quantity_reserved, inv.low_stock_threshold, inv.warehouse_location, inv.updated_at
      FROM inventory inv
      JOIN products p ON p.id = inv.product_id
      JOIN categories c ON c.id = p.category_id
      WHERE p.is_active = TRUE
      ORDER BY (inv.quantity_on_hand <= inv.low_stock_threshold) DESC, inv.quantity_on_hand ASC
    `),
    query(`
      SELECT it.*, p.sku, p.name_th, u.full_name AS actor_name
      FROM inventory_transactions it
      JOIN products p ON p.id = it.product_id
      LEFT JOIN users u ON u.id = it.created_by
      ORDER BY it.created_at DESC
      LIMIT 40
    `),
    query(`
      SELECT ins.*, p.sku, p.name_th
      FROM inventory_serials ins
      JOIN products p ON p.id = ins.product_id
      ORDER BY ins.created_at DESC
      LIMIT 60
    `),
    query(`
      SELECT wc.id, wc.claim_code, wc.serial_number, wc.product_name, wc.work_status, wc.warranty_route,
             wc.created_at, u.full_name AS customer_name, u.phone AS customer_phone
      FROM warranty_claims wc
      JOIN customers c ON c.id = wc.customer_id
      JOIN users u ON u.id = c.user_id
      WHERE wc.work_status IN ('received_request', 'item_received', 'repaired_or_replaced', 'shipping_return')
      ORDER BY wc.created_at DESC
    `),
  ]);

  return NextResponse.json({ stockItems, transactions, serials, claimIntakeQueue });
}

const stockMutationSchema = z.object({
  productId: z.string().uuid(),
  transactionType: z.enum(["stock_in", "adjustment", "trade_in_intake"]),
  quantityChange: z.number().int(),
  serialNumber: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  warehouseLocation: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireStaffPermission("inventory.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = stockMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลคลังสินค้าไม่ถูกต้อง" }, { status: 400 });
    }

    const d = parsed.data;
    const balanceAfter = await withTransaction(async (client) => {
      const invRes = await client.query(
        "SELECT id, quantity_on_hand FROM inventory WHERE product_id = $1 FOR UPDATE",
        [d.productId]
      );
      if (invRes.rows.length === 0) throw new Error("NOT_FOUND");
      const current = invRes.rows[0].quantity_on_hand as number;
      const next = Math.max(0, current + d.quantityChange);

      await client.query(
        `UPDATE inventory SET quantity_on_hand = $1,
           warehouse_location = COALESCE($2, warehouse_location),
           updated_at = NOW()
         WHERE id = $3`,
        [next, d.warehouseLocation ?? null, invRes.rows[0].id]
      );

      if (d.serialNumber.trim()) {
        await client.query(
          `INSERT INTO inventory_serials (product_id, serial_number, status, notes)
           VALUES ($1, $2, 'in_stock', $3) ON CONFLICT (serial_number) DO NOTHING`,
          [d.productId, d.serialNumber.trim(), d.notes]
        );
      }

      await client.query(
        `INSERT INTO inventory_transactions (
           product_id, transaction_type, quantity_change, balance_after,
           serial_number, reference_type, notes, created_by
         ) VALUES ($1,$2,$3,$4,$5,'manual_stock',$6,$7)`,
        [
          d.productId,
          d.transactionType,
          d.quantityChange,
          next,
          d.serialNumber.trim() || null,
          d.notes || "Manual stock update",
          auth.user.id,
        ]
      );

      return next;
    });

    await recordAuditLog({
      actor: auth.user,
      action: "INVENTORY_MUTATED",
      entityType: "inventory",
      entityId: d.productId,
      afterData: {
        type: d.transactionType,
        change: d.quantityChange,
        balanceAfter,
      },
    });

    return NextResponse.json({ balanceAfter, message: "อัปเดตสต็อกและบันทึกประวัติเรียบร้อย" });
  } catch (err) {
    console.error("Inventory POST error:", err);
    return NextResponse.json({ error: "อัปเดตสต็อกไม่สำเร็จ" }, { status: 500 });
  }
}

const inventoryPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_serial_status"),
    serialId: z.string().uuid(),
    status: z.enum(["in_stock", "reserved", "sold", "rma", "retired"]),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("receive_claim_item"),
    claimId: z.string().uuid(),
    serialNumber: z.string().optional(),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal("ship_claim_return"),
    claimId: z.string().uuid(),
    note: z.string().optional(),
  }),
]);

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("inventory.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = inventoryPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลคลังสินค้าไม่ถูกต้อง" }, { status: 400 });
    }

    const d = parsed.data;
    if (d.action === "update_serial_status") {
      await withTransaction(async (client) => {
        const res = await client.query(
          `UPDATE inventory_serials
           SET status = $1,
               notes = COALESCE($2, notes)
           WHERE id = $3
           RETURNING serial_number`,
          [d.status, d.notes ?? null, d.serialId]
        );
        if (res.rows.length === 0) throw new Error("NOT_FOUND");
      });

      await recordAuditLog({
        actor: auth.user,
        action: "SERIAL_STATUS_UPDATED",
        entityType: "inventory_serial",
        entityId: d.serialId,
        afterData: { status: d.status },
      });
      return NextResponse.json({ message: "อัปเดตสถานะ Serial Number เรียบร้อย" });
    }

    const nextWorkStatus =
      d.action === "receive_claim_item" ? "item_received" : "shipping_return";
    const defaultNote =
      d.action === "receive_claim_item"
        ? "คลังสินค้ารับของเคลมเข้าสู่ระบบเรียบร้อย รอส่งต่อห้อง Lab"
        : "คลังสินค้าแพ็กและจัดส่งสินค้าเคลมคืนลูกค้าแล้ว";

    const claimOutcome = await withTransaction(async (client) => {
      const cRes = await client.query(
        `SELECT wc.*, c.user_id, u.email AS user_email
         FROM warranty_claims wc
         JOIN customers c ON c.id = wc.customer_id
         JOIN users u ON u.id = c.user_id
         WHERE wc.id = $1 FOR UPDATE`,
        [d.claimId]
      );
      if (cRes.rows.length === 0) throw new Error("NOT_FOUND");
      const cur = cRes.rows[0];

      await client.query(
        "UPDATE warranty_claims SET work_status = $1, updated_at = NOW() WHERE id = $2",
        [nextWorkStatus, d.claimId]
      );

      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('claim', $1, $2, $3, $4, $5)`,
        [d.claimId, cur.work_status, nextWorkStatus, d.note || defaultNote, auth.user.id]
      );

      if (d.action === "receive_claim_item") {
        const sn = (d.serialNumber || cur.serial_number || "").trim();
        if (sn) {
          await client.query(
            "UPDATE inventory_serials SET status = 'rma', notes = COALESCE(notes, '') || ' [RMA]' WHERE UPPER(serial_number) = UPPER($1)",
            [sn]
          );
        }
      }

      return {
        claimCode: cur.claim_code as string,
        userId: cur.user_id as string,
        email: cur.user_email as string,
      };
    });

    await dispatchStatusChangeNotification({
      userId: claimOutcome.userId,
      email: claimOutcome.email,
      eventType: "claim",
      referenceCode: claimOutcome.claimCode,
      title: `อัปเดตใบเคลม ${claimOutcome.claimCode}`,
      message: d.note || defaultNote,
      linkUrl: `/services?q=${claimOutcome.claimCode}`,
    });

    await recordAuditLog({
      actor: auth.user,
      action: d.action === "receive_claim_item" ? "WAREHOUSE_CLAIM_RECEIVED" : "WAREHOUSE_CLAIM_SHIPPED",
      entityType: "warranty_claim",
      entityId: d.claimId,
      afterData: { workStatus: nextWorkStatus },
    });

    return NextResponse.json({ message: d.note || defaultNote });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "ไม่พบรายการที่ระบุ" }, { status: 404 });
    }
    console.error("Inventory PATCH error:", err);
    return NextResponse.json({ error: "อัปเดตคลังสินค้าไม่สำเร็จ" }, { status: 500 });
  }
}

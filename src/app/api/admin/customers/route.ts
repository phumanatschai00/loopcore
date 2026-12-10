import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("customers.manage");
  if (auth.error) return auth.error;

  const customers = await query(`
    SELECT c.*, c.trade_in_credit::float8, c.total_spent::float8,
           u.email, u.full_name, u.phone, u.is_active, u.last_login_at, u.created_at AS joined_at,
           (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders_count,
           (SELECT COUNT(*)::int FROM repairs r WHERE r.customer_id = c.id) AS repairs_count,
           (SELECT COUNT(*)::int FROM trade_ins t WHERE t.customer_id = c.id) AS trade_ins_count
    FROM customers c
    JOIN users u ON u.id = c.user_id
    ORDER BY c.total_spent DESC, c.created_at DESC
  `);

  return NextResponse.json({ customers });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("customers.manage");
  if (auth.error) return auth.error;

  const { customerId, tier, points, tradeInCredit, notes } = (await req.json()) as {
    customerId?: string;
    tier?: string;
    points?: number;
    tradeInCredit?: number;
    notes?: string;
  };

  if (!customerId) {
    return NextResponse.json({ error: "Missing customerId" }, { status: 400 });
  }

  await query(
    `UPDATE customers
     SET tier = COALESCE($1, tier),
         points = COALESCE($2, points),
         trade_in_credit = COALESCE($3, trade_in_credit),
         notes = COALESCE($4, notes),
         updated_at = NOW()
     WHERE id = $5`,
    [tier ?? null, points ?? null, tradeInCredit ?? null, notes ?? null, customerId]
  );

  await recordAuditLog({
    actor: auth.user,
    action: "CUSTOMER_UPDATED",
    entityType: "customer",
    entityId: customerId,
    afterData: { tier, points, tradeInCredit, notes },
  });

  return NextResponse.json({ message: "อัปเดตข้อมูลสมาชิกเรียบร้อย" });
}

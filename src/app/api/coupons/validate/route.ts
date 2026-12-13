import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import {
  evaluateCouponEligibility,
  type CouponCartItem,
  type CouponRecord,
} from "@/lib/coupon-rules";

export async function GET() {
  try {
    const coupons = await query(
      `SELECT code, description, discount_type,
              discount_value::float8 AS discount_value,
              min_order_amount::float8 AS min_order_amount,
              max_discount_amount::float8 AS max_discount_amount,
              ends_at, rules
       FROM coupons
       WHERE is_active = TRUE AND ends_at > NOW() AND used_count < usage_limit
       ORDER BY min_order_amount ASC`
    );
    return NextResponse.json({ coupons });
  } catch (err) {
    console.error("Coupons GET error:", err);
    return NextResponse.json({ coupons: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      code?: string;
      subtotal?: number;
      paymentMethod?: string | null;
      items?: Array<{ productId: string; quantity: number }>;
    };
    const cleanCode = (body.code || "").trim().toUpperCase();
    const fallbackSubtotal = Number(body.subtotal || 0);

    if (!cleanCode) {
      return NextResponse.json(
        { error: "กรุณากรอกรหัสคูปอง" },
        { status: 400 }
      );
    }

    const [coupon, policyRow] = await Promise.all([
      queryOne<CouponRecord>("SELECT * FROM coupons WHERE code = $1", [cleanCode]),
      queryOne<{ value: { allow_coupon_with_installment_0?: boolean } }>(
        "SELECT value FROM settings WHERE key = 'checkout_policy'"
      ),
    ]);
    const allowCouponWithInstallment0 = Boolean(
      policyRow?.value?.allow_coupon_with_installment_0 ??
        (process.env.ALLOW_COUPON_WITH_INSTALLMENT_0 === "true")
    );

    const user = await getSessionUser();
    let customerOrderCount = 0;
    if (user?.customerId) {
      const cntRow = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt
         FROM orders
         WHERE customer_id = $1 AND order_status NOT IN ('cancelled', 'refunded')`,
        [user.customerId]
      );
      customerOrderCount = cntRow?.cnt ?? 0;
    }

    const resolvedItems: CouponCartItem[] = [];
    if (Array.isArray(body.items) && body.items.length > 0) {
      const ids = body.items.map((i) => i.productId).filter(Boolean);
      if (ids.length > 0) {
        const rows = await query<{
          id: string;
          condition_type: string;
          category_slug: string;
          sale_price: number;
        }>(
          `SELECT p.id, p.condition_type, c.slug AS category_slug, p.sale_price::float8 AS sale_price
           FROM products p
           JOIN categories c ON c.id = p.category_id
           WHERE p.id = ANY($1::uuid[])`,
          [ids]
        );
        const byId = new Map(rows.map((r) => [r.id, r]));
        for (const reqItem of body.items) {
          const prod = byId.get(reqItem.productId);
          if (prod) {
            resolvedItems.push({
              productId: prod.id,
              conditionType: prod.condition_type,
              categorySlug: prod.category_slug,
              lineTotal: prod.sale_price * Math.max(1, Number(reqItem.quantity || 1)),
            });
          }
        }
      }
    }

    const evaluation = evaluateCouponEligibility({
      coupon,
      items: resolvedItems,
      fallbackSubtotal,
      customerOrderCount,
      isGuest: !user?.customerId,
      paymentMethod: body.paymentMethod ?? null,
      allowCouponWithInstallment0,
    });

    if (!evaluation.valid) {
      return NextResponse.json({ error: evaluation.error }, { status: 400 });
    }

    return NextResponse.json(evaluation);
  } catch (err) {
    console.error("Validate coupon error:", err);
    return NextResponse.json(
      { error: "ตรวจสอบคูปองไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

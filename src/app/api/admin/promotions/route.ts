import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("promotions.manage");
  if (auth.error) return auth.error;

  const [promotions, coupons, categories] = await Promise.all([
    query(`
      SELECT p.*, p.discount_percent::float8, p.discount_amount::float8, p.trade_in_bonus_percent::float8,
             c.name_th AS target_category_name
      FROM promotions p
      LEFT JOIN categories c ON c.id = p.target_category_id
      ORDER BY p.created_at DESC
    `),
    query(
      "SELECT *, discount_value::float8, min_order_amount::float8, max_discount_amount::float8 FROM coupons ORDER BY created_at DESC"
    ),
    query("SELECT id, name_th FROM categories ORDER BY sort_order ASC"),
  ]);

  return NextResponse.json({ promotions, coupons, categories });
}

export async function POST(req: NextRequest) {
  const auth = await requireStaffPermission("promotions.manage");
  if (auth.error) return auth.error;

  const body = await req.json();

  if (body.kind === "coupon") {
    await query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, starts_at, ends_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        String(body.code).trim().toUpperCase(),
        body.description || "",
        body.discountType || "percentage",
        Number(body.discountValue || 10),
        Number(body.minOrderAmount || 0),
        body.maxDiscountAmount ? Number(body.maxDiscountAmount) : null,
        Number(body.usageLimit || 100),
        body.startsAt ? new Date(body.startsAt) : new Date(),
        body.endsAt ? new Date(body.endsAt) : new Date(Date.now() + 86400000 * 60),
      ]
    );
    await recordAuditLog({
      actor: auth.user,
      action: "COUPON_CREATED",
      entityType: "coupon",
      afterData: { code: body.code },
    });
    return NextResponse.json({ message: "สร้างคูปองส่วนลดสำเร็จ" });
  }

  await query(
    `INSERT INTO promotions (name, name_th, description, promo_type, discount_percent, trade_in_bonus_percent, target_category_id, banner_image_url, starts_at, ends_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      body.name || body.nameTh,
      body.nameTh || body.name,
      body.description || "",
      body.promoType || "trade_in_bonus",
      Number(body.discountPercent || 0),
      Number(body.tradeInBonusPercent || 0),
      body.targetCategoryId ? Number(body.targetCategoryId) : null,
      body.bannerImageUrl || "/images/hero-pc.jpg",
      body.startsAt ? new Date(body.startsAt) : new Date(),
      body.endsAt ? new Date(body.endsAt) : new Date(Date.now() + 86400000 * 60),
    ]
  );

  await recordAuditLog({
    actor: auth.user,
    action: "PROMOTION_CREATED",
    entityType: "promotion",
    afterData: { name: body.nameTh || body.name },
  });

  return NextResponse.json({ message: "สร้างโปรโมชั่นใหม่สำเร็จ" });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("promotions.manage");
  if (auth.error) return auth.error;

  const { kind, id, isActive } = (await req.json()) as {
    kind: "coupon" | "promotion";
    id: string;
    isActive: boolean;
  };
  if (kind === "coupon") {
    await query("UPDATE coupons SET is_active = $1 WHERE id = $2", [isActive, id]);
  } else {
    await query("UPDATE promotions SET is_active = $1 WHERE id = $2", [isActive, id]);
  }
  return NextResponse.json({ ok: true });
}

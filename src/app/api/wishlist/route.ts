import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) return NextResponse.json({ items: [] });

  const items = await query(
    `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
            p.sale_price::float8 AS sale_price, p.condition_type, p.condition_grade,
            p.is_loop_certified, p.warranty_days,
            COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
            COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.svg') AS image_url
     FROM wishlists w
     JOIN products p ON p.id = w.product_id
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE w.customer_id = $1
     ORDER BY w.created_at DESC`,
    [auth.user.customerId]
  );

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json(
      { error: "ฟีเจอร์นี้สำหรับบัญชีลูกค้าสมาชิก" },
      { status: 400 }
    );
  }

  const { productId } = (await req.json()) as { productId?: string };
  if (!productId) {
    return NextResponse.json({ error: "ไม่พบรหัสสินค้า" }, { status: 400 });
  }

  const existing = await queryOne(
    "SELECT product_id FROM wishlists WHERE customer_id = $1 AND product_id = $2",
    [auth.user.customerId, productId]
  );

  if (existing) {
    await query(
      "DELETE FROM wishlists WHERE customer_id = $1 AND product_id = $2",
      [auth.user.customerId, productId]
    );
    return NextResponse.json({ wishlisted: false });
  } else {
    await query(
      "INSERT INTO wishlists (customer_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [auth.user.customerId, productId]
    );
    return NextResponse.json({ wishlisted: true });
  }
}

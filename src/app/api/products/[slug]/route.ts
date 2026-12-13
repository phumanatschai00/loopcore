import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { serializeV3Product, type RawProductRow } from "@/lib/product-schema";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const productRow = await queryOne<RawProductRow & { category_id: number }>(
      `SELECT p.*, p.sale_price::float8 AS sale_price, p.compare_at_price::float8 AS compare_at_price,
              c.slug AS category_slug, c.name AS category_name, c.name_th AS category_name_th,
              COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
              inv.warehouse_location,
              (SELECT ins.serial_number FROM inventory_serials ins WHERE ins.product_id = p.id AND ins.status = 'in_stock' ORDER BY ins.created_at ASC LIMIT 1) AS raw_serial
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE (p.slug = $1 OR p.id::text = $1) AND p.is_active = TRUE`,
      [slug]
    );

    if (!productRow) {
      return NextResponse.json({ error: "ไม่พบสินค้าที่ต้องการ" }, { status: 404 });
    }

    const [images, specs, reviews, related] = await Promise.all([
      query<{ url: string }>(
        "SELECT * FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order ASC",
        [productRow.id]
      ),
      query(
        "SELECT * FROM product_specs WHERE product_id = $1 ORDER BY sort_order ASC",
        [productRow.id]
      ),
      query(
        "SELECT * FROM reviews WHERE product_id = $1 AND is_approved = TRUE ORDER BY created_at DESC",
        [productRow.id]
      ),
      query(
        `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
                p.condition_type, p.condition_grade, p.is_loop_certified,
                p.warranty_type, p.warranty_days, p.sale_price::float8 AS sale_price,
                COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
                COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.jpg') AS image_url
         FROM products p
         LEFT JOIN inventory inv ON inv.product_id = p.id
         WHERE p.category_id = $1 AND p.id <> $2 AND p.is_active = TRUE
         ORDER BY p.popularity_score DESC LIMIT 4`,
        [productRow.category_id, productRow.id]
      ),
    ]);

    const product = serializeV3Product({
      ...productRow,
      image_url: images[0]?.url || "/images/hardware/cpu.jpg",
      photos: images.map((im) => im.url),
    });

    return NextResponse.json({ product, images, specs, reviews, related });
  } catch (err) {
    console.error("Product detail error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายละเอียดสินค้าได้" },
      { status: 500 }
    );
  }
}

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().min(2).max(150),
  comment: z.string().min(4).max(1000),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนรีวิวสินค้า" },
        { status: 401 }
      );
    }

    const { slug } = await context.params;
    const product = await queryOne<{ id: string }>(
      "SELECT id FROM products WHERE slug = $1 OR id::text = $1",
      [slug]
    );
    if (!product) {
      return NextResponse.json({ error: "ไม่พบสินค้า" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลรีวิวไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const inserted = await queryOne(
      `INSERT INTO reviews (product_id, customer_id, reviewer_name, rating, title, comment, is_verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING *`,
      [
        product.id,
        user.customerId,
        user.fullName,
        parsed.data.rating,
        parsed.data.title,
        parsed.data.comment,
      ]
    );

    return NextResponse.json({ review: inserted });
  } catch (err) {
    console.error("Create review error:", err);
    return NextResponse.json(
      { error: "บันทึกรีวิวไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

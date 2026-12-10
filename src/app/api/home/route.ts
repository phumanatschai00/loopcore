import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { serializeV3Product, type RawProductRow } from "@/lib/product-schema";

const PRODUCT_BASE_SELECT = `
  SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand, p.model,
         p.short_description, p.condition_type, p.condition_grade,
         p.sale_price::float8 AS sale_price,
         p.compare_at_price::float8 AS compare_at_price,
         p.warranty_type, p.warranty_days, p.is_loop_certified,
         p.qc_passed, p.requires_consent, p.inspection_score,
         p.inspection_summary, p.test_results, p.shipping_meta,
         p.is_featured, p.is_new_arrival, p.is_best_seller, p.popularity_score,
         p.pc_builder_role, p.compatibility_meta,
         c.slug AS category_slug, c.name AS category_name, c.name_th AS category_name_th,
         COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
         (SELECT ins.serial_number FROM inventory_serials ins WHERE ins.product_id = p.id AND ins.status = 'in_stock' ORDER BY ins.created_at ASC LIMIT 1) AS raw_serial,
         COALESCE(
           (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1),
           '/images/hardware/cpu.svg'
         ) AS image_url,
         COALESCE(
           (SELECT json_agg(pi.url ORDER BY pi.is_primary DESC, pi.sort_order ASC)
            FROM product_images pi WHERE pi.product_id = p.id),
           '[]'::json
         ) AS photos
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN inventory inv ON inv.product_id = p.id
  WHERE p.is_active = TRUE
`;

export async function GET() {
  try {
    const [
      banners,
      categories,
      featuredRows,
      newArrivalRows,
      bestSellerRows,
      certifiedRows,
      gamingPcRows,
      promotions,
      coupons,
      reviews,
      articles,
      faqs,
      settingsRows,
    ] = await Promise.all([
      query("SELECT * FROM cms_banners WHERE is_active = TRUE ORDER BY sort_order ASC"),
      query("SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC"),
      query<RawProductRow>(`${PRODUCT_BASE_SELECT} AND p.is_featured = TRUE ORDER BY p.popularity_score DESC LIMIT 8`),
      query<RawProductRow>(`${PRODUCT_BASE_SELECT} AND p.is_new_arrival = TRUE ORDER BY p.created_at DESC LIMIT 8`),
      query<RawProductRow>(`${PRODUCT_BASE_SELECT} AND p.is_best_seller = TRUE ORDER BY p.popularity_score DESC LIMIT 8`),
      query<RawProductRow>(`${PRODUCT_BASE_SELECT} AND p.is_loop_certified = TRUE ORDER BY p.created_at DESC LIMIT 8`),
      query<RawProductRow>(`${PRODUCT_BASE_SELECT} AND c.slug = 'gaming-pc' ORDER BY p.popularity_score DESC LIMIT 4`),
      query("SELECT * FROM promotions WHERE is_active = TRUE AND ends_at > NOW() ORDER BY created_at DESC"),
      query("SELECT code, description, discount_type, discount_value::float8, min_order_amount::float8 FROM coupons WHERE is_active = TRUE AND ends_at > NOW() ORDER BY created_at DESC"),
      query(`
        SELECT r.*, p.name_th AS product_name_th, p.slug AS product_slug
        FROM reviews r
        LEFT JOIN products p ON p.id = r.product_id
        WHERE r.is_approved = TRUE
        ORDER BY r.is_featured DESC, r.created_at DESC LIMIT 6
      `),
      query("SELECT * FROM cms_articles WHERE is_published = TRUE ORDER BY published_at DESC LIMIT 4"),
      query("SELECT * FROM cms_faqs WHERE is_active = TRUE ORDER BY sort_order ASC"),
      query("SELECT key, value FROM settings"),
    ]);

    const settings: Record<string, unknown> = {};
    for (const row of settingsRows) {
      settings[row.key] = row.value;
    }

    return NextResponse.json({
      banners,
      categories,
      featured: featuredRows.map(serializeV3Product),
      newArrivals: newArrivalRows.map(serializeV3Product),
      bestSellers: bestSellerRows.map(serializeV3Product),
      certified: certifiedRows.map(serializeV3Product),
      gamingPcs: gamingPcRows.map(serializeV3Product),
      promotions,
      coupons,
      reviews,
      articles,
      faqs,
      settings,
    });
  } catch (err) {
    console.error("Home API error:", err);
    return NextResponse.json({ error: "ไม่สามารถโหลดข้อมูลหน้าแรกได้" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { serializeV3Product, type RawProductRow } from "@/lib/product-schema";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const category = sp.get("category") || "";
    const condition = sp.get("condition") || "";
    const grade = sp.get("grade") || "";
    const socket = sp.get("socket")?.trim() || "";
    const ramType = sp.get("ramType")?.trim() || "";
    const brand = sp.get("brand")?.trim() || "";
    const search = sp.get("search")?.trim() || "";
    const pcRole = sp.get("pcRole") || "";
    const sort = sp.get("sort") || "popular";
    const inStockOnly = sp.get("inStock") === "true";
    const minPrice = Number(sp.get("minPrice") || 0);
    const maxPrice = Number(sp.get("maxPrice") || 0);
    const idsParam = sp.get("ids") || "";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(60, Math.max(1, Number(sp.get("limit") || 24)));
    const offset = (page - 1) * limit;

    const whereClauses: string[] = ["p.is_active = TRUE"];
    const params: unknown[] = [];
    let idx = 1;

    if (idsParam) {
      const idList = idsParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (idList.length > 0) {
        whereClauses.push(`p.id = ANY($${idx}::uuid[])`);
        params.push(idList);
        idx++;
      }
    }

    if (category && category !== "all") {
      whereClauses.push(`c.slug = $${idx}`);
      params.push(category);
      idx++;
    }

    if (condition === "new" || condition === "used_certified" || condition === "clearance" || condition === "certified") {
      const normalizedCondition = condition === "certified" ? "used_certified" : condition;
      whereClauses.push(`p.condition_type = $${idx}`);
      params.push(normalizedCondition);
      idx++;
    }

    if (grade === "A" || grade === "B" || grade === "C" || grade === "Clearance") {
      whereClauses.push(`p.condition_grade = $${idx}`);
      params.push(grade);
      idx++;
    }

    if (socket && socket !== "all") {
      whereClauses.push(`p.compatibility_meta->>'socket' ILIKE $${idx}`);
      params.push(socket);
      idx++;
    }

    if (ramType && ramType !== "all") {
      whereClauses.push(
        `(p.compatibility_meta->>'ram_type' ILIKE $${idx} OR p.compatibility_meta->>'memory_type' ILIKE $${idx} OR COALESCE(p.compatibility_meta->'supported_memory', '[]'::jsonb) ? $${idx + 1})`
      );
      params.push(ramType, ramType.toUpperCase());
      idx += 2;
    }

    if (brand && brand !== "all") {
      whereClauses.push(`p.brand ILIKE $${idx}`);
      params.push(brand);
      idx++;
    }

    if (pcRole) {
      whereClauses.push(`p.pc_builder_role = $${idx}`);
      params.push(pcRole);
      idx++;
    }

    if (inStockOnly) {
      whereClauses.push("COALESCE(inv.quantity_on_hand, 0) > 0");
    }

    if (minPrice > 0) {
      whereClauses.push(`p.sale_price >= $${idx}`);
      params.push(minPrice);
      idx++;
    }

    if (maxPrice > 0) {
      whereClauses.push(`p.sale_price <= $${idx}`);
      params.push(maxPrice);
      idx++;
    }

    if (search) {
      whereClauses.push(
        `(p.name ILIKE $${idx} OR p.name_th ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.sku ILIKE $${idx} OR p.short_description ILIKE $${idx})`
      );
      params.push(`%${search}%`);
      idx++;
    }

    const whereSql = whereClauses.join(" AND ");

    let orderSql = "p.popularity_score DESC, p.created_at DESC";
    if (sort === "price_asc") orderSql = "p.sale_price ASC";
    else if (sort === "price_desc") orderSql = "p.sale_price DESC";
    else if (sort === "newest") orderSql = "p.created_at DESC";

    const countRow = await queryOne<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE ${whereSql}`,
      params
    );

    const rows = await query<RawProductRow>(
      `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand, p.model,
              p.short_description, p.condition_type, p.condition_grade,
              p.sale_price::float8 AS sale_price,
              p.compare_at_price::float8 AS compare_at_price,
              p.warranty_type, p.warranty_days, p.is_loop_certified,
              p.qc_passed, p.requires_consent, p.inspection_score,
              p.inspection_summary, p.test_results,
              p.pc_builder_role, p.compatibility_meta, p.shipping_meta,
              p.is_featured, p.is_new_arrival, p.is_best_seller, p.popularity_score,
              c.id AS category_id, c.slug AS category_slug, c.name AS category_name, c.name_th AS category_name_th,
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
              ) AS photos,
              COALESCE(
                (SELECT json_agg(json_build_object('spec_label', ps.spec_label, 'spec_value', ps.spec_value) ORDER BY ps.sort_order)
                 FROM product_specs ps WHERE ps.product_id = p.id),
                '[]'::json
              ) AS specs
       FROM products p
       JOIN categories c ON c.id = p.category_id
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE ${whereSql}
       ORDER BY ${orderSql}
       LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    );

    const products = rows.map((row) => serializeV3Product(row));

    const [categories, brandRows, socketRows] = await Promise.all([
      query("SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC"),
      query<{ brand: string }>(
        "SELECT DISTINCT brand FROM products WHERE is_active = TRUE AND brand <> '' ORDER BY brand ASC"
      ),
      query<{ socket: string }>(
        "SELECT DISTINCT compatibility_meta->>'socket' AS socket FROM products WHERE is_active = TRUE AND compatibility_meta ? 'socket' ORDER BY 1 ASC"
      ),
    ]);

    return NextResponse.json({
      products,
      categories,
      facets: {
        brands: brandRows.map((r) => r.brand),
        sockets: socketRows.map((r) => r.socket).filter(Boolean),
        ramTypes: ["DDR5", "DDR4"],
      },
      pagination: {
        total: countRow?.total ?? 0,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil((countRow?.total ?? 0) / limit)),
      },
    });
  } catch (err) {
    console.error("Products GET error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรายการสินค้าได้" },
      { status: 500 }
    );
  }
}

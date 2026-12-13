import { query, queryOne } from "@/lib/db";
import { serializeV3Product, type RawProductRow } from "@/lib/product-schema";
import type { ProductCardData } from "@/components/product/ProductCard";
import type { FilterCategoryOption, FilterFacets } from "@/components/shared/FilterPanel";
import type { TradeInCatalogItem } from "@/lib/trade-in-pricing";

function toPlainJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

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
           '/images/hardware/cpu.jpg'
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

export interface HomePageData {
  banners: Record<string, unknown>[];
  categories: Record<string, unknown>[];
  featured: ProductCardData[];
  newArrivals: ProductCardData[];
  bestSellers: ProductCardData[];
  certified: ProductCardData[];
  gamingPcs: ProductCardData[];
  promotions: Record<string, unknown>[];
  coupons: Record<string, unknown>[];
  reviews: Array<{
    id: string;
    reviewer_name: string;
    rating: number;
    title: string;
    comment: string;
    product_name_th: string;
    product_slug: string;
  }>;
  articles: Record<string, unknown>[];
  faqs: Record<string, unknown>[];
  settings: {
    homepage_copy?: {
      hero_title_th?: string;
      hero_subtitle_th?: string;
    };
    [key: string]: unknown;
  };
}

export async function getHomePageData(): Promise<HomePageData> {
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
    query<Record<string, unknown>>(
      "SELECT * FROM cms_banners WHERE is_active = TRUE ORDER BY sort_order ASC"
    ),
    query<Record<string, unknown>>(
      "SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC"
    ),
    query<RawProductRow>(
      `${PRODUCT_BASE_SELECT} AND p.is_featured = TRUE ORDER BY p.popularity_score DESC LIMIT 8`
    ),
    query<RawProductRow>(
      `${PRODUCT_BASE_SELECT} AND p.is_new_arrival = TRUE ORDER BY p.created_at DESC LIMIT 8`
    ),
    query<RawProductRow>(
      `${PRODUCT_BASE_SELECT} AND p.is_best_seller = TRUE ORDER BY p.popularity_score DESC LIMIT 8`
    ),
    query<RawProductRow>(
      `${PRODUCT_BASE_SELECT} AND p.is_loop_certified = TRUE ORDER BY p.created_at DESC LIMIT 8`
    ),
    query<RawProductRow>(
      `${PRODUCT_BASE_SELECT} AND c.slug = 'gaming-pc' ORDER BY p.popularity_score DESC LIMIT 4`
    ),
    query<Record<string, unknown>>(
      "SELECT * FROM promotions WHERE is_active = TRUE AND ends_at > NOW() ORDER BY created_at DESC"
    ),
    query<Record<string, unknown>>(
      "SELECT code, description, discount_type, discount_value::float8, min_order_amount::float8 FROM coupons WHERE is_active = TRUE AND ends_at > NOW() ORDER BY created_at DESC"
    ),
    query<{
      id: string;
      reviewer_name: string;
      rating: number;
      title: string;
      comment: string;
      product_name_th: string;
      product_slug: string;
    }>(`
      SELECT r.*, p.name_th AS product_name_th, p.slug AS product_slug
      FROM reviews r
      LEFT JOIN products p ON p.id = r.product_id
      WHERE r.is_approved = TRUE
      ORDER BY r.is_featured DESC, r.created_at DESC LIMIT 6
    `),
    query<Record<string, unknown>>(
      "SELECT * FROM cms_articles WHERE is_published = TRUE ORDER BY published_at DESC LIMIT 4"
    ),
    query<Record<string, unknown>>(
      "SELECT * FROM cms_faqs WHERE is_active = TRUE ORDER BY sort_order ASC"
    ),
    query<{ key: string; value: unknown }>("SELECT key, value FROM settings"),
  ]);

  const settings: HomePageData["settings"] = {};
  for (const row of settingsRows) {
    settings[row.key] = row.value;
  }

  return toPlainJson<HomePageData>({
    banners,
    categories,
    featured: featuredRows.map((row) => serializeV3Product(row) as unknown as ProductCardData),
    newArrivals: newArrivalRows.map((row) => serializeV3Product(row) as unknown as ProductCardData),
    bestSellers: bestSellerRows.map((row) => serializeV3Product(row) as unknown as ProductCardData),
    certified: certifiedRows.map((row) => serializeV3Product(row) as unknown as ProductCardData),
    gamingPcs: gamingPcRows.map((row) => serializeV3Product(row) as unknown as ProductCardData),
    promotions,
    coupons,
    reviews,
    articles,
    faqs,
    settings,
  });
}

export interface ProductsCatalogParams {
  category?: string;
  condition?: string;
  grade?: string;
  socket?: string;
  ramType?: string;
  brand?: string;
  search?: string;
  pcRole?: string;
  sort?: string;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
  ids?: string;
  page?: number;
  limit?: number;
}

export interface ProductsCatalogData {
  products: ProductCardData[];
  categories: FilterCategoryOption[];
  facets: FilterFacets;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export async function getProductsCatalog(
  input: ProductsCatalogParams = {}
): Promise<ProductsCatalogData> {
  const category = input.category || "";
  const condition = input.condition || "";
  const grade = input.grade || "";
  const socket = input.socket?.trim() || "";
  const ramType = input.ramType?.trim() || "";
  const brand = input.brand?.trim() || "";
  const search = input.search?.trim() || "";
  const pcRole = input.pcRole || "";
  const sort = input.sort || "popular";
  const inStockOnly = Boolean(input.inStock);
  const minPrice = Number(input.minPrice || 0);
  const maxPrice = Number(input.maxPrice || 0);
  const idsParam = input.ids || "";
  const page = Math.max(1, Number(input.page || 1));
  const limit = Math.min(60, Math.max(1, Number(input.limit || 24)));
  const offset = (page - 1) * limit;

  const whereClauses: string[] = ["p.is_active = TRUE"];
  const params: unknown[] = [];
  let idx = 1;

  if (idsParam) {
    const idList = idsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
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

  if (
    condition === "new" ||
    condition === "used_certified" ||
    condition === "clearance" ||
    condition === "certified"
  ) {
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
              '/images/hardware/cpu.jpg'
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

  const products = rows.map(
    (row) => serializeV3Product(row) as unknown as ProductCardData
  );

  const [categories, brandRows, socketRows] = await Promise.all([
    query<FilterCategoryOption>(
      "SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC"
    ),
    query<{ brand: string }>(
      "SELECT DISTINCT brand FROM products WHERE is_active = TRUE AND brand <> '' ORDER BY brand ASC"
    ),
    query<{ socket: string }>(
      "SELECT DISTINCT compatibility_meta->>'socket' AS socket FROM products WHERE is_active = TRUE AND compatibility_meta ? 'socket' ORDER BY 1 ASC"
    ),
  ]);

  return toPlainJson<ProductsCatalogData>({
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
}

export async function getPcBuilderInitialData(opts?: {
  shareCode?: string;
  buildId?: string;
}): Promise<{
  parts: Record<string, unknown>[];
  sharedBuild: Record<string, unknown> | null;
}> {
  const shareCode = opts?.shareCode?.trim() || "";
  const buildId = opts?.buildId?.trim() || "";

  const parts = await query<Record<string, unknown>>(
    `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
            p.sale_price::float8 AS sale_price,
            p.condition_type, p.condition_grade, p.is_loop_certified,
            p.warranty_type, p.warranty_days, p.requires_consent,
            p.pc_builder_role, p.compatibility_meta, p.test_results,
            COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
            COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1), '/images/hardware/cpu.jpg') AS image_url
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.is_active = TRUE AND p.pc_builder_role IS NOT NULL
     ORDER BY p.condition_type ASC, p.sale_price ASC`
  );

  let sharedBuild: Record<string, unknown> | null = null;
  if (shareCode) {
    sharedBuild = await queryOne<Record<string, unknown>>(
      `SELECT id, share_code, build_name, budget::float8 AS budget,
              selected_parts, total_price::float8 AS total_price,
              estimated_wattage, compatibility_warnings, addons,
              customer_notes, created_at
       FROM pc_builds
       WHERE share_code = $1`,
      [shareCode]
    );
  } else if (buildId && /^[0-9a-f-]{36}$/i.test(buildId)) {
    sharedBuild = await queryOne<Record<string, unknown>>(
      `SELECT id, share_code, build_name, budget::float8 AS budget,
              selected_parts, total_price::float8 AS total_price,
              estimated_wattage, compatibility_warnings, addons,
              customer_notes, created_at
       FROM pc_builds
       WHERE id = $1`,
      [buildId]
    );
  }

  return toPlainJson({ parts, sharedBuild });
}

export async function getTradeInPublicData(): Promise<{
  bonusPercent: number;
  bonusPromoName: string | null;
  campaign: Record<string, unknown>;
  catalog: TradeInCatalogItem[];
}> {
  const [campaignRow, promoBonus, catalog] = await Promise.all([
    queryOne<{
      value: { default_bonus_percent?: number; min_bonus?: number; max_bonus?: number };
    }>("SELECT value FROM settings WHERE key = 'trade_in_campaign'"),
    queryOne<{ trade_in_bonus_percent: string; name_th: string }>(
      "SELECT trade_in_bonus_percent, name_th FROM promotions WHERE promo_type = 'trade_in_bonus' AND is_active = TRUE AND ends_at > NOW() ORDER BY trade_in_bonus_percent DESC LIMIT 1"
    ),
    query<TradeInCatalogItem>(
      `SELECT id, category, brand, model,
              base_buyback_price::float8 AS base_buyback_price,
              credit_bonus_percent::float8 AS credit_bonus_percent
       FROM trade_in_base_prices
       WHERE is_active = TRUE
       ORDER BY category ASC, base_buyback_price DESC`
    ),
  ]);

  const bonusPercent = Number(
    promoBonus?.trade_in_bonus_percent ??
      campaignRow?.value?.default_bonus_percent ??
      10
  );

  return toPlainJson({
    bonusPercent,
    bonusPromoName: promoBonus?.name_th ?? null,
    campaign: (campaignRow?.value ?? {}) as Record<string, unknown>,
    catalog,
  });
}

import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const rootDir = process.cwd();
const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://loopcore:loopcore_dev_pass@localhost:5432/loopcore",
});

function maskSerial(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return trimmed;
  return `${"*".repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

function parseNumberOrNull(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const cleaned = Number(v.replace(/[^\d.-]/g, ""));
    return Number.isFinite(cleaned) ? cleaned : null;
  }
  return null;
}

function parsePositiveIntOrZero(v) {
  const n = parseNumberOrNull(v);
  if (n == null || n < 0) return 0;
  return Math.round(n);
}

const VALID_PREBUILT_PART_KEYS = new Set([
  "cpu",
  "mainboard",
  "gpu",
  "ram",
  "storage",
  "psu",
  "case",
  "cooling",
]);

function parsePrebuiltComponents(compatMeta) {
  if (!compatMeta || typeof compatMeta !== "object") return [];
  const rawList = compatMeta.prebuilt_components;
  if (!Array.isArray(rawList)) return [];

  const result = [];
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const key = typeof item.key === "string" ? item.key : null;
    if (!key || !VALID_PREBUILT_PART_KEYS.has(key)) continue;

    const categoryTh =
      typeof item.categoryTh === "string" ? item.categoryTh.trim() : "";
    const model = typeof item.model === "string" ? item.model.trim() : "";
    if (!categoryTh || !model) continue;

    const conditionType =
      item.conditionType === "used_certified" ||
      item.conditionType === "clearance" ||
      item.conditionType === "new"
        ? item.conditionType
        : item.conditionType === "certified"
          ? "used_certified"
          : "new";

    const conditionGrade =
      item.conditionGrade === "A" ||
      item.conditionGrade === "B" ||
      item.conditionGrade === "C" ||
      item.conditionGrade === "Clearance"
        ? item.conditionGrade
        : item.conditionGrade === null
          ? null
          : undefined;

    const warrantyType =
      item.warrantyType === "official" ||
      item.warrantyType === "shop" ||
      item.warrantyType === "none"
        ? item.warrantyType
        : conditionType === "new"
          ? "official"
          : conditionType === "clearance"
            ? "none"
            : "shop";

    result.push({
      key,
      categoryTh,
      model,
      conditionType,
      ...(conditionGrade !== undefined ? { conditionGrade } : {}),
      warrantyType,
      warrantyDays: parsePositiveIntOrZero(item.warrantyDays),
    });
  }
  return result;
}

function parseProductBenchmarks(testResults, qc) {
  const root =
    testResults && typeof testResults === "object" ? testResults : {};
  const rawBench =
    root.benchmarks && typeof root.benchmarks === "object"
      ? root.benchmarks
      : null;

  const games = [];
  if (rawBench && Array.isArray(rawBench.games)) {
    for (const item of rawBench.games) {
      if (!item || typeof item !== "object") continue;
      const game = typeof item.game === "string" ? item.game.trim() : "";
      const fps1080p = parseNumberOrNull(item.fps1080p);
      const fps1440p = parseNumberOrNull(item.fps1440p);
      if (
        !game ||
        fps1080p == null ||
        fps1440p == null ||
        fps1080p < 0 ||
        fps1440p < 0
      ) {
        continue;
      }
      const preset =
        typeof item.preset === "string" && item.preset.trim()
          ? item.preset.trim()
          : undefined;
      games.push({
        game,
        fps1080p: Math.round(fps1080p),
        fps1440p: Math.round(fps1440p),
        ...(preset ? { preset } : {}),
      });
    }
  }

  const timeSpyScore = parseNumberOrNull(
    rawBench?.timeSpyScore ??
      rawBench?.time_spy ??
      qc?.time_spy ??
      root.time_spy ??
      root.timespy_graphics ??
      root.timespy_score
  );
  const peakTempC = parseNumberOrNull(
    rawBench?.peakTempC ??
      rawBench?.peak_temp_c ??
      qc?.max_temp_c ??
      root.max_temp_c ??
      root.furmark_30m_temp ??
      root.stress_temp_max
  );
  const burnInHours = parseNumberOrNull(
    rawBench?.burnInHours ??
      rawBench?.burn_in_hours ??
      qc?.burn_in_hours ??
      root.burn_in_hours
  );

  if (!rawBench && games.length === 0 && timeSpyScore == null && peakTempC == null) {
    return null;
  }

  const rawStatus =
    typeof rawBench?.burnInStatusTh === "string" &&
    rawBench.burnInStatusTh.trim()
      ? rawBench.burnInStatusTh.trim()
      : "";
  const burnInStatusTh =
    rawStatus ||
    (burnInHours != null && burnInHours > 0
      ? `ผ่าน Burn-in ${burnInHours} ชม.`
      : qc?.passed
        ? "ผ่านการทดสอบเสถียรภาพ Lab QC"
        : "รอผลทดสอบ Burn-in");

  const testBenchNoteTh =
    typeof rawBench?.testBenchNoteTh === "string" &&
    rawBench.testBenchNoteTh.trim()
      ? rawBench.testBenchNoteTh.trim()
      : undefined;

  return {
    timeSpyScore: timeSpyScore != null ? Math.round(timeSpyScore) : null,
    peakTempC: peakTempC != null ? Math.round(peakTempC) : null,
    burnInHours: burnInHours != null ? Math.round(burnInHours) : null,
    burnInStatusTh,
    ...(testBenchNoteTh ? { testBenchNoteTh } : {}),
    games,
  };
}

function serializeProduct(row) {
  const condType = row.condition_type;
  const condition =
    condType === "new"
      ? "new"
      : condType === "clearance"
        ? "clearance"
        : "certified";
  const grade =
    row.condition_grade ?? (condition === "clearance" ? "Clearance" : null);
  const warrantyType =
    row.warranty_type === "official" ||
    row.warranty_type === "shop" ||
    row.warranty_type === "none"
      ? row.warranty_type
      : condition === "new"
        ? "official"
        : condition === "clearance"
          ? "none"
          : "shop";

  const testResults =
    row.test_results && typeof row.test_results === "object"
      ? row.test_results
      : {};
  const compatMeta =
    row.compatibility_meta && typeof row.compatibility_meta === "object"
      ? row.compatibility_meta
      : {};
  const shipMeta =
    row.shipping_meta && typeof row.shipping_meta === "object"
      ? row.shipping_meta
      : {};

  const photoUrls = [];
  if (Array.isArray(row.photos)) {
    for (const p of row.photos) {
      const url = typeof p === "string" ? p : p?.url;
      if (url && !photoUrls.includes(url)) photoUrls.push(url);
    }
  }
  if (photoUrls.length === 0) {
    photoUrls.push(row.image_url || "/images/hardware/cpu.jpg");
  }

  const serialMasked = maskSerial(row.raw_serial ?? null);
  const safeRow = { ...row };
  delete safeRow.raw_serial;

  const qcBurnInHours = parseNumberOrNull(testResults.burn_in_hours);
  const qcMaxTempC = parseNumberOrNull(
    testResults.max_temp_c ??
      testResults.furmark_30m_temp ??
      testResults.stress_temp_max
  );
  const qcTimeSpy = parseNumberOrNull(
    testResults.time_spy ??
      testResults.timespy_graphics ??
      testResults.timespy_score
  );
  const qcPassed = Boolean(
    row.qc_passed ?? testResults.passed ?? condition !== "new"
  );

  return {
    ...safeRow,
    condition,
    grade,
    warranty: {
      type: warrantyType,
      days: Number(row.warranty_days ?? 0),
    },
    warranty_type: warrantyType,
    serial_masked: serialMasked,
    qc: {
      burn_in_hours: qcBurnInHours,
      max_temp_c: qcMaxTempC,
      time_spy: qcTimeSpy,
      passed: qcPassed,
      score: row.inspection_score ?? null,
      summary: row.inspection_summary ?? "",
      raw: testResults,
    },
    compatibility_specs: compatMeta,
    prebuilt_components: parsePrebuiltComponents(compatMeta),
    benchmarks: parseProductBenchmarks(testResults, {
      time_spy: qcTimeSpy,
      max_temp_c: qcMaxTempC,
      burn_in_hours: qcBurnInHours,
      passed: qcPassed,
    }),
    price: Number(row.sale_price ?? 0),
    new_price_ref:
      row.compare_at_price != null ? Number(row.compare_at_price) : null,
    shipping: {
      weight_kg: parseNumberOrNull(shipMeta.weight_kg) ?? 1.0,
      dimensions_cm:
        typeof shipMeta.dimensions_cm === "string" && shipMeta.dimensions_cm
          ? shipMeta.dimensions_cm
          : "25x20x10",
      fragile: Boolean(shipMeta.fragile ?? false),
    },
    photos: photoUrls,
    requires_consent: Boolean(
      row.requires_consent ?? condition === "clearance"
    ),
    official_url: typeof row.official_url === "string" ? row.official_url : "",
    rich_overview: Array.isArray(row.rich_overview) ? row.rich_overview : [],
  };
}

async function query(sql, params = []) {
  const res = await pool.query(sql, params);
  return res.rows;
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] ?? null;
}

function patchFile(relPath, transform) {
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) {
    console.warn(`[prepare-static-export] Skipping missing file: ${relPath}`);
    return;
  }
  const orig = fs.readFileSync(fullPath, "utf8");
  const updated = transform(orig);
  fs.writeFileSync(fullPath, updated, "utf8");
  console.log(`[prepare-static-export] Patched ${relPath}`);
}

async function main() {
  console.log("[prepare-static-export] Exporting demo data from PostgreSQL...");

  const rawProducts = await query(`
    SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand, p.model,
           p.short_description, p.description, p.condition_type, p.condition_grade,
           p.sale_price::float8 AS sale_price,
           p.compare_at_price::float8 AS compare_at_price,
           p.warranty_type, p.warranty_days, p.is_loop_certified,
           p.qc_passed, p.requires_consent, p.inspection_score,
           p.inspection_summary, p.test_results,
           p.pc_builder_role, p.compatibility_meta, p.shipping_meta,
           p.official_url, p.rich_overview,
           p.is_featured, p.is_new_arrival, p.is_best_seller, p.popularity_score,
           p.created_at,
           c.id AS category_id, c.slug AS category_slug, c.name AS category_name, c.name_th AS category_name_th,
           COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
           inv.warehouse_location,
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
    WHERE p.is_active = TRUE
    ORDER BY p.popularity_score DESC, p.created_at DESC
  `);

  const products = rawProducts.map(serializeProduct);
  const categories = await query(
    "SELECT * FROM categories WHERE is_active = TRUE ORDER BY sort_order ASC"
  );

  const brandRows = await query(
    "SELECT DISTINCT brand FROM products WHERE is_active = TRUE AND brand <> '' ORDER BY brand ASC"
  );
  const socketRows = await query(
    "SELECT DISTINCT compatibility_meta->>'socket' AS socket FROM products WHERE is_active = TRUE AND compatibility_meta ? 'socket' ORDER BY 1 ASC"
  );

  const productDetails = {};
  for (const prod of products) {
    const [images, specs, reviews] = await Promise.all([
      query(
        "SELECT * FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order ASC",
        [prod.id]
      ),
      query(
        "SELECT * FROM product_specs WHERE product_id = $1 ORDER BY sort_order ASC",
        [prod.id]
      ),
      query(
        "SELECT * FROM reviews WHERE product_id = $1 AND is_approved = TRUE ORDER BY created_at DESC",
        [prod.id]
      ),
    ]);
    const seenUrls = new Set();
    const sanitizedImages = images.filter((img) => {
      if (!img || typeof img.url !== "string") return false;
      const trimmed = img.url.trim();
      if (!trimmed || seenUrls.has(trimmed)) return false;
      if (trimmed.startsWith("/images/")) {
        const diskPath = path.join(rootDir, "public", trimmed.replace(/^\/+/, ""));
        if (!fs.existsSync(diskPath)) {
          console.warn(
            `[prepare-static-export] Skipping missing local image for ${prod.slug}: ${trimmed}`
          );
          return false;
        }
      }
      seenUrls.add(trimmed);
      img.url = trimmed;
      return true;
    });
    const related = products
      .filter((r) => r.category_id === prod.category_id && r.id !== prod.id)
      .slice(0, 4);
    productDetails[prod.slug] = {
      product: prod,
      images: sanitizedImages,
      specs,
      reviews,
      related,
    };
  }

  // Store config
  const settingsRows = await query("SELECT key, value FROM settings ORDER BY key ASC");
  const settingsMap = {};
  for (const r of settingsRows) settingsMap[r.key] = r.value;

  const storeConfig = {
    siteIdentity: {
      brand_name: "LOOPCORE",
      tagline_th: "อัปเกรดได้ ไม่ต้องทิ้ง",
      support_email: "support@loopcore.th",
      support_phone: "02-000-0000",
      line_id: "@loopcore",
      address_th: "กรุงเทพมหานคร ประเทศไทย",
      ...(settingsMap.site_identity || {}),
    },
    paymentAccounts: {
      bank_name: "กสิกรไทย (KBank)",
      account_name: "บจก. ลูปคอร์ เทคโนโลยี",
      account_number: "099-2-88123-4",
      promptpay_id: "0105566001234",
      ...(settingsMap.payment_accounts || {}),
    },
    shippingConfig: {
      standard_fee: 120,
      free_shipping_threshold: 3000,
      express_fee: 250,
      cutoff_time: "15:00",
      closed_weekdays: [0],
      holidays: ["2026-12-31"],
      ...(settingsMap.shipping_config || {}),
    },
    checkoutPolicy: {
      allow_coupon_with_installment_0: Boolean(
        settingsMap.checkout_policy?.allow_coupon_with_installment_0 ?? false
      ),
    },
  };

  // Trade-in
  const [promoBonus, tradeInCatalog, sampleTradeIns] = await Promise.all([
    queryOne(
      "SELECT trade_in_bonus_percent, name_th FROM promotions WHERE promo_type = 'trade_in_bonus' AND is_active = TRUE AND ends_at > NOW() ORDER BY trade_in_bonus_percent DESC LIMIT 1"
    ),
    query(
      `SELECT id, category, brand, model,
              base_buyback_price::float8 AS base_buyback_price,
              credit_bonus_percent::float8 AS credit_bonus_percent
       FROM trade_in_base_prices
       WHERE is_active = TRUE
       ORDER BY category ASC, base_buyback_price DESC`
    ),
    query(`
      SELECT t.id, t.request_number, t.customer_id, t.status, t.work_status,
             t.estimated_min_value::float8, t.estimated_max_value::float8,
             t.offered_cash_price::float8, t.bonus_percent::float8, t.offered_credit_price::float8,
             t.payout_type, t.dropoff_method, t.appointment_date, t.inspection_notes,
             t.kyc_full_name, t.kyc_national_id_masked, t.kyc_crypto_status, t.kyc_phone,
             t.pdpa_consent_accepted, t.return_requested, t.counter_offer_reason,
             t.created_at, t.updated_at,
             COALESCE((SELECT json_agg(ti.*) FROM trade_in_items ti WHERE ti.trade_in_id = t.id), '[]'::json) AS items
      FROM trade_ins t
      ORDER BY t.created_at DESC
    `),
  ]);

  const bonusPercent = Number(
    promoBonus?.trade_in_bonus_percent ??
      settingsMap.trade_in_campaign?.default_bonus_percent ??
      10
  );

  // Coupons
  const coupons = await query(
    `SELECT id, code, description, discount_type,
            discount_value::float8 AS discount_value,
            min_order_amount::float8 AS min_order_amount,
            max_discount_amount::float8 AS max_discount_amount,
            usage_limit, used_count, starts_at, ends_at, is_active, rules
     FROM coupons
     WHERE is_active = TRUE
     ORDER BY min_order_amount ASC`
  );

  // Demo users (exact SessionUser shape, no password_hash)
  const demoEmails = [
    "member@loopcore.th",
    "superadmin@loopcore.th",
    "admin@loopcore.th",
    "sales@loopcore.th",
    "tech@loopcore.th",
    "warehouse@loopcore.th",
  ];
  const userRows = await query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.avatar_url,
            u.line_user_id, u.line_notify_enabled, u.phone_verified,
            r.code AS role_code, r.name AS role_name, r.name_th AS role_name_th,
            c.id AS customer_id, c.member_code, c.tier, c.points, c.trade_in_credit::float8 AS trade_in_credit,
            COALESCE(
              (SELECT json_agg(p.code ORDER BY p.code)
               FROM role_permissions rp
               JOIN permissions p ON p.id = rp.permission_id
               WHERE rp.role_id = r.id),
              '[]'::json
            ) AS permissions
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE u.email = ANY($1::text[])
     ORDER BY r.id ASC`,
    [demoEmails]
  );

  const demoUsers = userRows.map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    phone: u.phone,
    avatarUrl: u.avatar_url,
    roleCode: u.role_code,
    roleName: u.role_name,
    roleNameTh: u.role_name_th,
    permissions: Array.isArray(u.permissions) ? u.permissions : [],
    customerId: u.customer_id,
    memberCode: u.member_code,
    tier: u.tier,
    points: Number(u.points || 0),
    tradeInCredit: Number(u.trade_in_credit || 0),
    lineLinked: Boolean(u.line_user_id),
    lineNotifyEnabled: Boolean(u.line_notify_enabled),
    phoneVerified: Boolean(u.phone_verified),
  }));

  const memberUser = demoUsers.find((u) => u.email === "member@loopcore.th");
  const memberCid = memberUser?.customerId || null;

  // PC Builder parts & saved builds
  const pcParts = await query(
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
  const savedBuilds = await query(
    "SELECT *, total_price::float8, budget::float8 FROM pc_builds ORDER BY updated_at DESC"
  );

  // Account overview (for member@loopcore.th)
  const [addresses, memberOrders, memberRepairs, memberClaims, memberWarranties, memberNotifs] =
    await Promise.all([
      memberCid
        ? query("SELECT * FROM addresses WHERE customer_id = $1 ORDER BY is_default DESC", [memberCid])
        : Promise.resolve([]),
      memberCid
        ? query(
            `SELECT o.*, o.subtotal::float8, o.shipping_fee::float8, o.discount_amount::float8,
                    o.trade_in_credit_used::float8, o.total_amount::float8,
                    s.carrier, s.tracking_number, s.status AS shipment_status,
                    COALESCE((SELECT json_agg(oi.*) FROM order_items oi WHERE oi.order_id = o.id), '[]'::json) AS items
             FROM orders o
             LEFT JOIN shipments s ON s.order_id = o.id
             WHERE o.customer_id = $1
             ORDER BY o.created_at DESC`,
            [memberCid]
          )
        : Promise.resolve([]),
      memberCid
        ? query(
            `SELECT r.*, r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8,
                    u_tech.full_name AS technician_name,
                    COALESCE((SELECT json_agg(h.* ORDER BY h.created_at ASC) FROM repair_status_history h WHERE h.repair_id = r.id), '[]'::json) AS history
             FROM repairs r
             LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
             WHERE r.customer_id = $1
             ORDER BY r.created_at DESC`,
            [memberCid]
          )
        : Promise.resolve([]),
      memberCid
        ? query(
            `SELECT wc.*,
                    COALESCE(
                      (SELECT json_agg(wsh.* ORDER BY wsh.created_at ASC)
                       FROM work_status_history wsh
                       WHERE wsh.entity_type = 'claim' AND wsh.entity_id = wc.id),
                      '[]'::json
                    ) AS history
             FROM warranty_claims wc
             WHERE wc.customer_id = $1
             ORDER BY wc.created_at DESC`,
            [memberCid]
          )
        : Promise.resolve([]),
      memberCid
        ? query(
            `SELECT w.*, p.name_th AS product_name_th, p.slug AS product_slug, p.warranty_type, p.condition_type
             FROM warranties w
             JOIN products p ON p.id = w.product_id
             WHERE w.customer_id = $1
             ORDER BY w.created_at DESC`,
            [memberCid]
          )
        : Promise.resolve([]),
      memberUser
        ? query("SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", [memberUser.id])
        : Promise.resolve([]),
    ]);

  // Tracking records (seeded claims, repairs, trade-ins, orders, warranties)
  const resolveStaticWarrantyRoute = ({
    warrantyType,
    warrantyDays,
    expiresAt,
    conditionType,
  }) => {
    const wType = String(warrantyType || "").toLowerCase();
    const days = Number(warrantyDays ?? 0);
    const cond = String(conditionType || "").toLowerCase();
    const expiresDate = expiresAt ? new Date(expiresAt) : null;
    const isExpired = Boolean(
      expiresDate && !Number.isNaN(expiresDate.getTime()) && expiresDate.getTime() < Date.now()
    );
    if (isExpired || wType === "none" || cond === "clearance" || days <= 0 || !wType) {
      return {
        route: "paid_repair",
        labelTh: "หมดประกัน → เสนอซ่อมแบบมีค่าใช้จ่าย",
        labelEn: "Out of Warranty → Paid Repair Quote",
        actionTh: "ช่างประเมินอาการและแจ้งค่าใช้จ่ายก่อนซ่อมทุกครั้ง",
        actionEn: "Technician inspects and provides paid repair quote before work",
        badgeClass: "badge-grade-c",
        isCovered: false,
      };
    }
    if (wType === "official") {
      return {
        route: "manufacturer_center",
        labelTh: "ประกันศูนย์ → ส่งต่อศูนย์ผู้ผลิต",
        labelEn: "Official Warranty → Forward to Manufacturer",
        actionTh: "LOOPCORE ประสานงานส่งต่อศูนย์บริการผู้ผลิตอย่างเป็นทางการ",
        actionEn: "LOOPCORE coordinates official manufacturer RMA forwarding",
        badgeClass: "badge-grade-b",
        isCovered: true,
      };
    }
    return {
      route: "shop_lab",
      labelTh: "ประกันร้าน → ร้านตรวจและดูแลเอง",
      labelEn: "Shop Warranty → LOOPCORE Lab Inspection",
      actionTh: "ทีมช่าง LOOPCORE Lab ตรวจเช็กและซ่อม/เปลี่ยนตัวให้ตามเงื่อนไขประกันร้าน",
      actionEn: "LOOPCORE Lab inspects and repairs/replaces under shop warranty",
      badgeClass: "badge-grade-a",
      isCovered: true,
    };
  };

  const mapRepairToWorkStatus = (status) => {
    const map = {
      received: "received_request",
      diagnosing: "inspecting",
      awaiting_approval: "inspecting",
      in_repair: "service_or_parts",
      waiting_parts: "service_or_parts",
      qc_testing: "repaired_or_replaced",
      ready_for_pickup: "shipping_return",
      delivered: "closed",
      completed: "closed",
      cancelled: "cancelled",
    };
    return map[String(status || "").toLowerCase()] || "received_request";
  };

  const mapTradeInToWorkStatus = (status) => {
    const map = {
      submitted: "received_request",
      shipped_to_store: "item_received",
      inspecting: "inspecting",
      offered: "inspecting",
      counter_offered: "inspecting",
      accepted: "approved",
      paid: "closed",
      rejected: "cancelled",
      return_requested: "shipping_return",
      returned: "closed",
    };
    return map[String(status || "").toLowerCase()] || "received_request";
  };

  const trackingRecords = [];

  // 1) Warranty Claims (LC-..., serial_number, order_number)
  const allClaims = await query(`
    SELECT wc.id, wc.claim_code, wc.serial_number, wc.order_number, wc.product_name,
           wc.issue_description, wc.work_status, wc.warranty_route, wc.technician_notes,
           wc.created_at, wc.updated_at,
           p.warranty_type, w.warranty_days, w.expires_at, p.condition_type,
           COALESCE(
             (SELECT json_agg(json_build_object(
               'new_work_status', wsh.new_work_status,
               'note', wsh.note,
               'created_at', wsh.created_at
             ) ORDER BY wsh.created_at ASC)
              FROM work_status_history wsh
              WHERE wsh.entity_type = 'claim' AND wsh.entity_id = wc.id),
             '[]'::json
           ) AS history
    FROM warranty_claims wc
    LEFT JOIN warranties w ON w.id = wc.warranty_id
    LEFT JOIN products p ON p.id = w.product_id
    ORDER BY wc.created_at DESC
  `);
  for (const c of allClaims) {
    const routing = resolveStaticWarrantyRoute({
      warrantyType:
        c.warranty_type ||
        (c.warranty_route === "manufacturer_center"
          ? "official"
          : c.warranty_route === "shop_lab"
            ? "shop"
            : "none"),
      warrantyDays: c.warranty_days ?? (c.warranty_route === "paid_repair" ? 0 : 90),
      expiresAt: c.expires_at,
      conditionType: c.condition_type,
    });
    trackingRecords.push({
      entityType: "claim",
      code: c.claim_code,
      title: c.product_name || "รายการแจ้งเคลมประกัน",
      subtitle: c.issue_description,
      serialNumber: c.serial_number,
      orderNumber: c.order_number,
      workStatus: c.work_status || "received_request",
      timelineMode: "full",
      warrantyRouting: routing,
      technicianNotes: c.technician_notes || "",
      history: Array.isArray(c.history) ? c.history : [],
      updatedAt: c.updated_at,
    });
  }

  // 2) Repairs (REP-..., serial_number)
  const allRepairs = await query(`
    SELECT r.id, r.repair_code, r.device_description, r.symptom_description,
           r.serial_number, r.status, r.work_status, r.quoted_total::float8,
           r.technician_notes, r.updated_at,
           u_tech.full_name AS technician_name,
           COALESCE(
             (SELECT json_agg(json_build_object(
               'new_work_status', wsh.new_work_status,
               'note', wsh.note,
               'created_at', wsh.created_at
             ) ORDER BY wsh.created_at ASC)
              FROM work_status_history wsh
              WHERE wsh.entity_type = 'repair' AND wsh.entity_id = r.id),
             '[]'::json
           ) AS history,
           COALESCE(
             (SELECT json_agg(json_build_object(
               'new_status', rsh.new_status,
               'note', rsh.note,
               'created_at', rsh.created_at
             ) ORDER BY rsh.created_at ASC)
              FROM repair_status_history rsh
              WHERE rsh.repair_id = r.id),
             '[]'::json
           ) AS legacy_history
    FROM repairs r
    LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
    ORDER BY r.created_at DESC
  `);
  for (const r of allRepairs) {
    let history = Array.isArray(r.history) ? r.history : [];
    if (history.length === 0 && Array.isArray(r.legacy_history)) {
      history = r.legacy_history.map((h) => ({
        new_work_status: mapRepairToWorkStatus(h.new_status),
        note: h.note,
        created_at: h.created_at,
      }));
    }
    trackingRecords.push({
      entityType: "repair",
      code: r.repair_code,
      title: r.device_description,
      subtitle: r.symptom_description,
      serialNumber: r.serial_number,
      workStatus: r.work_status || mapRepairToWorkStatus(r.status),
      timelineMode: "full",
      quotedTotal: r.quoted_total,
      technicianName: r.technician_name || "",
      technicianNotes: r.technician_notes || "",
      history,
      updatedAt: r.updated_at,
    });
  }

  // 3) Trade-ins (TI-..., trade_in_items.serial_number)
  const allTradeIns = await query(`
    SELECT t.id, t.request_number, t.status, t.work_status,
           t.offered_cash_price::float8, t.offered_credit_price::float8,
           t.estimated_min_value::float8, t.estimated_max_value::float8,
           t.return_requested, t.updated_at,
           ti.brand, ti.model, ti.serial_number,
           COALESCE(
             (SELECT json_agg(json_build_object(
               'new_work_status', wsh.new_work_status,
               'note', wsh.note,
               'created_at', wsh.created_at
             ) ORDER BY wsh.created_at ASC)
              FROM work_status_history wsh
              WHERE wsh.entity_type = 'trade_in' AND wsh.entity_id = t.id),
             '[]'::json
           ) AS history
    FROM trade_ins t
    LEFT JOIN trade_in_items ti ON ti.trade_in_id = t.id
    ORDER BY t.created_at DESC
  `);
  for (const ti of allTradeIns) {
    trackingRecords.push({
      entityType: "trade_in",
      code: ti.request_number,
      title: `${ti.brand || ""} ${ti.model || "อุปกรณ์ Trade-in"}`.trim(),
      subtitle: ti.offered_credit_price
        ? `ราคาเสนอซื้อ ฿${Number(ti.offered_cash_price ?? 0).toLocaleString()} / เครดิตร้าน ฿${Number(ti.offered_credit_price).toLocaleString()}`
        : `ประเมินเบื้องต้น ฿${Number(ti.estimated_min_value ?? 0).toLocaleString()}–฿${Number(ti.estimated_max_value ?? 0).toLocaleString()}`,
      serialNumber: ti.serial_number,
      workStatus: ti.work_status || mapTradeInToWorkStatus(ti.status),
      timelineMode: "trade_in",
      returnRequested: Boolean(ti.return_requested),
      history: Array.isArray(ti.history) ? ti.history : [],
      updatedAt: ti.updated_at,
    });
  }

  // 4) Orders
  const allOrders = await query(`
    SELECT o.*, o.subtotal::float8, o.shipping_fee::float8, o.discount_amount::float8,
           o.trade_in_credit_used::float8, o.total_amount::float8, o.total_cost::float8,
           u.id AS user_id,
           COALESCE(u.full_name, o.shipping_address_snapshot->>'recipient_name', 'Guest') AS customer_name,
           COALESCE(u.email, o.guest_email) AS customer_email,
           COALESCE(u.phone, o.guest_phone) AS customer_phone,
           c.member_code, s.carrier, s.tracking_number, s.status AS shipment_status,
           COALESCE((SELECT json_agg(oi.*) FROM order_items oi WHERE oi.order_id = o.id), '[]'::json) AS items,
           COALESCE((SELECT json_agg(p.* ORDER BY p.created_at DESC) FROM payments p WHERE p.order_id = o.id), '[]'::json) AS payments
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = c.user_id
    LEFT JOIN shipments s ON s.order_id = o.id
    ORDER BY o.created_at DESC
  `);
  for (const o of allOrders) {
    trackingRecords.push({
      entityType: "order",
      code: o.order_number,
      title: `คำสั่งซื้อ ${o.order_number}`,
      subtitle: `สถานะออเดอร์: ${o.order_status} • ยอดรวม ฿${Number(o.total_amount || 0).toLocaleString()}`,
      orderNumber: o.order_number,
      workStatus:
        o.order_status === "delivered"
          ? "closed"
          : o.order_status === "shipped"
            ? "shipping_return"
            : "received_request",
      timelineMode: "full",
      history: [
        {
          new_work_status: "received_request",
          note: `สร้างคำสั่งซื้อ ${o.order_number} เรียบร้อย`,
          created_at: o.created_at,
        },
      ],
      updatedAt: o.updated_at,
    });
  }

  // 5) Warranties (deduplicated against claims on same serial)
  const claimedSerials = new Set(
    trackingRecords
      .filter((rec) => rec.entityType === "claim" && rec.serialNumber)
      .map((rec) => String(rec.serialNumber).trim().toUpperCase())
  );
  const allWarranties = await query(`
    SELECT w.warranty_code, w.serial_number, w.warranty_days, w.expires_at,
           p.name_th AS product_name, p.warranty_type, p.condition_type,
           o.order_number
    FROM warranties w
    JOIN products p ON p.id = w.product_id
    LEFT JOIN order_items oi ON oi.id = w.order_item_id
    LEFT JOIN orders o ON o.id = oi.order_id
    ORDER BY w.created_at DESC
  `);
  for (const w of allWarranties) {
    const normSn = w.serial_number ? String(w.serial_number).trim().toUpperCase() : "";
    if (normSn && claimedSerials.has(normSn)) continue;
    const routing = resolveStaticWarrantyRoute({
      warrantyType: w.warranty_type,
      warrantyDays: w.warranty_days,
      expiresAt: w.expires_at,
      conditionType: w.condition_type,
    });
    trackingRecords.push({
      entityType: "warranty",
      code: w.warranty_code,
      title: w.product_name,
      subtitle: `ใบรับประกัน ${w.warranty_code} (หมดอายุ ${new Date(w.expires_at).toLocaleDateString("th-TH")})`,
      serialNumber: w.serial_number,
      orderNumber: w.order_number,
      workStatus: "received_request",
      timelineMode: "full",
      warrantyRouting: routing,
      history: [],
      updatedAt: w.expires_at,
    });
  }

  // Admin dashboard & modules
  const [
    kpisRow,
    activeRepairsRow,
    pendingTradeInsRow,
    bestSellers,
    lowStock,
    channelStats,
    salesSeries,
    adminProducts,
    adminRepairs,
    technicians,
    adminClaims,
    adminCustomers,
    stockItems,
    stockTx,
    serials,
    promotions,
    banners,
    articles,
    faqs,
    reviews,
    roles,
    adminUsers,
    auditLogs,
    qcQueue,
    salesSummaryRow,
    slowMovingStock,
    usedCertifiedStats,
    tradeInSummary,
    repairSummary,
    topCustomers,
    categoryRevenue,
  ] = await Promise.all([
    queryOne(`
      SELECT
        COALESCE(SUM(CASE WHEN created_at::date = CURRENT_DATE AND order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS sales_today,
        COALESCE(SUM(CASE WHEN date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE) AND order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS sales_month,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN (total_amount - total_cost) ELSE 0 END), 0) AS gross_profit,
        COUNT(*) FILTER (WHERE order_status NOT IN ('cancelled','refunded'))::int AS total_orders,
        (SELECT COUNT(*)::int FROM customers) AS total_customers
      FROM orders
    `),
    queryOne("SELECT COUNT(*)::int AS cnt FROM repairs WHERE status NOT IN ('delivered', 'completed')"),
    queryOne("SELECT COUNT(*)::int AS cnt FROM trade_ins WHERE status IN ('submitted', 'inspecting', 'customer_accepted')"),
    query(`
      SELECT p.id, p.sku, p.name_th, p.condition_type, p.sale_price::float8,
             COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue,
             COALESCE(SUM(oi.line_total - (oi.unit_cost * oi.quantity)), 0)::float8 AS profit,
             COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
             COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.svg') AS image_url
      FROM products p
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN inventory inv ON inv.product_id = p.id
      GROUP BY p.id, inv.quantity_on_hand
      ORDER BY units_sold DESC, p.popularity_score DESC
      LIMIT 6
    `),
    query(`
      SELECT p.id, p.sku, p.name_th, p.condition_type, p.sale_price::float8,
             inv.quantity_on_hand, inv.low_stock_threshold, inv.warehouse_location
      FROM inventory inv
      JOIN products p ON p.id = inv.product_id
      WHERE inv.quantity_on_hand <= inv.low_stock_threshold
      ORDER BY inv.quantity_on_hand ASC
      LIMIT 8
    `),
    query(`
      SELECT COALESCE(p.payment_method, 'bank_transfer') AS channel,
             COUNT(*)::int AS count,
             COALESCE(SUM(o.total_amount), 0)::float8 AS amount
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
      WHERE o.order_status NOT IN ('cancelled', 'refunded')
      GROUP BY channel
      ORDER BY amount DESC
    `),
    query(`
      SELECT to_char(d::date, 'DD Mon') AS label,
             COALESCE(SUM(o.total_amount), 0)::float8 AS revenue,
             COALESCE(SUM(o.total_amount - o.total_cost), 0)::float8 AS profit,
             COUNT(o.id)::int AS orders
      FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d
      LEFT JOIN orders o ON o.created_at::date = d::date AND o.order_status NOT IN ('cancelled','refunded')
      GROUP BY d::date
      ORDER BY d::date ASC
    `),
    query(`
      SELECT p.*, p.cost_price::float8, p.sale_price::float8, p.compare_at_price::float8,
             c.slug AS category_slug, c.name_th AS category_name_th,
             COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
             inv.low_stock_threshold,
             COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.jpg') AS image_url,
             COALESCE((SELECT json_agg(ins.serial_number) FROM inventory_serials ins WHERE ins.product_id = p.id AND ins.status = 'in_stock'), '[]'::json) AS serials
      FROM products p
      JOIN categories c ON c.id = p.category_id
      LEFT JOIN inventory inv ON inv.product_id = p.id
      ORDER BY p.created_at DESC
    `),
    query(`
      SELECT r.*, r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8, r.customer_budget::float8,
             u.full_name AS customer_name, u.phone AS customer_phone, u.email AS customer_email,
             c.member_code, u_tech.full_name AS technician_name,
             COALESCE((SELECT json_agg(h.* ORDER BY h.created_at ASC) FROM repair_status_history h WHERE h.repair_id = r.id), '[]'::json) AS history
      FROM repairs r
      JOIN customers c ON c.id = r.customer_id
      JOIN users u ON u.id = c.user_id
      LEFT JOIN users u_tech ON u_tech.id = r.assigned_technician_id
      ORDER BY r.created_at DESC
    `),
    query(`
      SELECT u.id, u.full_name, u.email
      FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE r.code IN ('technician', 'admin', 'super_admin') AND u.is_active = TRUE
    `),
    query(`
      SELECT wc.*, u.full_name AS customer_name, u.phone AS customer_phone
      FROM warranty_claims wc
      JOIN customers c ON c.id = wc.customer_id
      JOIN users u ON u.id = c.user_id
      ORDER BY wc.created_at DESC
    `),
    query(`
      SELECT c.*, c.trade_in_credit::float8, c.total_spent::float8,
             u.email, u.full_name, u.phone, u.is_active, u.last_login_at, u.created_at AS joined_at,
             (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders_count,
             (SELECT COUNT(*)::int FROM repairs r WHERE r.customer_id = c.id) AS repairs_count,
             (SELECT COUNT(*)::int FROM trade_ins t WHERE t.customer_id = c.id) AS trade_ins_count
      FROM customers c
      JOIN users u ON u.id = c.user_id
      ORDER BY c.total_spent DESC, c.created_at DESC
    `),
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
      SELECT p.*, p.discount_percent::float8, p.discount_amount::float8, p.trade_in_bonus_percent::float8,
             c.name_th AS target_category_name
      FROM promotions p
      LEFT JOIN categories c ON c.id = p.target_category_id
      ORDER BY p.created_at DESC
    `),
    query("SELECT * FROM cms_banners ORDER BY sort_order ASC, created_at DESC"),
    query("SELECT * FROM cms_articles ORDER BY published_at DESC"),
    query("SELECT * FROM cms_faqs ORDER BY sort_order ASC"),
    query("SELECT r.*, p.name_th AS product_name_th FROM reviews r LEFT JOIN products p ON p.id = r.product_id ORDER BY r.created_at DESC"),
    query(`
      SELECT r.*,
             COALESCE((SELECT json_agg(p.code ORDER BY p.code)
                       FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
                       WHERE rp.role_id = r.id), '[]'::json) AS permissions
      FROM roles r ORDER BY r.id ASC
    `),
    query(`
      SELECT u.id, u.email, u.full_name, u.phone, u.is_active, u.last_login_at, u.created_at,
             r.id AS role_id, r.code AS role_code, r.name AS role_name, r.name_th AS role_name_th
      FROM users u
      JOIN roles r ON r.id = u.role_id
      ORDER BY r.id ASC, u.created_at DESC
    `),
    query("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 40"),
    query(`
      SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
             p.condition_type, p.condition_grade, p.warranty_type, p.warranty_days,
             p.qc_passed, p.requires_consent, p.inspection_score, p.inspection_summary,
             p.test_results, p.sale_price::float8 AS sale_price,
             COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
             COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/gpu.svg') AS image_url
      FROM products p
      LEFT JOIN inventory inv ON inv.product_id = p.id
      WHERE p.is_active = TRUE
        AND p.condition_type IN ('used_certified', 'clearance')
      ORDER BY p.qc_passed ASC, p.updated_at DESC
    `),
    queryOne(`
      SELECT COUNT(*) FILTER (WHERE order_status NOT IN ('cancelled','refunded'))::int AS total_orders,
             COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS gross_sales,
             COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_cost ELSE 0 END), 0) AS total_cost,
             COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN (total_amount - total_cost) ELSE 0 END), 0) AS gross_profit,
             COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN discount_amount ELSE 0 END), 0) AS total_discounts
      FROM orders
    `),
    query(`
      SELECT p.sku, p.name_th, p.condition_type, inv.quantity_on_hand,
             (inv.quantity_on_hand * p.cost_price)::float8 AS tied_up_cost,
             COALESCE(SUM(oi.quantity), 0)::int AS qty_sold
      FROM products p
      JOIN inventory inv ON inv.product_id = p.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      WHERE inv.quantity_on_hand > 0
      GROUP BY p.id, inv.quantity_on_hand
      HAVING COALESCE(SUM(oi.quantity), 0) = 0
      ORDER BY tied_up_cost DESC
      LIMIT 12
    `),
    query(`
      SELECT p.condition_grade, COUNT(*)::int AS product_count,
             COALESCE(SUM(inv.quantity_on_hand), 0)::int AS stock_units,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue
      FROM products p
      LEFT JOIN inventory inv ON inv.product_id = p.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      WHERE p.condition_type = 'used_certified'
      GROUP BY p.condition_grade
      ORDER BY p.condition_grade ASC
    `),
    query(`
      SELECT status, COUNT(*)::int AS count,
             COALESCE(SUM(COALESCE(offered_credit_price, offered_cash_price, estimated_min_value)), 0)::float8 AS total_value
      FROM trade_ins
      GROUP BY status
    `),
    query(`
      SELECT status, COUNT(*)::int AS count,
             COALESCE(SUM(parts_cost), 0)::float8 AS parts_cost,
             COALESCE(SUM(labor_cost), 0)::float8 AS labor_revenue,
             COALESCE(SUM(quoted_total), 0)::float8 AS total_quoted
      FROM repairs
      GROUP BY status
    `),
    query(`
      SELECT c.member_code, u.full_name, c.tier, c.points, c.trade_in_credit::float8,
             c.total_spent::float8,
             (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders_count
      FROM customers c
      JOIN users u ON u.id = c.user_id
      ORDER BY c.total_spent DESC
      LIMIT 10
    `),
    query(`
      SELECT c.name_th AS category,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue,
             COALESCE(SUM(oi.line_total - (oi.unit_cost * oi.quantity)), 0)::float8 AS profit
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      GROUP BY c.id
      ORDER BY revenue DESC
    `),
  ]);

  const demoPayload = {
    products,
    categories,
    facets: {
      brands: brandRows.map((r) => r.brand),
      sockets: socketRows.map((r) => r.socket).filter(Boolean),
      ramTypes: ["DDR5", "DDR4"],
    },
    productDetails,
    storeConfig,
    tradeIn: {
      bonusPercent,
      bonusPromoName: promoBonus?.name_th ?? null,
      campaign: settingsMap.trade_in_campaign ?? {},
      catalog: tradeInCatalog,
      sampleItems: sampleTradeIns,
    },
    coupons,
    demoUsers,
    pcBuilds: {
      parts: pcParts,
      savedBuilds,
    },
    accountOverview: {
      addresses,
      orders: memberOrders,
      repairs: memberRepairs,
      claims: memberClaims,
      tradeIns: sampleTradeIns,
      warranties: memberWarranties,
      pcBuilds: savedBuilds,
      notifications: memberNotifs,
      coupons,
    },
    trackingRecords,
    adminDashboard: {
      kpis: {
        salesToday: Number(kpisRow?.sales_today ?? 0),
        salesMonth: Number(kpisRow?.sales_month ?? 0),
        totalRevenue: Number(kpisRow?.total_revenue ?? 0),
        grossProfit: Number(kpisRow?.gross_profit ?? 0),
        totalOrders: kpisRow?.total_orders ?? 0,
        totalCustomers: kpisRow?.total_customers ?? 0,
        activeRepairs: activeRepairsRow?.cnt ?? 0,
        pendingTradeIns: pendingTradeInsRow?.cnt ?? 0,
      },
      salesSeries,
      bestSellers,
      lowStock,
      channelStats,
      recentOrders: allOrders.slice(0, 6),
      notifications: memberNotifs.slice(0, 8),
    },
    adminData: {
      products: adminProducts,
      categories,
      orders: allOrders,
      repairs: adminRepairs,
      technicians,
      submittedBuilds: savedBuilds.filter((b) =>
        ["submitted_for_review", "reviewed"].includes(b.status)
      ),
      claims: adminClaims,
      tradeIns: sampleTradeIns,
      customers: adminCustomers,
      stockItems,
      transactions: stockTx,
      serials,
      claimIntakeQueue: adminClaims.filter((c) =>
        ["received_request", "item_received", "repaired_or_replaced", "shipping_return"].includes(
          c.work_status
        )
      ),
      promotions,
      coupons,
      banners,
      articles,
      faqs,
      reviews,
      cmsSettings: {
        site_identity: settingsMap.site_identity ?? {},
        homepage_copy: settingsMap.homepage_copy ?? {},
      },
      reports: {
        salesSummary: {
          totalOrders: salesSummaryRow?.total_orders ?? 0,
          grossSales: Number(salesSummaryRow?.gross_sales ?? 0),
          totalCost: Number(salesSummaryRow?.total_cost ?? 0),
          grossProfit: Number(salesSummaryRow?.gross_profit ?? 0),
          totalDiscounts: Number(salesSummaryRow?.total_discounts ?? 0),
        },
        bestSellers,
        slowMovingStock,
        usedCertifiedStats,
        tradeInSummary,
        repairSummary,
        topCustomers,
        categoryRevenue,
      },
      settings: settingsRows,
      roles,
      users: adminUsers,
      auditLogs,
      qcQueue,
    },
  };

  const outJsonPath = path.join(rootDir, "public", "demo-api.json");
  fs.writeFileSync(outJsonPath, JSON.stringify(demoPayload), "utf8");
  console.log(
    `[prepare-static-export] Wrote public/demo-api.json (${products.length} products, ${demoUsers.length} demo users)`
  );

  // Part B: Patch runner working tree for Next.js static export
  const apiDir = path.join(rootDir, "src", "app", "api");
  fs.rmSync(apiDir, { recursive: true, force: true });
  console.log("[prepare-static-export] Removed src/app/api for static export");

  patchFile("src/app/robots.ts", (src) =>
    src.includes("export const dynamic")
      ? src.replace(/export const dynamic\s*=.*;/, 'export const dynamic = "force-static";')
      : src.replace(
          'import type { MetadataRoute } from "next";',
          'import type { MetadataRoute } from "next";\n\nexport const dynamic = "force-static";'
        )
  );

  patchFile("src/app/sitemap.ts", (src) =>
    src.replace(
      'export const dynamic = "force-dynamic";',
      'export const dynamic = "force-static";'
    )
  );

  for (const rel of [
    "src/app/page.tsx",
    "src/app/shop/page.tsx",
    "src/app/certified/page.tsx",
    "src/app/pc-builder/page.tsx",
    "src/app/services/page.tsx",
    "src/app/trade-in/page.tsx",
  ]) {
    patchFile(rel, (src) =>
      src.replace(/export const dynamic\s*=\s*["']force-dynamic["'];\s*/g, "")
    );
  }

  // Remove dynamic searchParams access in server pages so output: "export" succeeds
  patchFile("src/app/shop/page.tsx", (src) =>
    src
      .replace(
        /export default async function ShopPage\([\s\S]*?\)\s*\{[\s\S]*?const sp = await searchParams;/,
        "export default async function ShopPage() {\n  const sp: Record<string, string | string[] | undefined> = {};"
      )
  );

  patchFile("src/app/certified/page.tsx", (src) =>
    src
      .replace(
        /export default async function CertifiedPage\([\s\S]*?\)\s*\{[\s\S]*?const sp = await searchParams;/,
        "export default async function CertifiedPage() {\n  const sp: Record<string, string | string[] | undefined> = {};"
      )
  );

  patchFile("src/app/pc-builder/page.tsx", (src) =>
    src.replace(
      /export default async function PcBuilderPage\([\s\S]*?\)\s*\{[\s\S]*?const params = await searchParams;/,
      "export default async function PcBuilderPage() {\n  const params: { build?: string } = {};"
    )
  );

  patchFile("src/components/shop/ShopClient.tsx", (src) =>
    src.replace(
      "const prevSearchRef = useRef(searchParams.toString());",
      'const prevSearchRef = useRef("");'
    )
  );

  const staticSlugs = products.map((p) => ({ slug: p.slug }));
  patchFile("src/app/product/[slug]/page.tsx", (src) => {
    const addition = `\nexport const dynamicParams = false;\n\nexport async function generateStaticParams() {\n  return ${JSON.stringify(staticSlugs)};\n}\n`;
    return src.includes("generateStaticParams") ? src : src + addition;
  });

  patchFile("src/app/admin/page.tsx", () => {
    return `"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function AdminIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin/dashboard");
  }, [router]);
  return null;
}
`;
  });
}

main()
  .catch((err) => {
    console.error("[prepare-static-export] Error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

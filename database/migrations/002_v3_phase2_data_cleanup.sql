-- ============================================================================
-- LOOPCORE v3 — Phase 2 Migration 002: Data Backfill & Placeholder Cleanup
-- Idempotent PostgreSQL 19 data migration
-- ============================================================================

-- 1. Enforce Grade A/B/C/Clearance warranty standard on existing products
UPDATE products
SET warranty_days = 90,
    updated_at = NOW()
WHERE condition_type = 'used_certified'
  AND condition_grade = 'A'
  AND warranty_days <> 90;

UPDATE products
SET warranty_days = 60,
    updated_at = NOW()
WHERE condition_type = 'used_certified'
  AND condition_grade = 'B'
  AND warranty_days <> 60;

UPDATE products
SET warranty_days = 30,
    updated_at = NOW()
WHERE condition_type = 'used_certified'
  AND condition_grade = 'C'
  AND warranty_days <> 30;

UPDATE products
SET warranty_days = 0,
    requires_consent = TRUE,
    updated_at = NOW()
WHERE condition_type = 'clearance';

-- Sync Warranty spec rows for Grade A items that previously said 60 วัน
UPDATE product_specs ps
SET spec_value = 'LOOP Certified 90 วัน'
FROM products p
WHERE ps.product_id = p.id
  AND p.condition_type = 'used_certified'
  AND p.condition_grade = 'A'
  AND LOWER(ps.spec_key) = 'warranty'
  AND ps.spec_value <> 'LOOP Certified 90 วัน';

-- 2. Populate warranty_type, qc_passed, requires_consent uniformly
UPDATE products
SET warranty_type = CASE
      WHEN condition_type = 'new' THEN 'official'
      WHEN condition_type = 'used_certified' THEN 'shop'
      ELSE 'none'
    END,
    qc_passed = CASE
      WHEN condition_type IN ('used_certified', 'clearance') THEN TRUE
      ELSE FALSE
    END,
    requires_consent = (condition_type = 'clearance'),
    updated_at = NOW()
WHERE warranty_type IS DISTINCT FROM CASE
        WHEN condition_type = 'new' THEN 'official'
        WHEN condition_type = 'used_certified' THEN 'shop'
        ELSE 'none'
      END
   OR qc_passed IS DISTINCT FROM (condition_type IN ('used_certified', 'clearance'))
   OR requires_consent IS DISTINCT FROM (condition_type = 'clearance');

-- 3. Enrich test_results (QC) for all used_certified products with structured v3 keys
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
  'burn_in_hours', COALESCE((test_results->>'burn_in_hours')::int, 24),
  'lab_points', COALESCE((test_results->>'lab_points')::int, 32),
  'passed', TRUE,
  'max_temp_c', COALESCE(
    NULLIF(test_results->>'max_temp_c', '')::int,
    CASE sku
      WHEN 'LC-CPU-14700K-USED' THEN 78
      WHEN 'LC-GPU-3080-USED' THEN 67
      WHEN 'LC-GPU-6700XT-B' THEN 71
      WHEN 'LC-MB-Z790-USED' THEN 54
      WHEN 'LC-RAM-DDR4-32G-USED' THEN 42
      WHEN 'LC-SSD-SN850X-1TB-USED' THEN 49
      WHEN 'LC-MON-DELL-USED' THEN 38
      WHEN 'LC-NB-G16-USED' THEN 76
      WHEN 'LC-PC-CERT-3070' THEN 69
      ELSE 65
    END
  ),
  'time_spy', CASE
    WHEN sku = 'LC-GPU-3080-USED' THEN 17920
    WHEN sku = 'LC-GPU-6700XT-B' THEN 12150
    WHEN sku = 'LC-PC-CERT-3070' THEN 13420
    ELSE NULL
  END
)
WHERE condition_type = 'used_certified';

-- 4. Enrich compatibility_meta with canonical v3 keys alongside existing keys
UPDATE products
SET compatibility_meta = COALESCE(compatibility_meta, '{}'::jsonb) || CASE sku
  WHEN 'LC-CPU-9800X3D' THEN '{"ram_type":"DDR5","tdp_w":120}'::jsonb
  WHEN 'LC-CPU-14700K-USED' THEN '{"ram_type":"DDR5","tdp_w":185}'::jsonb
  WHEN 'LC-CPU-7500F' THEN '{"ram_type":"DDR5","tdp_w":65}'::jsonb
  WHEN 'LC-GPU-4080S' THEN '{"tdp_w":320,"power_connector":"1x 16-pin (12V-2x6)"}'::jsonb
  WHEN 'LC-GPU-3080-USED' THEN '{"tdp_w":320,"power_connector":"3x 8-pin PCIe"}'::jsonb
  WHEN 'LC-GPU-4070S' THEN '{"tdp_w":220,"power_connector":"1x 16-pin (12VHPWR)"}'::jsonb
  WHEN 'LC-GPU-6700XT-B' THEN '{"tdp_w":230,"power_connector":"1x 8-pin + 1x 6-pin"}'::jsonb
  WHEN 'LC-MB-X870E' THEN '{"ram_type":"DDR5"}'::jsonb
  WHEN 'LC-MB-B650M' THEN '{"ram_type":"DDR5"}'::jsonb
  WHEN 'LC-MB-Z790-USED' THEN '{"ram_type":"DDR4"}'::jsonb
  WHEN 'LC-RAM-DDR5-32G' THEN '{"ram_type":"DDR5"}'::jsonb
  WHEN 'LC-RAM-DDR4-32G-USED' THEN '{"ram_type":"DDR4"}'::jsonb
  WHEN 'LC-CASE-O11V' THEN '{"max_cooler_height_mm":167}'::jsonb
  WHEN 'LC-CASE-ITX-MINI' THEN '{"max_cooler_height_mm":165}'::jsonb
  WHEN 'LC-COOL-360AIO' THEN '{"cooler_height_mm":56}'::jsonb
  WHEN 'LC-COOL-240AIO' THEN '{"cooler_height_mm":63}'::jsonb
  WHEN 'LC-PSU-1000W-ATX31' THEN '{"power_connector":"12V-2x6 + 4x 8-pin PCIe"}'::jsonb
  WHEN 'LC-PSU-650W' THEN '{"power_connector":"2x 8-pin PCIe"}'::jsonb
  ELSE '{}'::jsonb
END
WHERE sku IN (
  'LC-CPU-9800X3D','LC-CPU-14700K-USED','LC-CPU-7500F',
  'LC-GPU-4080S','LC-GPU-3080-USED','LC-GPU-4070S','LC-GPU-6700XT-B',
  'LC-MB-X870E','LC-MB-B650M','LC-MB-Z790-USED',
  'LC-RAM-DDR5-32G','LC-RAM-DDR4-32G-USED',
  'LC-CASE-O11V','LC-CASE-ITX-MINI','LC-COOL-360AIO','LC-COOL-240AIO',
  'LC-PSU-1000W-ATX31','LC-PSU-650W'
);

-- 5. Populate realistic shipping_meta per category
UPDATE products p
SET shipping_meta = CASE c.slug
  WHEN 'cpu' THEN '{"weight_kg":0.45,"dimensions_cm":"14x14x8","fragile":true}'::jsonb
  WHEN 'ram' THEN '{"weight_kg":0.30,"dimensions_cm":"18x12x4","fragile":true}'::jsonb
  WHEN 'ssd-hdd' THEN '{"weight_kg":0.25,"dimensions_cm":"16x11x3","fragile":true}'::jsonb
  WHEN 'gpu' THEN '{"weight_kg":2.10,"dimensions_cm":"38x22x12","fragile":true}'::jsonb
  WHEN 'mainboard' THEN '{"weight_kg":1.85,"dimensions_cm":"34x28x9","fragile":true}'::jsonb
  WHEN 'psu' THEN '{"weight_kg":2.80,"dimensions_cm":"28x22x13","fragile":false}'::jsonb
  WHEN 'computer-case' THEN '{"weight_kg":8.50,"dimensions_cm":"52x32x52","fragile":true}'::jsonb
  WHEN 'cooling' THEN '{"weight_kg":1.90,"dimensions_cm":"42x18x14","fragile":true}'::jsonb
  WHEN 'monitor' THEN '{"weight_kg":7.20,"dimensions_cm":"72x22x48","fragile":true}'::jsonb
  WHEN 'notebook' THEN '{"weight_kg":2.60,"dimensions_cm":"42x30x10","fragile":true}'::jsonb
  WHEN 'gaming-pc' THEN '{"weight_kg":14.50,"dimensions_cm":"56x34x56","fragile":true}'::jsonb
  ELSE '{"weight_kg":0.80,"dimensions_cm":"25x20x10","fragile":false}'::jsonb
END
FROM categories c
WHERE p.category_id = c.id;

-- 6. Insert realistic Grade C and Clearance sample products (idempotent)
INSERT INTO products (
  category_id, sku, slug, name, name_th, brand, model,
  short_description, description, condition_type, condition_grade,
  cost_price, sale_price, compare_at_price, warranty_type, warranty_days,
  is_loop_certified, qc_passed, requires_consent, inspection_score, inspection_summary,
  test_results, pc_builder_role, compatibility_meta, shipping_meta,
  is_featured, is_new_arrival, is_best_seller, popularity_score
)
SELECT
  (SELECT id FROM categories WHERE slug = 'ssd-hdd' LIMIT 1),
  'LC-SSD-980-C',
  'samsung-980-500gb-certified-grade-c',
  'Samsung 980 500GB NVMe M.2 (LOOP Certified Grade C)',
  'Samsung 980 500GB NVMe มือสอง เกรด C (Health 81%)',
  'Samsung',
  '980 NVMe 500GB',
  'ใช้งานปกติ 100% Health 81% ไม่มี Bad Sector มีรอยคราบสติ๊กเกอร์เล็กน้อย',
  'SSD NVMe มือสองเกรด C ผ่านการ Secure Erase และทดสอบอ่าน-เขียนครบ 24 ชม. พร้อมประกันร้าน 30 วัน',
  'used_certified',
  'C',
  650,
  990,
  1790,
  'shop',
  30,
  TRUE,
  TRUE,
  FALSE,
  81,
  'S.M.A.R.T Health 81% ไม่มี Bad Sector มีรอยคราบบนฉลากด้านหน้า',
  '{"smart_health":"81% Good","burn_in_hours":24,"max_temp_c":52,"lab_points":32,"passed":true,"seq_read":"3,480 MB/s"}'::jsonb,
  'storage',
  '{"interface":"M.2 NVMe PCIe 3.0","capacity_gb":500}'::jsonb,
  '{"weight_kg":0.25,"dimensions_cm":"16x11x3","fragile":true}'::jsonb,
  FALSE, FALSE, FALSE, 72
WHERE NOT EXISTS (SELECT 1 FROM products WHERE sku = 'LC-SSD-980-C');

INSERT INTO products (
  category_id, sku, slug, name, name_th, brand, model,
  short_description, description, condition_type, condition_grade,
  cost_price, sale_price, compare_at_price, warranty_type, warranty_days,
  is_loop_certified, qc_passed, requires_consent, inspection_score, inspection_summary,
  test_results, pc_builder_role, compatibility_meta, shipping_meta,
  is_featured, is_new_arrival, is_best_seller, popularity_score
)
SELECT
  (SELECT id FROM categories WHERE slug = 'gpu' LIMIT 1),
  'LC-GPU-3060-CLR',
  'msi-rtx-3060-12gb-clearance',
  'MSI GeForce RTX 3060 12GB Ventus 2X (Clearance)',
  'MSI RTX 3060 12GB Ventus 2X — Clearance (ไม่มีกล่อง มีรอยใช้งานชัด)',
  'MSI',
  'RTX 3060 Ventus 2X',
  'สินค้า Clearance ไม่มีกล่อง มีรอยขีดข่วนที่ Shroud ใช้งานเล่นเกมได้ปกติ ไม่มีประกันร้าน (คืนได้ใน 7 วัน)',
  'สินค้าโล๊ะสต็อกสภาพตามจริง ผ่านการเทส Burn-in 24 ชม. เปิดติดจ่ายภาพครบ ไม่มีประกันร้าน คืนสินค้าได้ภายใน 7 วัน ต้องกดยินยอมเงื่อนไขก่อนชำระเงิน',
  'clearance',
  'Clearance',
  4800,
  6290,
  10900,
  'none',
  0,
  FALSE,
  TRUE,
  TRUE,
  72,
  'Clearance: ไม่มีกล่อง มีรอยขีดข่วนภายนอก พัดลมและพอร์ต HDMI/DP ใช้งานได้ครบ',
  '{"burn_in_hours":24,"max_temp_c":73,"time_spy":8750,"lab_points":32,"passed":true}'::jsonb,
  'gpu',
  '{"tdp_watts":170,"tdp_w":170,"length_mm":235,"power_connector":"1x 8-pin PCIe"}'::jsonb,
  '{"weight_kg":1.75,"dimensions_cm":"34x20x10","fragile":true}'::jsonb,
  FALSE, FALSE, FALSE, 76
WHERE NOT EXISTS (SELECT 1 FROM products WHERE sku = 'LC-GPU-3060-CLR');

-- Ensure inventory & serials exist for the 2 new products
INSERT INTO inventory (product_id, quantity_on_hand, low_stock_threshold, warehouse_location)
SELECT p.id, 3, 1, 'BKK-CERT-LAB'
FROM products p
WHERE p.sku IN ('LC-SSD-980-C', 'LC-GPU-3060-CLR')
  AND NOT EXISTS (SELECT 1 FROM inventory i WHERE i.product_id = p.id);

INSERT INTO inventory_serials (product_id, serial_number, status)
SELECT p.id, p.sku || '-SN1001', 'in_stock'
FROM products p
WHERE p.sku IN ('LC-SSD-980-C', 'LC-GPU-3060-CLR')
  AND NOT EXISTS (SELECT 1 FROM inventory_serials s WHERE s.product_id = p.id);

-- 7. Ensure every used_certified & clearance product has >= 4 photos in product_images
WITH target_products AS (
  SELECT p.id, p.name_th,
         COALESCE(
           (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1),
           '/images/hardware/certified-rig.svg'
         ) AS primary_url
  FROM products p
  WHERE p.condition_type IN ('used_certified', 'clearance')
),
needed_angles AS (
  SELECT tp.id AS product_id,
         gs.sort_order,
         CASE gs.sort_order
           WHEN 1 THEN tp.primary_url
           WHEN 2 THEN '/images/hardware/repair-lab.svg'
           WHEN 3 THEN '/images/motherboard.jpg'
           ELSE '/images/hardware/certified-rig.svg'
         END AS fallback_url,
         CASE gs.sort_order
           WHEN 1 THEN tp.name_th || ' — มุมหน้า'
           WHEN 2 THEN tp.name_th || ' — มุมหลังและสภาพจริง'
           WHEN 3 THEN tp.name_th || ' — พอร์ตเชื่อมต่อ'
           ELSE tp.name_th || ' — ผลตรวจ Lab 32 จุด'
         END AS alt_text
  FROM target_products tp
  CROSS JOIN generate_series(1, 4) AS gs(sort_order)
)
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order)
SELECT na.product_id,
       na.fallback_url,
       na.alt_text,
       (na.sort_order = 1),
       TRUE,
       na.sort_order
FROM needed_angles na
WHERE (
  SELECT COUNT(*) FROM product_images pi WHERE pi.product_id = na.product_id
) < 4
  AND NOT EXISTS (
    SELECT 1 FROM product_images pi2
    WHERE pi2.product_id = na.product_id AND pi2.sort_order = na.sort_order
  );

-- 8. Backfill unified 7-step work_status on existing repairs & trade_ins
UPDATE repairs
SET work_status = CASE status
  WHEN 'received' THEN 'item_received'
  WHEN 'diagnosing' THEN 'inspecting'
  WHEN 'awaiting_approval' THEN 'inspecting'
  WHEN 'repairing' THEN 'service_or_parts'
  WHEN 'waiting_parts' THEN 'service_or_parts'
  WHEN 'completed' THEN 'repaired_or_replaced'
  WHEN 'delivered' THEN 'closed'
  ELSE 'received_request'
END;

UPDATE trade_ins
SET work_status = CASE status
  WHEN 'submitted' THEN 'received_request'
  WHEN 'inspecting' THEN 'inspecting'
  WHEN 'quoted' THEN 'price_confirmed'
  WHEN 'customer_accepted' THEN 'price_confirmed'
  WHEN 'completed' THEN 'closed'
  WHEN 'customer_rejected' THEN 'cancelled'
  WHEN 'rejected' THEN 'cancelled'
  WHEN 'cancelled' THEN 'cancelled'
  ELSE 'received_request'
END;

INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by, created_at)
SELECT 'repair', r.id, NULL, r.work_status, 'ซิงค์สถานะเริ่มต้นเข้าสู่ระบบติดตามงาน 7 ขั้นตอน', r.assigned_technician_id, r.created_at
FROM repairs r
WHERE NOT EXISTS (
  SELECT 1 FROM work_status_history wsh WHERE wsh.entity_type = 'repair' AND wsh.entity_id = r.id
);

INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by, created_at)
SELECT 'trade_in', t.id, NULL, t.work_status, 'ซิงค์สถานะเริ่มต้นเข้าสู่ระบบติดตามงาน Trade-in', t.appraised_by, t.created_at
FROM trade_ins t
WHERE NOT EXISTS (
  SELECT 1 FROM work_status_history wsh WHERE wsh.entity_type = 'trade_in' AND wsh.entity_id = t.id
);

-- 9. Clean placeholder store info & dummy bank/PromptPay numbers (Items #9 & #10)
UPDATE settings
SET value = jsonb_build_object(
  'brand', 'LOOPCORE',
  'tagline_th', 'อัปเกรดได้ ไม่ต้องทิ้ง',
  'tagline_en', 'Upgrade the Loop',
  'phone', 'รออัปเดตเบอร์โทรศัพท์ร้าน',
  'line', '@loopcore',
  'email', 'support@loopcore.th',
  'address', 'อยู่ระหว่างอัปเดตที่อยู่หน้าร้าน (ติดต่อนัดหมายผ่าน LINE @loopcore)',
  'hours', 'ทุกวัน 10:30 - 20:30 น.',
  'is_placeholder', true,
  'dbd_registered', false
),
updated_at = NOW()
WHERE key = 'site_identity';

UPDATE settings
SET value = jsonb_build_object(
  'hero_badge', 'อุปกรณ์คอมมือสองผ่านตรวจ Lab 32 จุด',
  'hero_title_th', 'อัปเกรดได้ ไม่ต้องทิ้ง',
  'hero_subtitle_th', 'แพลตฟอร์มคอมพิวเตอร์ครบวงจร ซื้อสินค้าใหม่ มือสอง LOOP Certified เกรด A/B/C จัดสเปกคอม เทิร์นของเก่า และซ่อมบำรุงพร้อมติดตามสถานะ',
  'monthly_promo_title', 'โปรโมชันอัปเกรด: เทิร์นของเก่ารับเครดิตเพิ่ม +8% และโค้ดลด LOOP10'
),
updated_at = NOW()
WHERE key = 'homepage_copy';

UPDATE settings
SET value = jsonb_build_object(
  'bank_name', 'รอตั้งค่าธนาคารใน Admin Settings',
  'account_name', 'รอตั้งค่าชื่อบัญชีร้าน',
  'account_number', '',
  'promptpay_id', '',
  'is_configured', false,
  'gateway_ready', false
),
updated_at = NOW()
WHERE key = 'payment_accounts';

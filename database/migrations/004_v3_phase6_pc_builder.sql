-- LOOPCORE v3 Phase 6: PC Builder share codes, addons & air cooler height coverage
-- Idempotent migration

ALTER TABLE pc_builds ADD COLUMN IF NOT EXISTS share_code VARCHAR(24);
ALTER TABLE pc_builds ADD COLUMN IF NOT EXISTS addons JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pc_builds_share_code
  ON pc_builds (share_code)
  WHERE share_code IS NOT NULL;

DO $$
DECLARE
  v_cool_cat_id INTEGER;
  v_cool_img TEXT;
  v_ag400_id UUID;
  v_nhd15_id UUID;
BEGIN
  SELECT category_id INTO v_cool_cat_id
  FROM products
  WHERE pc_builder_role = 'cooling'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_cool_cat_id IS NULL THEN
    SELECT id INTO v_cool_cat_id FROM categories ORDER BY id ASC LIMIT 1;
  END IF;

  SELECT COALESCE(
    (
      SELECT pi.url
      FROM product_images pi
      JOIN products p ON p.id = pi.product_id
      WHERE p.sku = 'LC-COOL-240AIO'
      ORDER BY pi.is_primary DESC, pi.sort_order ASC
      LIMIT 1
    ),
    '/images/hardware/cooling.svg'
  ) INTO v_cool_img;

  -- 1) DeepCool AG400 Plus Air Cooler (150mm — fits all cases, great for budget builds)
  INSERT INTO products (
    category_id, sku, slug, name, name_th, brand, model,
    short_description, description,
    condition_type, condition_grade, warranty_type, warranty_days,
    cost_price, sale_price, compare_at_price,
    is_loop_certified, qc_passed, requires_consent,
    pc_builder_role, compatibility_meta, shipping_meta, is_active
  ) VALUES (
    v_cool_cat_id,
    'LC-COOL-AG400-AIR',
    'deepcool-ag400-plus-air-cooler',
    'DeepCool AG400 Plus Air Cooler',
    'ชุดระบายความร้อนลม DeepCool AG400 Plus',
    'DeepCool',
    'AG400 Plus',
    'ซิงค์ลม 4 ฮีตไปป์ พัดลมคู่ ความสูง 150mm รองรับเคสขนาดเล็ก-ใหญ่',
    'ซิงค์ลม 4 ฮีตไปป์ พัดลมคู่ 120mm ความสูง 150mm รองรับ AM5 และ LGA1700',
    'new', NULL, 'official', 365,
    620, 890, 990,
    FALSE, TRUE, FALSE,
    'cooling',
    '{"cooler_type":"air","cooler_height_mm":150,"tdp_w":10,"tdp_watts":10}'::jsonb,
    '{"weight_kg":0.72,"dimensions_cm":"18x14x12","fragile":false}'::jsonb,
    TRUE
  )
  ON CONFLICT (sku) DO UPDATE SET
    name = EXCLUDED.name,
    name_th = EXCLUDED.name_th,
    sale_price = EXCLUDED.sale_price,
    compare_at_price = EXCLUDED.compare_at_price,
    pc_builder_role = EXCLUDED.pc_builder_role,
    compatibility_meta = EXCLUDED.compatibility_meta,
    shipping_meta = EXCLUDED.shipping_meta,
    is_active = TRUE
  RETURNING id INTO v_ag400_id;

  INSERT INTO inventory (product_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
  VALUES (v_ag400_id, 18, 0, 3)
  ON CONFLICT (product_id) DO NOTHING;

  IF NOT EXISTS (SELECT 1 FROM product_images WHERE product_id = v_ag400_id) THEN
    INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order)
    VALUES (v_ag400_id, v_cool_img, 'DeepCool AG400 Plus Air Cooler', TRUE, 0);
  END IF;

  -- 2) Noctua NH-D15 Dual-Tower Air Cooler (166mm — exceeds 165mm mini case, fits 167mm O11V)
  INSERT INTO products (
    category_id, sku, slug, name, name_th, brand, model,
    short_description, description,
    condition_type, condition_grade, warranty_type, warranty_days,
    cost_price, sale_price, compare_at_price,
    is_loop_certified, qc_passed, requires_consent,
    pc_builder_role, compatibility_meta, shipping_meta, is_active
  ) VALUES (
    v_cool_cat_id,
    'LC-COOL-NHD15-AIR',
    'noctua-nh-d15-dual-tower-air-cooler',
    'Noctua NH-D15 Dual-Tower Air Cooler',
    'ชุดระบายความร้อนลม Noctua NH-D15 Dual Tower',
    'Noctua',
    'NH-D15',
    'ซิงค์ลมเรือธง Dual Tower สูง 166mm เงียบและเย็นจัดระดับเรือธง',
    'ซิงค์ลม Dual Tower 6 ฮีตไปป์ พัดลม NF-A15 คู่ ความสูงรวม 166mm',
    'new', NULL, 'official', 2190,
    2850, 3690, 3990,
    FALSE, TRUE, FALSE,
    'cooling',
    '{"cooler_type":"air","cooler_height_mm":166,"tdp_w":12,"tdp_watts":12}'::jsonb,
    '{"weight_kg":1.32,"dimensions_cm":"24x20x18","fragile":false}'::jsonb,
    TRUE
  )
  ON CONFLICT (sku) DO UPDATE SET
    name = EXCLUDED.name,
    name_th = EXCLUDED.name_th,
    sale_price = EXCLUDED.sale_price,
    compare_at_price = EXCLUDED.compare_at_price,
    pc_builder_role = EXCLUDED.pc_builder_role,
    compatibility_meta = EXCLUDED.compatibility_meta,
    shipping_meta = EXCLUDED.shipping_meta,
    is_active = TRUE
  RETURNING id INTO v_nhd15_id;

  INSERT INTO inventory (product_id, quantity_on_hand, quantity_reserved, low_stock_threshold)
  VALUES (v_nhd15_id, 7, 0, 2)
  ON CONFLICT (product_id) DO NOTHING;

  IF NOT EXISTS (SELECT 1 FROM product_images WHERE product_id = v_nhd15_id) THEN
    INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order)
    VALUES (v_nhd15_id, v_cool_img, 'Noctua NH-D15 Dual-Tower Air Cooler', TRUE, 0);
  END IF;
END $$;

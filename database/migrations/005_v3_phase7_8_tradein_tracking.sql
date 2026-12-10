-- LOOPCORE v3 Phases 7-8: Hybrid Trade-in (Base Prices, P0 KYC/PDPA, Return Flow) + Unified Tracking Center & Claims
-- Idempotent migration

-- 1) Trade-in Base Price Catalog (admin-editable base buyback prices)
CREATE TABLE IF NOT EXISTS trade_in_base_prices (
  id SERIAL PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  brand VARCHAR(60) NOT NULL,
  model VARCHAR(140) NOT NULL,
  base_buyback_price NUMERIC(12,2) NOT NULL,
  credit_bonus_percent NUMERIC(5,2) NOT NULL DEFAULT 10.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(category, brand, model)
);

INSERT INTO trade_in_base_prices (category, brand, model, base_buyback_price, credit_bonus_percent)
VALUES
  ('GPU', 'NVIDIA', 'GeForce RTX 4080 SUPER 16GB', 29500, 10.00),
  ('GPU', 'NVIDIA', 'GeForce RTX 4070 SUPER 12GB', 17500, 10.00),
  ('GPU', 'ASUS', 'ROG Strix RTX 3080 10GB', 11500, 10.00),
  ('GPU', 'MSI', 'GeForce RTX 3060 12GB', 5400, 10.00),
  ('GPU', 'AMD', 'Radeon RX 6700 XT 12GB', 6200, 10.00),
  ('CPU', 'AMD', 'Ryzen 7 9800X3D', 13500, 10.00),
  ('CPU', 'AMD', 'Ryzen 5 7500F', 3900, 10.00),
  ('CPU', 'Intel', 'Core i7-14700K', 8800, 10.00),
  ('Mainboard', 'ASUS', 'ROG Strix Z790 / B650M Series', 4200, 10.00),
  ('RAM', 'Corsair', 'Vengeance 32GB DDR5 / DDR4 Kit', 1800, 10.00),
  ('SSD', 'Samsung', '990 PRO / 980 NVMe SSD 1TB-2TB', 2100, 10.00),
  ('Monitor', 'LG / Dell', '27" 144Hz-240Hz Gaming / 4K Monitor', 6800, 10.00),
  ('Notebook', 'ASUS / Lenovo', 'Gaming Notebook RTX Series', 18500, 10.00),
  ('Gaming PC', 'LOOPCORE / Custom', 'Complete Gaming Desktop Set', 22000, 10.00)
ON CONFLICT (category, brand, model) DO NOTHING;

-- 2) Trade-in P0 KYC, PDPA, Parcel Shipping, and Counter-Offer Return columns
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS kyc_full_name VARCHAR(180);
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS kyc_national_id_masked VARCHAR(32);
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS kyc_national_id_hash VARCHAR(128);
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS kyc_phone VARCHAR(40);
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS kyc_id_photo_url TEXT;
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS pdpa_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS pdpa_consented_at TIMESTAMPTZ;
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS return_requested BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE trade_ins ADD COLUMN IF NOT EXISTS counter_offer_reason TEXT DEFAULT '';

UPDATE settings
SET value = jsonb_set(
  jsonb_set(COALESCE(value, '{}'::jsonb), '{default_bonus_percent}', '10'::jsonb, true),
  '{max_bonus}', '10'::jsonb, true
),
updated_at = NOW()
WHERE key = 'trade_in_campaign';

-- 3) Repairs BIOS Flash service type + serial/routing columns on repairs & warranty_claims
ALTER TABLE repairs DROP CONSTRAINT IF EXISTS repairs_service_type_check;
ALTER TABLE repairs ADD CONSTRAINT repairs_service_type_check
  CHECK (service_type::text = ANY (ARRAY[
    'custom_build'::character varying,
    'upgrade'::character varying,
    'repair'::character varying,
    'cleaning'::character varying,
    'diagnostic'::character varying,
    'os_software'::character varying,
    'bios_flash'::character varying
  ]::text[]));

ALTER TABLE repairs ADD COLUMN IF NOT EXISTS serial_number VARCHAR(120);
ALTER TABLE repairs ADD COLUMN IF NOT EXISTS warranty_route VARCHAR(30);

ALTER TABLE warranty_claims ADD COLUMN IF NOT EXISTS warranty_route VARCHAR(30);
ALTER TABLE warranty_claims ADD COLUMN IF NOT EXISTS order_number VARCHAR(50);
ALTER TABLE warranty_claims ADD COLUMN IF NOT EXISTS product_name VARCHAR(220);

-- 4) Email Notification Audit Log
CREATE TABLE IF NOT EXISTS email_notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255),
  event_type VARCHAR(30) NOT NULL,
  reference_code VARCHAR(60),
  subject VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  delivery_status VARCHAR(30) NOT NULL DEFAULT 'queued',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_logs_ref ON email_notification_logs (reference_code, created_at DESC);

-- 5) Seed 1 Live Warranty Claim (LC-20261209-4001) linked to WRN-LC-20261126-1002
DO $$
DECLARE
  v_warranty_id UUID;
  v_customer_id UUID;
  v_order_item_id UUID;
  v_claim_id UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM warranty_claims WHERE claim_code = 'LC-20261209-4001') THEN
    SELECT id, customer_id, order_item_id
    INTO v_warranty_id, v_customer_id, v_order_item_id
    FROM warranties
    WHERE warranty_code = 'WRN-LC-20261126-1002'
    LIMIT 1;

    IF v_customer_id IS NULL THEN
      SELECT id INTO v_customer_id FROM customers ORDER BY created_at ASC LIMIT 1;
    END IF;

    IF v_customer_id IS NOT NULL THEN
      INSERT INTO warranty_claims (
        claim_code, customer_id, order_item_id, warranty_id,
        serial_number, issue_description, photos, work_status,
        warranty_route, product_name, technician_notes
      ) VALUES (
        'LC-20261209-4001',
        v_customer_id,
        v_order_item_id,
        v_warranty_id,
        'LC-GPU-3080-USED-SN1001',
        'พัดลมตัวกลางมีเสียงดังผิดปกติเมื่อโหลดเกิน 80% ต้องการตรวจสอบ',
        '[]'::jsonb,
        'inspecting',
        'shop_lab',
        'ASUS TUF RTX 3080 10GB (LOOP Certified เกรด A)',
        'กำลังทดสอบรอบพัดลมและโหลดความร้อน 24 ชม. ในห้องแล็บ LOOPCORE'
      )
      RETURNING id INTO v_claim_id;

      INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note)
      VALUES
        ('claim', v_claim_id, NULL, 'received_request', 'รับเรื่องแจ้งเคลมประกันร้าน 90 วัน'),
        ('claim', v_claim_id, 'received_request', 'item_received', 'ได้รับสินค้าเข้าศูนย์ LOOPCORE Lab แล้ว'),
        ('claim', v_claim_id, 'item_received', 'inspecting', 'ช่างกำลังตรวจสอบพัดลมและทดสอบ Stress Test');
    END IF;
  END IF;
END $$;

-- LOOPCORE v3 — Migration 011: Per-Serial Real Photos, Defect Metadata & PDPA Retention
BEGIN;

-- 1. Studio hardware stock photos are never actual lab unit photos
UPDATE product_images
SET is_actual_photo = FALSE
WHERE url LIKE '/images/hardware/%';

-- 2. Extend product_images with serial binding, defect details, and compression sizes
ALTER TABLE product_images
  ADD COLUMN IF NOT EXISTS serial_id UUID REFERENCES inventory_serials(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS serial_number VARCHAR(120),
  ADD COLUMN IF NOT EXISTS is_defect_photo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS defect_location TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS defect_note TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS original_size_bytes INT,
  ADD COLUMN IF NOT EXISTS compressed_size_bytes INT;

-- 3. PDPA purge tracking on trade_ins and payments
ALTER TABLE trade_ins
  ADD COLUMN IF NOT EXISTS kyc_photo_purged_at TIMESTAMPTZ;

ALTER TABLE payments
  ADD COLUMN IF NOT EXISTS slip_purged_at TIMESTAMPTZ;

-- 4. PDPA consent log table
CREATE TABLE IF NOT EXISTS pdpa_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  consent_scope VARCHAR(40) NOT NULL,
  analytics_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  policy_version VARCHAR(32) NOT NULL DEFAULT '2026-12',
  ip_address VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Default PDPA retention policy setting (auto-delete disabled until legal/accounting sign-off)
INSERT INTO settings (key, value, updated_at)
VALUES (
  'pdpa_retention_policy',
  '{
    "kyc_id_photo_retention_days": 365,
    "payment_slip_retention_days": 1825,
    "kyc_encrypted_id_retention_years": 5,
    "auto_delete_enabled": false,
    "legal_retention_verified": false,
    "policy_note_th": "ค่าชั่วคราวรอการยืนยันระยะเวลาเก็บจากนักบัญชีและสำนักงานเขต/อำเภอ — ปิดระบบลบไฟล์อัตโนมัติไว้ก่อน"
  }'::jsonb,
  NOW()
)
ON CONFLICT (key) DO NOTHING;

COMMIT;

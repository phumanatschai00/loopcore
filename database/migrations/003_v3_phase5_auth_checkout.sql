-- ============================================================================
-- LOOPCORE v3 — Phase 5 Migration 003: Auth Multi-Channel, Guest Checkout,
-- Coupon Rules & LINE Notifications
-- Idempotent PostgreSQL 19 migration
-- ============================================================================

-- 1. Extend `users` for LINE Login, Google Login, Phone OTP & PDPA
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS line_user_id VARCHAR(120),
  ADD COLUMN IF NOT EXISTS google_sub VARCHAR(120),
  ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS line_notify_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pdpa_accepted_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_line_user_id
  ON users (line_user_id) WHERE line_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_sub
  ON users (google_sub) WHERE google_sub IS NOT NULL;

-- 2. Phone OTP Challenges
CREATE TABLE IF NOT EXISTS otp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone VARCHAR(30) NOT NULL,
  code_hash VARCHAR(128) NOT NULL,
  purpose VARCHAR(30) NOT NULL DEFAULT 'login',
  attempts INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_challenges_phone_created
  ON otp_challenges (phone, created_at DESC);

-- 3. Guest Checkout & Shipping Method on `orders`
ALTER TABLE orders
  ALTER COLUMN customer_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS is_guest BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS guest_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS guest_phone VARCHAR(30),
  ADD COLUMN IF NOT EXISTS guest_access_token VARCHAR(64),
  ADD COLUMN IF NOT EXISTS shipping_method VARCHAR(40) NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS pdpa_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_orders_guest_email
  ON orders (guest_email) WHERE is_guest = TRUE;

-- 4. Allow `installment_0` in `payments.payment_method`
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'payments'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%payment_method%'
  LOOP
    EXECUTE format('ALTER TABLE payments DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE payments
  ADD CONSTRAINT payments_payment_method_check CHECK (
    payment_method IN (
      'bank_transfer',
      'promptpay_qr',
      'credit_card_gateway',
      'installment_0',
      'cod',
      'trade_in_credit'
    )
  );

-- 5. Structured Coupon Rules (Section 8.3)
ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS rules JSONB NOT NULL DEFAULT '{}'::jsonb;

UPDATE coupons
SET description = 'ลด 10% สำหรับสมาชิกใหม่ (สูงสุด ฿2,500) ไม่ร่วมกับซีพียูและการ์ดจอมือหนึ่ง',
    rules = '{"new_member_only": true, "exclude_new_categories": ["cpu", "gpu"], "condition_label_th": "ลด 10% สำหรับสมาชิกใหม่ (สูงสุด ฿2,500) ไม่ร่วมกับ CPU และ GPU มือหนึ่ง"}'::jsonb
WHERE code = 'LOOP10';

UPDATE coupons
SET description = 'ลด 500 บาท เมื่อสั่งซื้อครบ ฿5,000 ขึ้นไป',
    rules = '{"condition_label_th": "ลด 500 บาท เมื่อช้อปครบ ฿5,000 ขึ้นไป"}'::jsonb
WHERE code = 'UPGRADE500';

UPDATE coupons
SET description = 'ลด 7% เฉพาะสินค้ามือสอง LOOP Certified (สูงสุด ฿1,800)',
    rules = '{"only_condition_types": ["used_certified"], "condition_label_th": "ลด 7% เฉพาะสินค้ามือสอง LOOP Certified (สูงสุด ฿1,800)"}'::jsonb
WHERE code = 'CERTIFIED7';

-- 6. LINE Notification Delivery Logs
CREATE TABLE IF NOT EXISTS line_notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  line_user_id VARCHAR(120),
  event_type VARCHAR(40) NOT NULL,
  reference_code VARCHAR(60),
  message TEXT NOT NULL,
  delivery_status VARCHAR(30) NOT NULL DEFAULT 'queued',
  provider_response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_line_notif_user_created
  ON line_notification_logs (user_id, created_at DESC);

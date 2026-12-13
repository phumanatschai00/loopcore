-- LOOPCORE v3 — Pricing & Compliance Fixes (Items 6 & 7; Item 5 KYC migration pending approval)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS clearance_consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS clearance_consented_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS clearance_accepted_defects JSONB NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO settings (key, value, updated_at)
VALUES ('checkout_policy', '{"allow_coupon_with_installment_0": false}'::jsonb, NOW())
ON CONFLICT (key) DO NOTHING;

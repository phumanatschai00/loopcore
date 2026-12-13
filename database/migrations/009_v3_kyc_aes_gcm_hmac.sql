-- LOOPCORE v3 — Migration 009: Upgrade Trade-in KYC National ID from unsalted SHA-256
-- to AES-256-GCM (encrypted full ID, AAD = trade_ins.id) + HMAC-SHA256 blind index.
-- Note: Use `npx tsx --env-file=.env.local scripts/run-migration-009-kyc.mjs` to execute
-- with automatic pre-migration backup and HMAC-SHA256(pepper, legacy_sha256) backfill.

ALTER TABLE trade_ins
  ADD COLUMN IF NOT EXISTS kyc_national_id_encrypted TEXT,
  ADD COLUMN IF NOT EXISTS kyc_national_id_hmac VARCHAR(64),
  ADD COLUMN IF NOT EXISTS kyc_crypto_status VARCHAR(24) NOT NULL DEFAULT 'missing';

ALTER TABLE trade_ins DROP CONSTRAINT IF EXISTS trade_ins_kyc_crypto_status_check;
ALTER TABLE trade_ins
  ADD CONSTRAINT trade_ins_kyc_crypto_status_check
  CHECK (kyc_crypto_status IN ('aes_gcm_v1', 'legacy_hmac_only', 'missing'));

CREATE INDEX IF NOT EXISTS idx_trade_ins_kyc_hmac
  ON trade_ins (kyc_national_id_hmac)
  WHERE kyc_national_id_hmac IS NOT NULL;

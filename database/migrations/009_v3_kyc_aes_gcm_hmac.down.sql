-- Rollback for Migration 009: Restore legacy column shape (run via run-migration-009-kyc.mjs --down <backupFile>)
DROP INDEX IF EXISTS idx_trade_ins_kyc_hmac;
ALTER TABLE trade_ins DROP CONSTRAINT IF EXISTS trade_ins_kyc_crypto_status_check;
ALTER TABLE trade_ins
  ADD COLUMN IF NOT EXISTS kyc_national_id_hash VARCHAR(128);
ALTER TABLE trade_ins
  DROP COLUMN IF EXISTS kyc_national_id_encrypted,
  DROP COLUMN IF EXISTS kyc_national_id_hmac,
  DROP COLUMN IF EXISTS kyc_crypto_status;

import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

const DEFAULT_POLICY = {
  kyc_id_photo_retention_days: 365,
  payment_slip_retention_days: 1825,
  kyc_encrypted_id_retention_years: 5,
  auto_delete_enabled: false,
  legal_retention_verified: false,
};

const confirm = process.argv.includes("--confirm");
const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");

function parseUploadRelPath(raw) {
  if (typeof raw !== "string") return null;
  const clean = raw.split("?")[0].split("#")[0].trim();
  const match = /^\/api\/uploads\/([^/]+)\/([^/]+)$/.exec(clean);
  if (!match) return null;
  const bucket = decodeURIComponent(match[1]);
  const file = decodeURIComponent(match[2]);
  if (!bucket || !file || bucket.includes("..") || file.includes("..")) {
    return null;
  }
  return path.join(bucket, file);
}

async function main() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  let exitCode = 0;

  try {
    const settingRes = await pool.query(
      "SELECT value FROM settings WHERE key = 'pdpa_retention_policy' LIMIT 1"
    );
    const rawPolicy = settingRes.rows[0]?.value || {};
    const policy = {
      kyc_id_photo_retention_days:
        Number(rawPolicy.kyc_id_photo_retention_days) ||
        DEFAULT_POLICY.kyc_id_photo_retention_days,
      payment_slip_retention_days:
        Number(rawPolicy.payment_slip_retention_days) ||
        DEFAULT_POLICY.payment_slip_retention_days,
      kyc_encrypted_id_retention_years:
        Number(rawPolicy.kyc_encrypted_id_retention_years) ||
        DEFAULT_POLICY.kyc_encrypted_id_retention_years,
      auto_delete_enabled: rawPolicy.auto_delete_enabled === true,
      legal_retention_verified: rawPolicy.legal_retention_verified === true,
    };

    const kycRes = await pool.query(
      `SELECT id, kyc_id_photo_url
       FROM trade_ins
       WHERE kyc_id_photo_url IS NOT NULL
         AND kyc_photo_purged_at IS NULL
         AND created_at < NOW() - ($1::int * INTERVAL '1 day')`,
      [policy.kyc_id_photo_retention_days]
    );

    const slipRes = await pool.query(
      `SELECT id, slip_image_url
       FROM payments
       WHERE slip_image_url IS NOT NULL
         AND slip_purged_at IS NULL
         AND created_at < NOW() - ($1::int * INTERVAL '1 day')`,
      [policy.payment_slip_retention_days]
    );

    console.log(
      `PDPA retention policy: kyc_id_photo=${policy.kyc_id_photo_retention_days}d, payment_slip=${policy.payment_slip_retention_days}d, encrypted_ledger=${policy.kyc_encrypted_id_retention_years}y`
    );
    console.log(
      `Candidate counts: kyc_id_photos=${kycRes.rowCount}, payment_slips=${slipRes.rowCount}`
    );

    const holdActive =
      policy.auto_delete_enabled !== true ||
      policy.legal_retention_verified !== true;

    if (holdActive) {
      console.log(
        `[PDPA_RETENTION_HOLD] Auto-delete is disabled pending legal & accounting confirmation (auto_delete_enabled=${policy.auto_delete_enabled}, legal_retention_verified=${policy.legal_retention_verified}). Deleted 0 files, mutated 0 DB rows.`
      );
      if (confirm) {
        exitCode = 1;
      }
      return exitCode;
    }

    if (!confirm) {
      console.log(
        "Dry-run complete (pass --confirm to purge eligible expired files)."
      );
      return exitCode;
    }

    let deletedFiles = 0;
    let mutatedRows = 0;

    for (const row of kycRes.rows) {
      const rel = parseUploadRelPath(row.kyc_id_photo_url);
      if (rel) {
        const abs = path.resolve(UPLOAD_ROOT, rel);
        if (abs.startsWith(UPLOAD_ROOT + path.sep) && fs.existsSync(abs)) {
          fs.unlinkSync(abs);
          deletedFiles += 1;
        }
      }
      await pool.query(
        "UPDATE trade_ins SET kyc_photo_purged_at = NOW() WHERE id = $1",
        [row.id]
      );
      mutatedRows += 1;
    }

    for (const row of slipRes.rows) {
      const rel = parseUploadRelPath(row.slip_image_url);
      if (rel) {
        const abs = path.resolve(UPLOAD_ROOT, rel);
        if (abs.startsWith(UPLOAD_ROOT + path.sep) && fs.existsSync(abs)) {
          fs.unlinkSync(abs);
          deletedFiles += 1;
        }
      }
      await pool.query(
        "UPDATE payments SET slip_purged_at = NOW() WHERE id = $1",
        [row.id]
      );
      mutatedRows += 1;
    }

    console.log(
      `PDPA purge complete: deleted ${deletedFiles} files, updated ${mutatedRows} DB rows.`
    );
  } finally {
    await pool.end();
  }

  return exitCode;
}

main()
  .then((code) => {
    if (code !== 0) {
      process.exit(code);
    }
  })
  .catch((err) => {
    console.error("PDPA purge error:", err);
    process.exit(1);
  });

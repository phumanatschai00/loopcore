import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  assertKycCryptoConfig,
  computeKycHmacFromSha256Hex,
} from "../src/lib/kyc-crypto.ts";

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

const BACKUP_DIR = path.resolve(
  process.cwd(),
  process.env.BACKUP_DIR || "./storage/backups"
);

async function runUp() {
  assertKycCryptoConfig();
  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    // 1. Pre-migration full backup of trade_ins
    const preRows = await client.query(
      "SELECT * FROM trade_ins ORDER BY created_at ASC"
    );
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupFile = path.join(BACKUP_DIR, `trade_ins-pre-009-${stamp}.json`);
    fs.writeFileSync(
      backupFile,
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          rowCount: preRows.rows.length,
          rows: preRows.rows,
        },
        null,
        2
      ),
      "utf8"
    );

    const parsedCheck = JSON.parse(fs.readFileSync(backupFile, "utf8"));
    if (
      !fs.existsSync(backupFile) ||
      parsedCheck.rowCount !== preRows.rows.length
    ) {
      throw new Error("Pre-migration backup verification failed");
    }
    console.log(
      `[1/4] Backup verified: ${backupFile} (${preRows.rows.length} rows)`
    );

    // 2. Transactional migration
    await client.query("BEGIN");

    await client.query(`
      ALTER TABLE trade_ins
        ADD COLUMN IF NOT EXISTS kyc_national_id_encrypted TEXT,
        ADD COLUMN IF NOT EXISTS kyc_national_id_hmac VARCHAR(64),
        ADD COLUMN IF NOT EXISTS kyc_crypto_status VARCHAR(24) NOT NULL DEFAULT 'missing'
    `);

    await client.query(
      "ALTER TABLE trade_ins DROP CONSTRAINT IF EXISTS trade_ins_kyc_crypto_status_check"
    );
    await client.query(`
      ALTER TABLE trade_ins
        ADD CONSTRAINT trade_ins_kyc_crypto_status_check
        CHECK (kyc_crypto_status IN ('aes_gcm_v1', 'legacy_hmac_only', 'missing'))
    `);

    const hasLegacyCol = await client.query(`
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'trade_ins'
        AND column_name = 'kyc_national_id_hash'
    `);

    if (hasLegacyCol.rows.length > 0) {
      const locked = await client.query(
        "SELECT id, request_number, kyc_national_id_hash FROM trade_ins FOR UPDATE"
      );

      let legacyCount = 0;
      let missingCount = 0;

      for (const row of locked.rows) {
        const legacyHash = (row.kyc_national_id_hash || "").trim().toLowerCase();
        if (legacyHash) {
          if (!/^[0-9a-f]{64}$/.test(legacyHash)) {
            throw new Error(
              `Invalid legacy SHA-256 hex on ${row.request_number} (${row.id})`
            );
          }
          const hmac = computeKycHmacFromSha256Hex(legacyHash);
          await client.query(
            `UPDATE trade_ins
             SET kyc_national_id_hmac = $1,
                 kyc_national_id_encrypted = NULL,
                 kyc_crypto_status = 'legacy_hmac_only'
             WHERE id = $2`,
            [hmac, row.id]
          );
          legacyCount++;
        } else {
          await client.query(
            `UPDATE trade_ins
             SET kyc_national_id_hmac = NULL,
                 kyc_national_id_encrypted = NULL,
                 kyc_crypto_status = 'missing'
             WHERE id = $1`,
            [row.id]
          );
          missingCount++;
        }
      }

      console.log(
        `[2/4] Backfilled HMAC blind index: legacy_hmac_only=${legacyCount}, missing=${missingCount}`
      );

      await client.query(
        "ALTER TABLE trade_ins DROP COLUMN kyc_national_id_hash"
      );
      console.log("[3/4] Dropped legacy column kyc_national_id_hash");
    } else {
      console.log("[2/4] Legacy column kyc_national_id_hash already dropped");
    }

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_trade_ins_kyc_hmac
        ON trade_ins (kyc_national_id_hmac)
        WHERE kyc_national_id_hmac IS NOT NULL
    `);

    const summary = await client.query(
      `SELECT kyc_crypto_status, COUNT(*)::int AS count
       FROM trade_ins
       GROUP BY kyc_crypto_status
       ORDER BY kyc_crypto_status`
    );

    await client.query("COMMIT");
    console.log("[4/4] Migration 009 committed. Row counts by status:");
    console.table(summary.rows);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

async function runDown(backupFilePath) {
  if (!backupFilePath || !fs.existsSync(backupFilePath)) {
    throw new Error(`Valid backup JSON file required for --down (got: ${backupFilePath})`);
  }
  const backup = JSON.parse(fs.readFileSync(backupFilePath, "utf8"));
  const downSql = fs.readFileSync(
    path.resolve(process.cwd(), "database/migrations/009_v3_kyc_aes_gcm_hmac.down.sql"),
    "utf8"
  );

  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(downSql);
    for (const r of backup.rows || []) {
      await client.query(
        "UPDATE trade_ins SET kyc_national_id_hash = $1 WHERE id = $2",
        [r.kyc_national_id_hash ?? null, r.id]
      );
    }
    await client.query("COMMIT");
    console.log(`Rolled back Migration 009 using ${backupFilePath}`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

const args = process.argv.slice(2);
const downIdx = args.indexOf("--down");
if (downIdx !== -1) {
  runDown(args[downIdx + 1]).catch((err) => {
    console.error(err);
    process.exit(1);
  });
} else {
  runUp().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

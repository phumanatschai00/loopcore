import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

// Guard BEFORE opening Pool: refuse production or non-local DB hosts
if (process.env.NODE_ENV === "production") {
  console.error("ABORT: purge-test-data.mjs must not run with NODE_ENV=production.");
  process.exit(1);
}

let dbHost = "";
try {
  dbHost = new URL(DATABASE_URL).hostname;
} catch {
  console.error("ABORT: Invalid DATABASE_URL.");
  process.exit(1);
}

if (dbHost !== "localhost" && dbHost !== "127.0.0.1") {
  console.error(`ABORT: Refusing to purge non-local database host "${dbHost}".`);
  process.exit(1);
}

const confirm = process.argv.includes("--confirm");
const dryRun = !confirm;
const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");

const PREDICATES = {
  trade_ins: `request_number LIKE 'TI-TEST-%' OR kyc_crypto_status = 'legacy_hmac_only' OR kyc_full_name = 'Legacy Test' OR EXISTS (SELECT 1 FROM trade_in_items ti WHERE ti.trade_in_id = trade_ins.id AND (ti.serial_number LIKE 'SN-TEST-%' OR ti.serial_number LIKE 'SN-TI-%' OR ti.serial_number LIKE 'SN-E2E-%' OR ti.specs_text = 'E2E test unit'))`,
  orders: `order_number LIKE 'LC-TEST-%' OR guest_email LIKE '%@loopcore.local' OR guest_email = 'e2e-new@loopcore.th' OR shipping_address_snapshot->>'recipient_name' IN ('E2E New', 'Member Test')`,
  repairs: `repair_code LIKE 'REP-TEST-%' OR serial_number = 'SN-MB-BIOS-777' OR device_description = 'E2E Mainboard'`,
  warranty_claims: `claim_code LIKE 'LC-TEST-%' OR issue_description IN ('ทดสอบแจ้งเคลมประกันศูนย์อัตโนมัติ', 'E2E test claim tracking')`,
  pc_builds: `build_name = 'E2E PC Builder'`,
  users: `email LIKE 'guest-%@loopcore.local' OR email LIKE 'phone-%@loopcore.local' OR email LIKE 'custb-test-%@loopcore.local'`,
};

function parseUploadUrl(raw) {
  if (typeof raw !== "string") return null;
  const clean = raw.split("?")[0].split("#")[0].trim();
  const match = /^\/api\/uploads\/([^/]+)\/([^/]+)$/.exec(clean);
  if (!match) return null;
  const bucket = decodeURIComponent(match[1]);
  const file = decodeURIComponent(match[2]);
  if (!bucket || !file || bucket.includes("..") || file.includes("..")) return null;
  return `${bucket}/${file}`;
}

function collectUploadRelPaths(value, outSet) {
  if (!value) return;
  if (typeof value === "string") {
    const rel = parseUploadUrl(value);
    if (rel) outSet.add(rel);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectUploadRelPaths(item, outSet);
    return;
  }
  if (typeof value === "object") {
    if (typeof value.url === "string") {
      const rel = parseUploadUrl(value.url);
      if (rel) outSet.add(rel);
    }
  }
}

function listFilesInUploadRoot(rootDir) {
  const results = [];
  if (!fs.existsSync(rootDir)) return results;
  for (const bucketEntry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (!bucketEntry.isDirectory()) continue;
    const bucketDir = path.join(rootDir, bucketEntry.name);
    for (const fileEntry of fs.readdirSync(bucketDir, { withFileTypes: true })) {
      if (!fileEntry.isFile()) continue;
      results.push(`${bucketEntry.name}/${fileEntry.name}`);
    }
  }
  return results.sort();
}

async function run() {
  console.log(`Mode: ${dryRun ? "DRY-RUN (pass --confirm to delete)" : "CONFIRM (deleting matched rows & files)"}`);
  console.log("Selection predicates (non-date):");
  for (const [table, sql] of Object.entries(PREDICATES)) {
    console.log(`  - ${table}: ${sql}`);
  }

  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const delTradeIns = await client.query(
      `SELECT id, request_number, kyc_crypto_status, kyc_id_photo_url
       FROM trade_ins
       WHERE ${PREDICATES.trade_ins}`
    );

    const delOrders = await client.query(
      `SELECT id, order_number
       FROM orders
       WHERE ${PREDICATES.orders}`
    );

    const delRepairs = await client.query(
      `SELECT id, repair_code, photos
       FROM repairs
       WHERE ${PREDICATES.repairs}`
    );

    const delClaims = await client.query(
      `SELECT id, claim_code
       FROM warranty_claims
       WHERE ${PREDICATES.warranty_claims}`
    );

    const delBuilds = await client.query(
      `SELECT id FROM pc_builds WHERE ${PREDICATES.pc_builds}`
    );

    const delUsers = await client.query(
      `SELECT id FROM users WHERE ${PREDICATES.users}`
    );

    const tiIds = delTradeIns.rows.map((r) => r.id);
    const ordIds = delOrders.rows.map((r) => r.id);
    const repIds = delRepairs.rows.map((r) => r.id);
    const clIds = delClaims.rows.map((r) => r.id);

    // Collect referenced /api/uploads/<bucket>/<file> paths from matched rows
    const matchedUploadFiles = new Set();
    for (const row of delTradeIns.rows) {
      collectUploadRelPaths(row.kyc_id_photo_url, matchedUploadFiles);
    }
    for (const row of delRepairs.rows) {
      collectUploadRelPaths(row.photos, matchedUploadFiles);
    }
    if (tiIds.length > 0) {
      const tiItems = await client.query(
        `SELECT photos FROM trade_in_items WHERE trade_in_id = ANY($1::uuid[])`,
        [tiIds]
      );
      for (const row of tiItems.rows) {
        collectUploadRelPaths(row.photos, matchedUploadFiles);
      }
    }
    if (ordIds.length > 0) {
      const pays = await client.query(
        `SELECT slip_image_url FROM payments WHERE order_id = ANY($1::uuid[])`,
        [ordIds]
      );
      for (const row of pays.rows) {
        collectUploadRelPaths(row.slip_image_url, matchedUploadFiles);
      }
    }

    console.log(
      `${dryRun ? "[DRY-RUN] " : ""}Matched rows: trade_ins=${delTradeIns.rows.length}, orders=${delOrders.rows.length}, repairs=${delRepairs.rows.length}, warranty_claims=${delClaims.rows.length}, pc_builds=${delBuilds.rows.length}, users=${delUsers.rows.length}, upload_files=${matchedUploadFiles.size}`
    );

    if (!dryRun) {
      if (ordIds.length > 0) {
        const ordItems = await client.query(
          `SELECT product_id, SUM(quantity)::int AS qty
           FROM order_items
           WHERE order_id = ANY($1::uuid[])
           GROUP BY product_id`,
          [ordIds]
        );
        await client.query(
          `UPDATE inventory_serials
           SET status = 'in_stock', order_id = NULL
           WHERE order_id = ANY($1::uuid[])`,
          [ordIds]
        );
        for (const item of ordItems.rows) {
          await client.query(
            `UPDATE inventory
             SET quantity_on_hand = GREATEST(quantity_on_hand + $1, 5)
             WHERE product_id = $2`,
            [item.qty, item.product_id]
          );
        }
        await client.query("DELETE FROM orders WHERE id = ANY($1::uuid[])", [ordIds]);
      }

      if (tiIds.length > 0) {
        await client.query("DELETE FROM work_status_history WHERE entity_id = ANY($1::uuid[])", [tiIds]);
        await client.query("DELETE FROM trade_ins WHERE id = ANY($1::uuid[])", [tiIds]);
      }

      if (repIds.length > 0) {
        await client.query("DELETE FROM work_status_history WHERE entity_id = ANY($1::uuid[])", [repIds]);
        await client.query("DELETE FROM repairs WHERE id = ANY($1::uuid[])", [repIds]);
      }

      if (clIds.length > 0) {
        await client.query("DELETE FROM work_status_history WHERE entity_id = ANY($1::uuid[])", [clIds]);
        await client.query("DELETE FROM warranty_claims WHERE id = ANY($1::uuid[])", [clIds]);
      }

      await client.query(`DELETE FROM pc_builds WHERE ${PREDICATES.pc_builds}`);
      await client.query(`DELETE FROM users WHERE ${PREDICATES.users}`);
      await client.query(
        "UPDATE customers SET trade_in_credit = 1500 WHERE user_id IN (SELECT id FROM users WHERE email = 'member@loopcore.th')"
      );

      await client.query("COMMIT");

      let deletedFiles = 0;
      for (const rel of matchedUploadFiles) {
        const abs = path.resolve(UPLOAD_ROOT, rel);
        if (!abs.startsWith(UPLOAD_ROOT + path.sep)) continue;
        try {
          fs.unlinkSync(abs);
          deletedFiles++;
        } catch (err) {
          if (err && err.code !== "ENOENT") throw err;
        }
      }
      console.log(`Deleted ${deletedFiles} upload file(s) from ${UPLOAD_ROOT}.`);
    } else {
      await client.query("ROLLBACK");
    }

    // Scan UPLOAD_ROOT vs remaining DB references
    const remainingDbUploads = new Set();
    const [remTi, remTiItems, remPays, remReps] = await Promise.all([
      pool.query("SELECT kyc_id_photo_url FROM trade_ins WHERE kyc_id_photo_url IS NOT NULL"),
      pool.query("SELECT photos FROM trade_in_items WHERE photos IS NOT NULL"),
      pool.query("SELECT slip_image_url FROM payments WHERE slip_image_url IS NOT NULL"),
      pool.query("SELECT photos FROM repairs WHERE photos IS NOT NULL"),
    ]);
    for (const r of remTi.rows) collectUploadRelPaths(r.kyc_id_photo_url, remainingDbUploads);
    for (const r of remTiItems.rows) collectUploadRelPaths(r.photos, remainingDbUploads);
    for (const r of remPays.rows) collectUploadRelPaths(r.slip_image_url, remainingDbUploads);
    for (const r of remReps.rows) collectUploadRelPaths(r.photos, remainingDbUploads);

    const diskFiles = listFilesInUploadRoot(UPLOAD_ROOT);
    const orphanFiles = diskFiles.filter((rel) => !remainingDbUploads.has(rel));
    console.log(`Orphan files in storage/uploads: ${orphanFiles.length}`);
    for (const rel of orphanFiles) {
      console.log(`  - ${rel}`);
    }

    const postStats = await pool.query(
      "SELECT kyc_crypto_status, COUNT(*)::int AS cnt FROM trade_ins GROUP BY 1 ORDER BY 1"
    );
    const tiTestLeft = await pool.query(
      "SELECT COUNT(*)::int AS cnt FROM trade_ins WHERE request_number LIKE 'TI-TEST-%'"
    );
    console.log("Post-purge trade_ins status breakdown:", postStats.rows);
    if (!dryRun) {
      const legacyCount =
        postStats.rows.find((r) => r.kyc_crypto_status === "legacy_hmac_only")?.cnt ?? 0;
      assert.equal(legacyCount, 0, "Expected 0 legacy_hmac_only rows after purge");
      assert.equal(tiTestLeft.rows[0].cnt, 0, "Expected 0 TI-TEST-% rows after purge");
      console.log("Purge verified: legacy_hmac_only = 0, TI-TEST-% = 0.");
    }
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

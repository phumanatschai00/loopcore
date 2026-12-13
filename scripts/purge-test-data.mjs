import assert from "node:assert/strict";
import { Pool } from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

const SEEDED_TRADE_INS = ["TI-20261127-2001", "TI-20261129-2002"];
const SEEDED_ORDERS = [
  "LC-20261124-1001",
  "LC-20261126-1002",
  "LC-20261128-1003",
  "LC-20261129-1004",
];
const SEEDED_REPAIRS = ["REP-20261128-3001", "REP-20261129-3002"];
const SEEDED_CLAIMS = ["LC-20261209-4001"];

const dryRun = process.argv.includes("--dry-run");

async function run() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const delTradeIns = await client.query(
      `SELECT id, request_number, kyc_crypto_status
       FROM trade_ins
       WHERE request_number LIKE 'TI-TEST-%'
          OR kyc_crypto_status = 'legacy_hmac_only'
          OR request_number <> ALL($1::text[])`,
      [SEEDED_TRADE_INS]
    );

    const delOrders = await client.query(
      `SELECT id, order_number
       FROM orders
       WHERE order_number <> ALL($1::text[])`,
      [SEEDED_ORDERS]
    );

    const delRepairs = await client.query(
      `SELECT id, repair_code
       FROM repairs
       WHERE repair_code <> ALL($1::text[])`,
      [SEEDED_REPAIRS]
    );

    const delClaims = await client.query(
      `SELECT id, claim_code
       FROM warranty_claims
       WHERE claim_code <> ALL($1::text[])`,
      [SEEDED_CLAIMS]
    );

    console.log(
      `${dryRun ? "[DRY-RUN] " : ""}Purging test data: trade_ins=${delTradeIns.rows.length}, orders=${delOrders.rows.length}, repairs=${delRepairs.rows.length}, claims=${delClaims.rows.length}`
    );

    if (!dryRun) {
      const tiIds = delTradeIns.rows.map((r) => r.id);
      const ordIds = delOrders.rows.map((r) => r.id);
      const repIds = delRepairs.rows.map((r) => r.id);
      const clIds = delClaims.rows.map((r) => r.id);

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

      await client.query("DELETE FROM pc_builds WHERE build_name = 'E2E PC Builder'");
      await client.query(
        "DELETE FROM users WHERE email LIKE 'guest-%@loopcore.local' OR email LIKE 'phone-%@loopcore.local' OR email LIKE 'custb-test-%@loopcore.local'"
      );
      await client.query(
        "UPDATE customers SET trade_in_credit = 1500 WHERE user_id IN (SELECT id FROM users WHERE email = 'member@loopcore.th')"
      );

      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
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

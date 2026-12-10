import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

const ROOT = process.cwd();
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

// 1. WCAG AA Contrast Ratio check
function luminance(hex) {
  const clean = hex.replace("#", "");
  const rgb = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb.map((c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

async function run() {
  console.log("=== 1. WCAG AA CONTRAST AUDIT ===");
  const pairs = [
    ["--text (#E6EAF2) on --bg (#0B1220)", "#E6EAF2", "#0B1220"],
    ["--text (#E6EAF2) on --surface (#121A2B)", "#E6EAF2", "#121A2B"],
    ["--text-muted (#9AA4B8) on --bg (#0B1220)", "#9AA4B8", "#0B1220"],
    ["--text-muted (#9AA4B8) on --surface (#121A2B)", "#9AA4B8", "#121A2B"],
    ["--accent-foreground (#0B1220) on --accent (#FF6A1A)", "#0B1220", "#FF6A1A"],
    ["--accent-foreground (#0B1220) on --accent-hover (#FF8240)", "#0B1220", "#FF8240"],
  ];
  for (const [label, fg, bg] of pairs) {
    const ratio = contrastRatio(fg, bg);
    console.log(`  ${label}: ${ratio.toFixed(2)}:1`);
    assert(ratio >= 4.5, `${label} failed WCAG AA 4.5:1 (${ratio.toFixed(2)})`);
  }

  console.log("\n=== 2. CODEBASE PLACEHOLDER / DBD GREP ===");
  const forbiddenPatterns = [
    /DBD Registered/i,
    /Tech Hub/i,
    /081-?234-?5678/,
    /02-099-8899/,
    /088-2-99104-5/,
    /0105566099123/,
  ];
  const scanDirs = [path.join(ROOT, "src"), path.join(ROOT, "database", "seed.mjs")];
  const hits = [];

  function scanFile(filePath) {
    const content = fs.readFileSync(filePath, "utf8");
    for (const pat of forbiddenPatterns) {
      if (pat.test(content)) {
        hits.push(`${filePath} matched ${pat}`);
      }
    }
  }

  function walk(target) {
    const stat = fs.statSync(target);
    if (stat.isFile()) {
      scanFile(target);
      return;
    }
    for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
      const full = path.join(target, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|mjs|css)$/.test(entry.name)) scanFile(full);
    }
  }

  for (const d of scanDirs) walk(d);
  assert(hits.length === 0, `Forbidden placeholder/DBD hits found:\n${hits.join("\n")}`);
  console.log("  0 forbidden placeholder/DBD hits in src/ and database/seed.mjs");

  console.log("\n=== 3. LIVE POSTGRESQL PHASE 2 AUDIT ===");
  const pool = new Pool({ connectionString: DATABASE_URL });
  try {
    const prodRes = await pool.query(`
      SELECT p.sku, p.condition_type, p.condition_grade, p.warranty_type, p.warranty_days,
             p.qc_passed, p.requires_consent, p.test_results, p.shipping_meta,
             (SELECT COUNT(*)::int FROM product_images pi WHERE pi.product_id = p.id) AS photo_count
      FROM products p
      WHERE p.is_active = TRUE
    `);
    assert(prodRes.rows.length >= 29, `Expected >=29 products, got ${prodRes.rows.length}`);

    const gradesSeen = new Set();
    for (const row of prodRes.rows) {
      if (row.condition_grade) gradesSeen.add(row.condition_grade);
      assert(row.shipping_meta?.weight_kg > 0, `${row.sku} missing shipping_meta.weight_kg`);
      assert(row.shipping_meta?.dimensions_cm, `${row.sku} missing shipping_meta.dimensions_cm`);
      if (row.condition_type === "used_certified") {
        assert(row.warranty_type === "shop", `${row.sku} used_certified must have warranty_type='shop'`);
        assert(row.qc_passed === true, `${row.sku} must have qc_passed=true`);
        assert(row.test_results?.burn_in_hours === 24, `${row.sku} missing burn_in_hours=24`);
        assert(row.photo_count >= 4, `${row.sku} has only ${row.photo_count} photos (expected >=4)`);
        if (row.condition_grade === "A") assert(row.warranty_days === 90, `${row.sku} Grade A warranty != 90`);
        if (row.condition_grade === "B") assert(row.warranty_days === 60, `${row.sku} Grade B warranty != 60`);
        if (row.condition_grade === "C") assert(row.warranty_days === 30, `${row.sku} Grade C warranty != 30`);
      }
      if (row.condition_type === "clearance") {
        assert(row.condition_grade === "Clearance", `${row.sku} clearance grade != 'Clearance'`);
        assert(row.warranty_type === "none" && row.warranty_days === 0, `${row.sku} clearance must have no shop warranty`);
        assert(row.requires_consent === true, `${row.sku} clearance must have requires_consent=true`);
        assert(row.photo_count >= 4, `${row.sku} clearance has only ${row.photo_count} photos`);
      }
    }
    for (const g of ["A", "B", "C", "Clearance"]) {
      assert(gradesSeen.has(g), `Missing product with grade ${g}`);
    }
    console.log(`  Verified ${prodRes.rows.length} products across all grades (A, B, C, Clearance)`);

    const repRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM repairs WHERE work_status IS NULL");
    const tiRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM trade_ins WHERE work_status IS NULL");
    const wshRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM work_status_history");
    const wcTable = await pool.query("SELECT to_regclass('public.warranty_claims') AS reg");
    assert(repRes.rows[0].cnt === 0, "Found repairs with null work_status");
    assert(tiRes.rows[0].cnt === 0, "Found trade_ins with null work_status");
    assert(wshRes.rows[0].cnt > 0, "work_status_history is empty");
    assert(wcTable.rows[0].reg !== null, "warranty_claims table missing");
    console.log(`  Verified unified work_status & warranty_claims (history rows: ${wshRes.rows[0].cnt})`);

    const setRes = await pool.query("SELECT key, value FROM settings WHERE key IN ('site_identity', 'payment_accounts')");
    const setMap = Object.fromEntries(setRes.rows.map((r) => [r.key, r.value]));
    assert(!JSON.stringify(setMap.site_identity).includes("Tech Hub"), "site_identity still has Tech Hub");
    assert(setMap.site_identity.dbd_registered === false, "dbd_registered should be false");
    assert(setMap.payment_accounts.promptpay_id === "", "payment_accounts.promptpay_id should be cleared");
    assert(setMap.payment_accounts.account_number === "", "payment_accounts.account_number should be cleared");
    console.log("  Verified cleaned settings (site_identity & payment_accounts)");
  } finally {
    await pool.end();
  }

  console.log("\n=== 4. LIVE API CHECK (/api/products & /api/store-config) ===");
  const prodApi = await fetch("http://localhost:3000/api/products?limit=60");
  assert(prodApi.ok, `/api/products returned ${prodApi.status}`);
  const prodJson = await prodApi.json();
  assert(Array.isArray(prodJson.products) && prodJson.products.length >= 29, "API products count < 29");
  for (const p of prodJson.products) {
    assert(!("raw_serial" in p) && !("serial_number" in p), `${p.sku} leaked raw serial`);
    assert(p.warranty && typeof p.warranty.days === "number", `${p.sku} missing warranty object`);
    assert(Array.isArray(p.photos) && p.photos.length >= 1, `${p.sku} missing photos array`);
  }
  const cfgApi = await fetch("http://localhost:3000/api/store-config");
  assert(cfgApi.ok, `/api/store-config returned ${cfgApi.status}`);
  console.log(`  Verified /api/products (${prodJson.products.length} items) & /api/store-config`);

  console.log("\nALL PHASE 0-2 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

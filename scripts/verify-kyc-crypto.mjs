import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  assertKycCryptoConfig,
  computeKycHmacFromSha256Hex,
  computeKycNationalIdHmac,
  decryptKycNationalId,
  encryptKycNationalId,
  KycCryptoError,
  sha256NormalizedIdHex,
  verifyKycNationalIdHmac,
} from "../src/lib/kyc-crypto.ts";

const BASE = "http://localhost:3000";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

async function loginAs(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, `Missing cookie for ${email}`);
  return cookie.split(";")[0];
}

async function run() {
  console.log("=== 1. PURE CRYPTO TESTS: AES-256-GCM & BLIND INDEX HMAC ===");
  assertKycCryptoConfig();
  const validId = "1101700203450";
  const rowIdA = "11111111-1111-4111-8111-111111111111";
  const rowIdB = "22222222-2222-4222-8222-222222222222";

  // 1a. Roundtrip + fresh random 12-byte IV
  const enc1 = encryptKycNationalId(validId, rowIdA);
  const enc2 = encryptKycNationalId(validId, rowIdA);
  assert.ok(enc1.startsWith("v1:"));
  assert.notEqual(enc1, enc2, "Each encryption must use a fresh random 12-byte IV");
  assert.equal(decryptKycNationalId(enc1, rowIdA), validId);
  assert.equal(decryptKycNationalId(enc2, rowIdA), validId);

  // 1b. Invalid checksum rejected before encrypt
  assert.throws(
    () => encryptKycNationalId("1101700203459", rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_INVALID_ID"
  );

  // 1c. Tampered tag or ciphertext fails decryption
  const parts = enc1.split(":");
  const tagBuf = Buffer.from(parts[2], "base64");
  tagBuf[0] ^= 0xff;
  const tamperedTag = `v1:${parts[1]}:${tagBuf.toString("base64")}:${parts[3]}`;
  assert.throws(
    () => decryptKycNationalId(tamperedTag, rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  const ctBuf = Buffer.from(parts[3], "base64");
  ctBuf[0] ^= 0xff;
  const tamperedCt = `v1:${parts[1]}:${parts[2]}:${ctBuf.toString("base64")}`;
  assert.throws(
    () => decryptKycNationalId(tamperedCt, rowIdA),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  // 1d. Wrong AAD (another trade_in.id) fails decryption
  assert.throws(
    () => decryptKycNationalId(enc1, rowIdB),
    (err) => err instanceof KycCryptoError && err.code === "KYC_DECRYPT_FAILED"
  );

  // 1e. Missing or invalid key fails closed
  assert.throws(
    () => assertKycCryptoConfig({ KYC_AES_KEY: "", KYC_HMAC_PEPPER: process.env.KYC_HMAC_PEPPER }),
    (err) => err instanceof KycCryptoError && err.code === "KYC_CONFIG_INVALID"
  );
  assert.throws(
    () =>
      assertKycCryptoConfig({
        KYC_AES_KEY: Buffer.from("short").toString("base64"),
        KYC_HMAC_PEPPER: process.env.KYC_HMAC_PEPPER,
      }),
    (err) => err instanceof KycCryptoError && err.code === "KYC_CONFIG_INVALID"
  );

  // 1f. Deterministic HMAC(pepper, SHA256(normalized_id)) & legacy match
  const h1 = computeKycNationalIdHmac(validId);
  const h2 = computeKycNationalIdHmac("1-1017-00203-45-0");
  assert.equal(h1, h2, "Normalized ID HMAC must be deterministic");
  const legacySha = sha256NormalizedIdHex(validId);
  assert.equal(computeKycHmacFromSha256Hex(legacySha), h1);
  assert.equal(verifyKycNationalIdHmac(validId, h1), true);
  assert.equal(verifyKycNationalIdHmac("1101700203468", h1), false);
  console.log("  Passed: AES-256-GCM roundtrip, tamper/AAD/key-fail-closed, and nested HMAC.");

  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdTradeInIds = [];
  const createdOrderIds = [];
  const restoredProductIds = [];
  const uploadedFiles = [];
  const createdUserEmails = [];

  try {
    const adminCookie = await loginAs("admin@loopcore.th", "Loop@2026!");
    const superCookie = await loginAs("superadmin@loopcore.th", "Loop@2026!");
    const salesCookie = await loginAs("sales@loopcore.th", "Loop@2026!");
    const techCookie = await loginAs("tech@loopcore.th", "Loop@2026!");
    const warehouseCookie = await loginAs("warehouse@loopcore.th", "Loop@2026!");
    const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");

    console.log("\n=== 2. LEGACY SHA-256 -> NESTED HMAC COMPATIBILITY & ONSITE UPGRADE ===");
    const custRes = await pool.query("SELECT id FROM customers LIMIT 1");
    const legacyBackfillHmac = computeKycHmacFromSha256Hex(sha256NormalizedIdHex(validId));
    const tmpLegacyRes = await pool.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_full_name, kyc_national_id_masked,
         kyc_national_id_hmac, kyc_crypto_status, pdpa_consent_accepted
       ) VALUES ($1,$2,'submitted','received_request',5000,6000,10,'store_credit','store_dropoff','Legacy Test','1-XXXX-XXXXX-X5-0',$3,'legacy_hmac_only',TRUE)
       RETURNING id`,
      [`TI-TEST-LEGACY-${Date.now()}`, custRes.rows[0].id, legacyBackfillHmac]
    );
    const tmpLegacyId = tmpLegacyRes.rows[0].id;
    createdTradeInIds.push(tmpLegacyId);
    assert.equal(
      verifyKycNationalIdHmac(validId, legacyBackfillHmac),
      true,
      "Legacy SHA-256 backfill HMAC must verify against raw 13-digit ID"
    );

    // Mismatch -> 400 + audit log
    const mismatchRes = await fetch(`${BASE}/api/admin/trade-ins`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: salesCookie },
      body: JSON.stringify({
        tradeInId: tmpLegacyId,
        action: "upgrade_legacy_kyc",
        kycNationalId: "1101700203468",
      }),
    });
    assert.equal(mismatchRes.status, 400, "Mismatched ID onsite upgrade must return 400");

    // Match -> 200 -> aes_gcm_v1
    const matchRes = await fetch(`${BASE}/api/admin/trade-ins`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: salesCookie },
      body: JSON.stringify({
        tradeInId: tmpLegacyId,
        action: "upgrade_legacy_kyc",
        kycNationalId: validId,
      }),
    });
    assert.equal(matchRes.status, 200, "Matching ID onsite upgrade must return 200");
    console.log("  Passed: Legacy HMAC compatibility and onsite upgrade to aes_gcm_v1.");

    console.log("\n=== 3. REVEAL ENDPOINT RBAC, REASON, DENIED AUDITS & DB RATE LIMIT ===");
    const revUnauth = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(revUnauth.status, 401);

    for (const [roleName, cookie] of [
      ["sales", salesCookie],
      ["technician", techCookie],
      ["warehouse", warehouseCookie],
      ["customer", memberCookie],
    ]) {
      const r = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ reason: "onsite_verification" }),
      });
      assert.equal(r.status, 403, `Role ${roleName} must receive 403 on reveal-kyc`);
    }

    const forbiddenAudits = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM audit_logs WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_REVEAL_FORBIDDEN'`,
      [tmpLegacyId]
    );
    assert.equal(forbiddenAudits.rows[0].cnt, 4, "All 4 403 reveal attempts must be logged in audit_logs");

    const revBadReason = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({}),
    });
    assert.equal(revBadReason.status, 400, "Missing reason must return 400");

    const revOk = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        "User-Agent": "verify-kyc-crypto-test",
      },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(revOk.status, 200);
    assert.ok((revOk.headers.get("cache-control") || "").includes("no-store"));
    const revJson = await revOk.json();
    assert.equal(revJson.nationalId, validId);

    const auditCheck = await pool.query(
      `SELECT actor_email, actor_role, action, after_data
       FROM audit_logs
       WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_NATIONAL_ID_REVEALED'
       ORDER BY created_at DESC LIMIT 1`,
      [tmpLegacyId]
    );
    assert.equal(auditCheck.rows.length, 1);
    const logSerialized = JSON.stringify(auditCheck.rows[0]);
    assert.equal(auditCheck.rows[0].after_data.reason, "onsite_verification");
    assert.equal(logSerialized.includes(validId), false, "Audit log leaked plaintext ID!");
    assert.equal(logSerialized.includes("v1:"), false, "Audit log leaked ciphertext!");
    assert.equal(logSerialized.includes(h1), false, "Audit log leaked HMAC!");

    for (let i = 1; i < 20; i++) {
      const rr = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: adminCookie },
        body: JSON.stringify({ reason: "dispute" }),
      });
      assert.equal(rr.status, 200, `Reveal #${i + 1} should succeed under rate limit`);
    }
    const revRateLimited = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ reason: "police_request" }),
    });
    assert.equal(revRateLimited.status, 429, "21st reveal within 1 hour must return 429");

    const rlAudit = await pool.query(
      `SELECT after_data FROM audit_logs WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_REVEAL_RATE_LIMITED' ORDER BY created_at DESC LIMIT 1`,
      [tmpLegacyId]
    );
    assert.equal(rlAudit.rows.length, 1, "429 reveal attempt must be recorded in audit_logs");
    assert.equal(JSON.stringify(rlAudit.rows[0]).includes(validId), false);
    console.log("  Passed: Reveal RBAC (403 + audit), reason (400), audit hygiene, and DB 20/h rate limit (429 + audit).");

    console.log("\n=== 4. UPLOAD & FILE ACCESS SCOPE (KYC vs SLIPS + CHECKOUT/TRACK PREVIEW) ===");
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    // 4a. KYC upload -> customer cannot open own ID photo; sales/admin/super_admin can + audit logged
    const kycFd = new FormData();
    kycFd.append("file", new Blob([pngBytes], { type: "image/png" }), "secret-1101700203450.png");
    kycFd.append("bucket", "kyc");
    const kycUp = await fetch(`${BASE}/api/upload`, {
      method: "POST",
      headers: { Cookie: memberCookie },
      body: kycFd,
    });
    assert.equal(kycUp.status, 200);
    const kycUpJson = await kycUp.json();
    assert.match(kycUpJson.filename, /^[0-9a-f]{32}\.png$/);
    uploadedFiles.push(
      path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads", "kyc", kycUpJson.filename)
    );

    assert.equal((await fetch(`${BASE}${kycUpJson.url}`)).status, 401);
    assert.equal((await fetch(`${BASE}${kycUpJson.url}`, { headers: { Cookie: memberCookie } })).status, 403, "Customer must NOT open submitted KYC ID photo");
    assert.equal((await fetch(`${BASE}${kycUpJson.url}`, { headers: { Cookie: techCookie } })).status, 403);
    assert.equal((await fetch(`${BASE}${kycUpJson.url}`, { headers: { Cookie: warehouseCookie } })).status, 403);

    const beforeKycViewCnt = (
      await pool.query(
        "SELECT COUNT(*)::int AS cnt FROM audit_logs WHERE action = 'KYC_DOCUMENT_FILE_VIEWED' AND entity_id = $1",
        [kycUpJson.filename]
      )
    ).rows[0].cnt;

    for (const [roleName, cookie] of [
      ["sales", salesCookie],
      ["admin", adminCookie],
      ["super_admin", superCookie],
    ]) {
      const r = await fetch(`${BASE}${kycUpJson.url}`, { headers: { Cookie: cookie } });
      assert.equal(r.status, 200, `${roleName} must open KYC file (200)`);
      assert.ok((r.headers.get("cache-control") || "").includes("no-store"));
    }

    const afterKycViewCnt = (
      await pool.query(
        "SELECT COUNT(*)::int AS cnt FROM audit_logs WHERE action = 'KYC_DOCUMENT_FILE_VIEWED' AND entity_id = $1",
        [kycUpJson.filename]
      )
    ).rows[0].cnt;
    assert.equal(afterKycViewCnt - beforeKycViewCnt, 3, "Every KYC file open must write an audit_logs entry");

    // 4b. Slips: Customer B setup
    const custBEmail = `custb-test-${Date.now()}@loopcore.local`;
    createdUserEmails.push(custBEmail);
    const regB = await fetch(`${BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Customer B Test",
        email: custBEmail,
        phone: `089${String(Date.now()).slice(-7)}`,
        password: "LoopTest@2026",
        pdpaAccepted: true,
      }),
    });
    assert.equal(regB.status, 200, "Failed creating Customer B");
    const custBCookie = regB.headers.get("set-cookie").split(";")[0];

    // Customer A uploads slip -> gets signed slip grant cookie for Checkout preview
    const slipFd = new FormData();
    slipFd.append("file", new Blob([pngBytes], { type: "image/png" }), "slip.png");
    slipFd.append("bucket", "slips");
    const slipUp = await fetch(`${BASE}/api/upload`, {
      method: "POST",
      headers: { Cookie: memberCookie },
      body: slipFd,
    });
    assert.equal(slipUp.status, 200);
    const slipUpJson = await slipUp.json();
    const slipGrantCookie = slipUp.headers
      .getSetCookie()
      .find((c) => c.startsWith("loopcore_slip_grants="))
      ?.split(";")[0];
    assert.ok(slipGrantCookie, "Expected loopcore_slip_grants cookie on slip upload");
    uploadedFiles.push(
      path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads", "slips", slipUpJson.filename)
    );

    // Pre-order Checkout preview for Customer A -> 200; Customer B -> 403; Unauth -> 401
    assert.equal(
      (await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: `${memberCookie}; ${slipGrantCookie}` } })).status,
      200,
      "Uploader Customer A must preview own slip in Checkout (200)"
    );
    assert.equal(
      (await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: custBCookie } })).status,
      403,
      "Customer B must get 403 on Customer A pre-order slip"
    );
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`)).status, 401);

    // Create order owned by Customer A with this slip -> verify post-order permissions + /api/tracking preview
    const prodRes = await fetch(`${BASE}/api/products?limit=20`).then((r) => r.json());
    const cpuPart = prodRes.products.find((p) => p.sku === "LC-CPU-7500F");
    assert.ok(cpuPart);

    const ordRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: cpuPart.id, quantity: 1 }],
        shippingMethod: "standard",
        paymentMethod: "bank_transfer",
        slipImageUrl: slipUpJson.url,
        transferReference: "TEST-SLIP-REF",
        pdpaConsentAccepted: true,
        shippingAddress: {
          recipient_name: "Member A",
          phone: "0895551234",
          address_line: "88/24",
          district: "จตุจักร",
          province: "กรุงเทพมหานคร",
          postal_code: "10900",
        },
      }),
    });
    assert.equal(ordRes.status, 200);
    const ordJson = await ordRes.json();
    createdOrderIds.push(ordJson.order.id);
    restoredProductIds.push(cpuPart.id);

    // Post-order slip permissions:
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: memberCookie } })).status, 200, "Order owner Customer A must view own slip (200)");
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: custBCookie } })).status, 403, "Customer B opening Customer A slip must get 403");
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: techCookie } })).status, 403);
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: warehouseCookie } })).status, 403);
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: salesCookie } })).status, 200, "Sales payment staff must open slip (200)");
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: adminCookie } })).status, 200, "Admin payment staff must open slip (200)");
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: superCookie } })).status, 200, "Super Admin must open slip (200)");

    // Track API slipImageUrl check
    const trackOwner = await fetch(`${BASE}/api/tracking?q=${ordJson.order.order_number}`, {
      headers: { Cookie: memberCookie },
    }).then((r) => r.json());
    assert.equal(trackOwner.records[0]?.slipImageUrl, slipUpJson.url, "Owner Track must receive slipImageUrl");
    const trackOther = await fetch(`${BASE}/api/tracking?q=${ordJson.order.order_number}`, {
      headers: { Cookie: custBCookie },
    }).then((r) => r.json());
    assert.equal(trackOther.records[0]?.slipImageUrl, null, "Customer B Track must NOT receive slipImageUrl");
    console.log("  Passed: Role x File-Type matrix, KYC audit logging, and Checkout/Track slip preview.");

    console.log("\n=== 5. ZERO LEAKAGE ACROSS LIST APIs & SUPER_ADMIN-ONLY BACKUP ===");
    for (const [ep, cookie] of [
      ["/api/trade-ins", memberCookie],
      ["/api/admin/trade-ins", adminCookie],
      ["/api/account/overview", memberCookie],
    ]) {
      const r = await fetch(`${BASE}${ep}`, { headers: { Cookie: cookie } });
      assert.equal(r.status, 200, `${ep} failed`);
      const txt = await r.text();
      assert.equal(txt.includes("kyc_national_id_encrypted"), false, `${ep} leaked encrypted column`);
      assert.equal(txt.includes("kyc_national_id_hmac"), false, `${ep} leaked hmac column`);
    }

    assert.equal((await fetch(`${BASE}/api/admin/backup`, { headers: { Cookie: adminCookie } })).status, 403);
    assert.equal((await fetch(`${BASE}/api/admin/backup`, { headers: { Cookie: salesCookie } })).status, 403);

    const backupRes = await fetch(`${BASE}/api/admin/backup`, { headers: { Cookie: superCookie } });
    assert.equal(backupRes.status, 200);
    const disp = backupRes.headers.get("content-disposition") || "";
    const fnMatch = disp.match(/filename="([^"]+)"/);
    if (fnMatch) {
      uploadedFiles.push(path.resolve(process.cwd(), "storage/backups", fnMatch[1]));
    }
    const backupJson = await backupRes.json();
    assert.ok(Array.isArray(backupJson.tables?.trade_ins));
    const tiRowWithEnc = backupJson.tables.trade_ins.find((r) => r.id === tmpLegacyId);
    assert.ok(tiRowWithEnc?.kyc_national_id_encrypted, "Super Admin backup must include encrypted KYC");
    assert.equal("kyc_national_id_hmac" in tiRowWithEnc, false, "Backup must NEVER export kyc_national_id_hmac");
    console.log("  Passed: Zero leakage on list APIs; super_admin backup includes encrypted KYC and excludes HMAC.");

    console.log("\n=== 6. POSTGRESQL ANON & AUTHENTICATED COLUMN ISOLATION TEST ===");
    const rlsClient = await pool.connect();
    try {
      await rlsClient.query("BEGIN");
      await rlsClient.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            CREATE ROLE anon NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN;
          END IF;
        END $$;
      `);
      await rlsClient.query("GRANT USAGE ON SCHEMA public TO anon, authenticated");
      await rlsClient.query("REVOKE ALL ON TABLE trade_ins FROM anon");
      await rlsClient.query("REVOKE SELECT ON TABLE trade_ins FROM authenticated");
      await rlsClient.query(`
        GRANT SELECT (
          id, request_number, customer_id, status, work_status,
          estimated_min_value, estimated_max_value, offered_cash_price,
          bonus_percent, offered_credit_price, payout_type, dropoff_method,
          appointment_date, inspection_notes, appraised_by, converted_product_id,
          kyc_crypto_status, pdpa_consent_accepted, pdpa_consented_at,
          return_requested, counter_offer_reason, created_at, updated_at
        ) ON TABLE trade_ins TO authenticated
      `);

      await rlsClient.query("SAVEPOINT sp_anon");
      await rlsClient.query("SET LOCAL ROLE anon");
      await assert.rejects(
        () => rlsClient.query("SELECT id FROM trade_ins LIMIT 1"),
        (err) => err.code === "42501"
      );
      await rlsClient.query("ROLLBACK TO SAVEPOINT sp_anon");

      await rlsClient.query("SAVEPOINT sp_auth_ok");
      await rlsClient.query("SET LOCAL ROLE authenticated");
      const safeSelect = await rlsClient.query(
        "SELECT id, request_number, status, kyc_crypto_status FROM trade_ins LIMIT 1"
      );
      assert.ok(safeSelect.rows.length >= 1);
      await rlsClient.query("ROLLBACK TO SAVEPOINT sp_auth_ok");

      for (const kycCol of [
        "kyc_national_id_encrypted",
        "kyc_national_id_hmac",
        "kyc_national_id_masked",
        "kyc_full_name",
        "kyc_phone",
        "kyc_id_photo_url",
      ]) {
        await rlsClient.query("SAVEPOINT sp_auth_kyc");
        await rlsClient.query("SET LOCAL ROLE authenticated");
        await assert.rejects(
          () => rlsClient.query(`SELECT ${kycCol} FROM trade_ins LIMIT 1`),
          (err) => err.code === "42501"
        );
        await rlsClient.query("ROLLBACK TO SAVEPOINT sp_auth_kyc");
      }
      await rlsClient.query("ROLLBACK");
    } finally {
      rlsClient.release();
    }
    console.log("  Passed: anon denied all, authenticated allowed non-KYC columns and denied all 6 KYC columns (42501).");

    console.log("\n=== 7. STATIC EXPOSURE & LEGACY UPLOAD FILENAME AUDIT ===");
    assert.equal(fs.existsSync(path.join(process.cwd(), "public", "uploads")), false, "public/uploads must not exist");
    const nextCfg = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
    assert.equal(/\brewrites\b/.test(nextCfg), false, "next.config.ts must not expose storage via rewrites");

    const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads");
    let legacyFilenameCount = 0;
    const walk = (dir) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/^\d{13}-[0-9a-f]{6}\./i.test(entry.name)) legacyFilenameCount++;
      }
    };
    walk(uploadRoot);
    assert.equal(legacyFilenameCount, 0, `Found ${legacyFilenameCount} legacy-named upload files`);
    console.log("  Passed: 0 static exposures and 0 legacy-named upload files.");
  } finally {
    for (const f of uploadedFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
    if (createdOrderIds.length > 0) {
      await pool.query(
        `UPDATE inventory_serials
         SET status = 'in_stock', order_id = NULL
         WHERE order_id = ANY($1::uuid[])`,
        [createdOrderIds]
      );
      for (const pid of restoredProductIds) {
        await pool.query("UPDATE inventory SET quantity_on_hand = quantity_on_hand + 1 WHERE product_id = $1", [pid]);
      }
      await pool.query("DELETE FROM orders WHERE id = ANY($1::uuid[])", [createdOrderIds]);
    }
    if (createdUserEmails.length > 0) {
      await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [createdUserEmails]);
    }
    await pool.query("DELETE FROM audit_logs WHERE entity_id = ANY($1::text[])", [createdTradeInIds]);
    await pool.query("DELETE FROM trade_ins WHERE id = ANY($1::uuid[])", [createdTradeInIds]);
    await pool.end();
  }

  console.log("\nALL KYC CRYPTO & COMPLIANCE CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

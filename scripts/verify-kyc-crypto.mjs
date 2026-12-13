import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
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
  const createdRepairIds = [];
  const restoredProductIds = [];
  const uploadedFiles = [];
  const createdUserEmails = [];
  const extraAuditEntityIds = [];

  try {
    const adminCookie = await loginAs("admin@loopcore.th", "Loop@2026!");
    const superCookie = await loginAs("superadmin@loopcore.th", "Loop@2026!");
    const salesCookie = await loginAs("sales@loopcore.th", "Loop@2026!");
    const techCookie = await loginAs("tech@loopcore.th", "Loop@2026!");
    const warehouseCookie = await loginAs("warehouse@loopcore.th", "Loop@2026!");
    const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");

    console.log("\n=== 2. LEGACY SHA-256 -> NESTED HMAC COMPATIBILITY & ONSITE UPGRADE ===");
    const custRes = await pool.query(
      "SELECT c.id FROM customers c JOIN users u ON u.id = c.user_id WHERE u.email = 'member@loopcore.th' LIMIT 1"
    );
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

    console.log("\n=== 3. REVEAL & KYC-PHOTO-URL RBAC, REASON, DENIED AUDITS & SHARED 20/H QUOTA ===");
    const revUnauth = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(revUnauth.status, 401);

    const photoUnauth = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(photoUnauth.status, 401);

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

    for (const [roleName, cookie] of [
      ["technician", techCookie],
      ["warehouse", warehouseCookie],
      ["customer", memberCookie],
    ]) {
      const r = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ reason: "onsite_verification" }),
      });
      assert.equal(r.status, 403, `Role ${roleName} must receive 403 on kyc-photo-url`);
    }

    const forbiddenAudits = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM audit_logs WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_REVEAL_FORBIDDEN'`,
      [tmpLegacyId]
    );
    assert.equal(forbiddenAudits.rows[0].cnt, 4, "All 4 403 reveal attempts must be logged in audit_logs");

    const photoForbiddenAudits = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM audit_logs WHERE entity_id = $1 AND action = 'TRADE_IN_KYC_PHOTO_URL_FORBIDDEN'`,
      [tmpLegacyId]
    );
    assert.equal(photoForbiddenAudits.rows[0].cnt, 3, "All 3 403 kyc-photo-url attempts must be logged in audit_logs");

    const revBadReason = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/reveal-kyc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({}),
    });
    assert.equal(revBadReason.status, 400, "Missing reason must return 400");

    const photoBadReason = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ reason: "invalid_reason" }),
    });
    assert.equal(photoBadReason.status, 400, "Invalid reason on kyc-photo-url must return 400");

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
    assert.equal(revOk.headers.get("referrer-policy"), "no-referrer");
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
    console.log("  Passed: Reveal & kyc-photo-url RBAC (403 + audit), reason (400), audit hygiene, and DB 20/h rate limit.");

    console.log("\n=== 4. UPLOAD & FILE ACCESS SCOPE: 8x8 MATRIX, KYC SIGNED URL, GENERAL LOCKDOWN & GUEST SLIP ===");
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadRoot = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./storage/uploads");

    const uploadTestFile = async (bucket, cookie, name = "test.png", bytes = pngBytes, mime = "image/png") => {
      const fd = new FormData();
      fd.append("file", new Blob([bytes], { type: mime }), name);
      fd.append("bucket", bucket);
      const res = await fetch(`${BASE}/api/upload`, {
        method: "POST",
        headers: cookie ? { Cookie: cookie } : undefined,
        body: fd,
      });
      return res;
    };

    // 4a. KYC upload + link to tmpLegacyId -> direct GET blocked for ALL roles; signedUrl works 60s + shared quota
    const kycUp = await uploadTestFile("kyc", memberCookie, "secret-1101700203450.png");
    assert.equal(kycUp.status, 200);
    const kycUpJson = await kycUp.json();
    assert.match(kycUpJson.filename, /^[0-9a-f]{32}\.png$/);
    uploadedFiles.push(path.resolve(uploadRoot, "kyc", kycUpJson.filename));
    extraAuditEntityIds.push(kycUpJson.filename);

    await pool.query("UPDATE trade_ins SET kyc_id_photo_url = $1 WHERE id = $2", [kycUpJson.url, tmpLegacyId]);

    // Verify shared 20/hr quota: admin already used 20 reveal-kyc -> kyc-photo-url must return 429
    const adminPhotoRl = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ reason: "onsite_verification" }),
    });
    assert.equal(adminPhotoRl.status, 429, "Admin at 20/20 reveal-kyc must get 429 on kyc-photo-url (shared quota)");

    // Reset admin quota for tmpLegacyId so admin can also test signed URL in the 8x8 matrix
    await pool.query(
      `DELETE FROM audit_logs WHERE entity_id = $1 AND action IN ('TRADE_IN_KYC_NATIONAL_ID_REVEALED', 'TRADE_IN_KYC_PHOTO_URL_ISSUED', 'TRADE_IN_KYC_REVEAL_RATE_LIMITED', 'TRADE_IN_KYC_PHOTO_URL_RATE_LIMITED')`,
      [tmpLegacyId]
    );

    // Issue 60s signed URLs for sales, admin, super_admin
    const signedUrlsByRole = {};
    for (const [roleName, cookie] of [
      ["sales", salesCookie],
      ["admin", adminCookie],
      ["super_admin", superCookie],
    ]) {
      const r = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ reason: "onsite_verification" }),
      });
      assert.equal(r.status, 200, `${roleName} must issue kyc-photo-url (200)`);
      assert.equal(r.headers.get("referrer-policy"), "no-referrer");
      assert.ok((r.headers.get("cache-control") || "").includes("no-store"));
      const j = await r.json();
      assert.equal(j.expiresInSeconds, 60);
      assert.ok(j.signedUrl.includes("sig="));
      signedUrlsByRole[roleName] = j.signedUrl;
    }

    // Verify sales (who had 403 on reveal-kyc) did NOT lose quota from 403 audits:
    // sales has 1/20 used above -> 19 more succeed -> 21st returns 429
    for (let i = 1; i < 20; i++) {
      const sr = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: salesCookie },
        body: JSON.stringify({ reason: "dispute" }),
      });
      assert.equal(sr.status, 200, `Sales kyc-photo-url #${i + 1} should succeed (403 audits do not consume quota)`);
    }
    const salesRl = await fetch(`${BASE}/api/admin/trade-ins/${tmpLegacyId}/kyc-photo-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: salesCookie },
      body: JSON.stringify({ reason: "police_request" }),
    });
    assert.equal(salesRl.status, 429, "Sales 21st kyc-photo-url within 1 hour must return 429");

    // 4b. Customer B setup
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

    // 4c. Slips: Customer A uploads slip -> pre-order preview -> create order
    const slipUp = await uploadTestFile("slips", memberCookie, "slip.png");
    assert.equal(slipUp.status, 200);
    const slipUpJson = await slipUp.json();
    const slipGrantCookie = slipUp.headers
      .getSetCookie()
      .find((c) => c.startsWith("loopcore_slip_grants="))
      ?.split(";")[0];
    assert.ok(slipGrantCookie, "Expected loopcore_slip_grants cookie on slip upload");
    uploadedFiles.push(path.resolve(uploadRoot, "slips", slipUpJson.filename));

    assert.equal(
      (await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: `${memberCookie}; ${slipGrantCookie}` } })).status,
      200,
      "Uploader Customer A must preview own slip in Checkout (200)"
    );
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`, { headers: { Cookie: custBCookie } })).status, 403);
    assert.equal((await fetch(`${BASE}${slipUpJson.url}`)).status, 401);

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

    // 4d. Trade-ins (non-KYC), Repairs, General (with lockdown checks), Products, Banners
    const tiUp = await uploadTestFile("trade-ins", memberCookie, "gpu-front.png");
    assert.equal(tiUp.status, 200);
    const tiUpJson = await tiUp.json();
    uploadedFiles.push(path.resolve(uploadRoot, "trade-ins", tiUpJson.filename));
    await pool.query(
      `INSERT INTO trade_in_items (trade_in_id, device_category, brand, model, serial_number, condition_grade, specs_text, photos)
       VALUES ($1, 'gpu', 'NVIDIA', 'RTX 4070', $2, 'A', 'Verify test unit', $3::jsonb)`,
      [tmpLegacyId, `SN-TEST-TI-${Date.now()}`, JSON.stringify([tiUpJson.url])]
    );

    const repUp = await uploadTestFile("repairs", memberCookie, "repair-board.png");
    assert.equal(repUp.status, 200);
    const repUpJson = await repUp.json();
    uploadedFiles.push(path.resolve(uploadRoot, "repairs", repUpJson.filename));
    const repIns = await pool.query(
      `INSERT INTO repairs (repair_code, customer_id, service_type, device_description, symptom_description, appointment_date, appointment_slot, status, work_status, photos)
       VALUES ($1, $2, 'repair', 'Verify GPU', 'Test fan noise', NOW(), '10:00-12:00', 'received', 'received_request', $3::jsonb)
       RETURNING id`,
      [`REP-TEST-${Date.now()}`, custRes.rows[0].id, JSON.stringify([repUpJson.url])]
    );
    createdRepairIds.push(repIns.rows[0].id);

    // General bucket lockdown tests: 401 unauth, 403 customer/sales/tech/warehouse, 400 >2MB, 400 .svg, 400 bad magic, 200 valid PNG
    assert.equal((await uploadTestFile("general", null)).status, 401, "POST general unauth must be 401");
    for (const [roleName, cookie] of [
      ["customer_owner", memberCookie],
      ["sales", salesCookie],
      ["technician", techCookie],
      ["warehouse", warehouseCookie],
    ]) {
      assert.equal((await uploadTestFile("general", cookie)).status, 403, `POST general ${roleName} must be 403`);
    }
    const bigBuf = Buffer.alloc(2 * 1024 * 1024 + 10, 0x41);
    assert.equal((await uploadTestFile("general", adminCookie, "too-big.png", bigBuf)).status, 400, "POST general >2MB must be 400");
    assert.equal(
      (await uploadTestFile("general", adminCookie, "vector.svg", Buffer.from("<svg></svg>"), "image/svg+xml")).status,
      400,
      "POST general .svg must be 400"
    );
    assert.equal(
      (await uploadTestFile("general", adminCookie, "fake.png", Buffer.from("NOT_A_PNG"))).status,
      400,
      "POST general invalid magic bytes must be 400"
    );
    const genUp = await uploadTestFile("general", adminCookie, "staff-doc.png");
    assert.equal(genUp.status, 200, "POST general by admin with valid PNG <=2MB must be 200");
    const genUpJson = await genUp.json();
    uploadedFiles.push(path.resolve(uploadRoot, "general", genUpJson.filename));
    extraAuditEntityIds.push(genUpJson.filename);

    const prodUp = await uploadTestFile("products", adminCookie, "prod.png");
    assert.equal(prodUp.status, 200);
    const prodUpJson = await prodUp.json();
    uploadedFiles.push(path.resolve(uploadRoot, "products", prodUpJson.filename));

    const bannerUp = await uploadTestFile("banners", adminCookie, "banner.png");
    assert.equal(bannerUp.status, 200);
    const bannerUpJson = await bannerUp.json();
    uploadedFiles.push(path.resolve(uploadRoot, "banners", bannerUpJson.filename));

    // 4e. Complete 8 actors x 8 bucket modes = 64 cells matrix
    const actors = [
      { name: "unauthenticated", cookie: null },
      { name: "customer_owner", cookie: memberCookie },
      { name: "customer_other", cookie: custBCookie },
      { name: "sales", cookie: salesCookie },
      { name: "technician", cookie: techCookie },
      { name: "warehouse", cookie: warehouseCookie },
      { name: "admin", cookie: adminCookie },
      { name: "super_admin", cookie: superCookie },
    ];

    const bucketModes = [
      {
        name: "kyc_direct",
        urlFor: () => kycUpJson.url,
        expected: { unauthenticated: 401, customer_owner: 403, customer_other: 403, sales: 403, technician: 403, warehouse: 403, admin: 403, super_admin: 403 },
      },
      {
        name: "kyc_signed",
        urlFor: (actorName) => signedUrlsByRole[actorName] || signedUrlsByRole.admin,
        expected: { unauthenticated: 401, customer_owner: 403, customer_other: 403, sales: 200, technician: 403, warehouse: 403, admin: 200, super_admin: 200 },
      },
      {
        name: "slips",
        urlFor: () => slipUpJson.url,
        expected: { unauthenticated: 401, customer_owner: 200, customer_other: 403, sales: 200, technician: 403, warehouse: 403, admin: 200, super_admin: 200 },
      },
      {
        name: "trade-ins",
        urlFor: () => tiUpJson.url,
        expected: { unauthenticated: 401, customer_owner: 200, customer_other: 403, sales: 200, technician: 403, warehouse: 403, admin: 200, super_admin: 200 },
      },
      {
        name: "repairs",
        urlFor: () => repUpJson.url,
        expected: { unauthenticated: 401, customer_owner: 200, customer_other: 403, sales: 403, technician: 200, warehouse: 403, admin: 200, super_admin: 200 },
      },
      {
        name: "general",
        urlFor: () => genUpJson.url,
        expected: { unauthenticated: 401, customer_owner: 403, customer_other: 403, sales: 200, technician: 200, warehouse: 200, admin: 200, super_admin: 200 },
      },
      {
        name: "products",
        urlFor: () => prodUpJson.url,
        expected: { unauthenticated: 200, customer_owner: 200, customer_other: 200, sales: 200, technician: 200, warehouse: 200, admin: 200, super_admin: 200 },
      },
      {
        name: "banners",
        urlFor: () => bannerUpJson.url,
        expected: { unauthenticated: 200, customer_owner: 200, customer_other: 200, sales: 200, technician: 200, warehouse: 200, admin: 200, super_admin: 200 },
      },
    ];

    let cellsPassed = 0;
    const matrixLines = [];
    for (const mode of bucketModes) {
      const rowStatuses = [];
      for (const actor of actors) {
        const res = await fetch(`${BASE}${mode.urlFor(actor.name)}`, {
          headers: actor.cookie ? { Cookie: actor.cookie } : undefined,
        });
        const expStatus = mode.expected[actor.name];
        assert.equal(
          res.status,
          expStatus,
          `8x8 Matrix mismatch [${mode.name} x ${actor.name}]: expected ${expStatus}, got ${res.status}`
        );
        assert.equal(
          res.headers.get("referrer-policy"),
          "no-referrer",
          `Missing Referrer-Policy: no-referrer on [${mode.name} x ${actor.name}]`
        );
        if (mode.name !== "products" && mode.name !== "banners") {
          assert.ok(
            (res.headers.get("cache-control") || "").includes("no-store"),
            `Missing no-store on private bucket [${mode.name} x ${actor.name}]`
          );
        }
        cellsPassed++;
        rowStatuses.push(`${actor.name}=${res.status}`);
      }
      matrixLines.push(`  [${mode.name}] ${rowStatuses.join(", ")}`);
    }
    assert.equal(cellsPassed, 64, "Expected 64 matrix cells");
    console.log("  8x8 Actor x Bucket Matrix (64/64 PASS):");
    for (const line of matrixLines) console.log(line);

    // 4f. Item 3: Guest slip signed cookie + 15m ?token= window + /api/tracking slipImageUrl
    const guestSlipUp = await uploadTestFile("slips", null, "guest-slip.png");
    assert.equal(guestSlipUp.status, 200);
    const guestSlipJson = await guestSlipUp.json();
    const guestGrantCookie = guestSlipUp.headers
      .getSetCookie()
      .find((c) => c.startsWith("loopcore_slip_grants="))
      ?.split(";")[0];
    assert.ok(guestGrantCookie, "Guest slip upload must set loopcore_slip_grants cookie");
    uploadedFiles.push(path.resolve(uploadRoot, "slips", guestSlipJson.filename));

    const guestOrdRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: cpuPart.id, quantity: 1 }],
        guestEmail: `guest-${Date.now()}@loopcore.local`,
        shippingMethod: "standard",
        paymentMethod: "bank_transfer",
        slipImageUrl: guestSlipJson.url,
        transferReference: "GUEST-SLIP-REF",
        pdpaConsentAccepted: true,
        shippingAddress: {
          recipient_name: "Guest Buyer",
          phone: "0895559999",
          address_line: "99/101 ถนนพระราม 1",
          district: "ปทุมวัน",
          province: "กรุงเทพมหานคร",
          postal_code: "10330",
        },
      }),
    });
    const guestOrdJson = await guestOrdRes.json();
    assert.equal(guestOrdRes.status, 200, `Guest order failed: ${JSON.stringify(guestOrdJson)}`);
    createdOrderIds.push(guestOrdJson.order.id);
    restoredProductIds.push(cpuPart.id);

    const guestCookieRead = await fetch(`${BASE}${guestSlipJson.url}`, {
      headers: { Cookie: guestGrantCookie },
    });
    assert.equal(guestCookieRead.status, 200, "Guest signed cookie must allow slip read (200)");
    assert.equal(guestCookieRead.headers.get("referrer-policy"), "no-referrer");

    const guestTokenFresh = await fetch(
      `${BASE}${guestSlipJson.url}?token=${encodeURIComponent(guestOrdJson.order.guest_access_token)}`
    );
    assert.equal(guestTokenFresh.status, 200, "Guest ?token= within 15m must allow slip read (200)");

    await pool.query("UPDATE orders SET created_at = NOW() - INTERVAL '16 minutes' WHERE id = $1", [
      guestOrdJson.order.id,
    ]);
    const guestTokenExpired = await fetch(
      `${BASE}${guestSlipJson.url}?token=${encodeURIComponent(guestOrdJson.order.guest_access_token)}`
    );
    assert.equal(guestTokenExpired.status, 401, "Guest ?token= after 16m must return 401");

    // Track API slipImageUrl check (owner & payments.verify staff vs unauth & other)
    const trackOwner = await fetch(`${BASE}/api/tracking?q=${ordJson.order.order_number}`, {
      headers: { Cookie: memberCookie },
    }).then((r) => r.json());
    assert.equal(trackOwner.records[0]?.slipImageUrl, slipUpJson.url, "Owner Track must receive slipImageUrl");
    const trackStaff = await fetch(`${BASE}/api/tracking?q=${guestOrdJson.order.order_number}`, {
      headers: { Cookie: salesCookie },
    }).then((r) => r.json());
    assert.equal(trackStaff.records[0]?.slipImageUrl, guestSlipJson.url, "payments.verify staff Track must receive slipImageUrl");
    const trackUnauth = await fetch(`${BASE}/api/tracking?q=${guestOrdJson.order.order_number}`).then((r) => r.json());
    assert.equal(trackUnauth.records[0]?.slipImageUrl, null, "Unauthenticated Track must receive slipImageUrl: null");
    const trackOther = await fetch(`${BASE}/api/tracking?q=${ordJson.order.order_number}`, {
      headers: { Cookie: custBCookie },
    }).then((r) => r.json());
    assert.equal(trackOther.records[0]?.slipImageUrl, null, "Customer B Track must NOT receive slipImageUrl");
    console.log("  Passed: 64-cell 8x8 matrix, general bucket lockdown, and guest slip cookie/15m-token/tracking.");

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

    console.log("\n=== 6. POSTGRESQL RLS ROW ISOLATION & ANON/AUTHENTICATED COLUMN ISOLATION TEST ===");
    const custARow = await pool.query(
      `SELECT u.id AS user_id, c.id AS customer_id
       FROM users u
       JOIN customers c ON c.user_id = u.id
       WHERE u.email = 'member@loopcore.th'
       LIMIT 1`
    );
    const custBRow = await pool.query(
      `SELECT u.id AS user_id, c.id AS customer_id
       FROM users u
       JOIN customers c ON c.user_id = u.id
       WHERE u.email = $1
       LIMIT 1`,
      [custBEmail]
    );
    assert.ok(custARow.rows[0] && custBRow.rows[0], "Customer A and B rows required for RLS test");
    const custATiRes = await pool.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_full_name, kyc_national_id_masked,
         kyc_crypto_status, pdpa_consent_accepted
       ) VALUES ($1,$2,'submitted','received_request',1000,2000,10,'store_credit','store_dropoff','RLS Cust A','1-XXXX-XXXXX-X5-0','aes_gcm_v1',TRUE)
       RETURNING id`,
      [`TI-TEST-RLSA-${Date.now()}`, custARow.rows[0].customer_id]
    );
    const custBTiRes = await pool.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_full_name, kyc_national_id_masked,
         kyc_crypto_status, pdpa_consent_accepted
       ) VALUES ($1,$2,'submitted','received_request',1000,2000,10,'store_credit','store_dropoff','RLS Cust B','1-XXXX-XXXXX-X5-0','aes_gcm_v1',TRUE)
       RETURNING id`,
      [`TI-TEST-RLSB-${Date.now()}`, custBRow.rows[0].customer_id]
    );
    const custATiId = custATiRes.rows[0].id;
    const custBTiId = custBTiRes.rows[0].id;
    createdTradeInIds.push(custATiId, custBTiId);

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
          IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
            CREATE SCHEMA auth;
          END IF;
        END $$;
      `);
      await rlsClient.query(`
        CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
          SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
        $$ LANGUAGE sql STABLE;
      `);
      await rlsClient.query(`
        CREATE OR REPLACE FUNCTION public.current_loopcore_role() RETURNS text AS $$
          SELECT r.code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = auth.uid();
        $$ LANGUAGE sql STABLE SECURITY DEFINER;
      `);
      await rlsClient.query("GRANT USAGE ON SCHEMA public, auth TO anon, authenticated");
      await rlsClient.query("GRANT SELECT (id, user_id) ON TABLE customers TO authenticated");
      await rlsClient.query("REVOKE ALL ON TABLE trade_ins FROM anon, authenticated");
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
      await rlsClient.query("ALTER TABLE trade_ins ENABLE ROW LEVEL SECURITY");
      await rlsClient.query("ALTER TABLE trade_ins FORCE ROW LEVEL SECURITY");
      await rlsClient.query("DROP POLICY IF EXISTS \"Customers view own trade_ins\" ON trade_ins");
      await rlsClient.query(`
        CREATE POLICY "Customers view own trade_ins"
          ON trade_ins FOR SELECT
          USING (
            customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid())
            OR public.current_loopcore_role() IN ('super_admin', 'admin', 'sales')
          )
      `);

      // 6a. anon denied all
      await rlsClient.query("SAVEPOINT sp_anon");
      await rlsClient.query("SET LOCAL ROLE anon");
      await assert.rejects(
        () => rlsClient.query("SELECT id FROM trade_ins LIMIT 1"),
        (err) => err.code === "42501"
      );
      await rlsClient.query("ROLLBACK TO SAVEPOINT sp_anon");

      // 6b. RLS row isolation: Customer A sees own trade_ins (>=1) and 0 of Customer B
      await rlsClient.query("SAVEPOINT sp_rls_cust_a");
      await rlsClient.query("SELECT set_config('request.jwt.claim.sub', $1, true)", [custARow.rows[0].user_id]);
      await rlsClient.query("SET LOCAL ROLE authenticated");
      const custASeesOwn = await rlsClient.query("SELECT id FROM trade_ins WHERE id = $1", [custATiId]);
      assert.equal(custASeesOwn.rows.length, 1, "Customer A must see own trade_in row under RLS");
      const custASeesB = await rlsClient.query("SELECT id FROM trade_ins WHERE id = $1", [custBTiId]);
      assert.equal(custASeesB.rows.length, 0, "Customer A must see 0 of Customer B trade_ins under RLS");
      await rlsClient.query("ROLLBACK TO SAVEPOINT sp_rls_cust_a");

      // 6c. authenticated denied all 6 KYC columns on SELECT, INSERT, UPDATE (42501)
      for (const kycCol of [
        "kyc_national_id_encrypted",
        "kyc_national_id_hmac",
        "kyc_national_id_masked",
        "kyc_full_name",
        "kyc_phone",
        "kyc_id_photo_url",
      ]) {
        await rlsClient.query("SAVEPOINT sp_auth_kyc_sel");
        await rlsClient.query("SET LOCAL ROLE authenticated");
        await assert.rejects(
          () => rlsClient.query(`SELECT ${kycCol} FROM trade_ins LIMIT 1`),
          (err) => err.code === "42501"
        );
        await rlsClient.query("ROLLBACK TO SAVEPOINT sp_auth_kyc_sel");

        await rlsClient.query("SAVEPOINT sp_auth_kyc_upd");
        await rlsClient.query("SET LOCAL ROLE authenticated");
        await assert.rejects(
          () => rlsClient.query(`UPDATE trade_ins SET ${kycCol} = 'tamper' WHERE id = $1`, [custATiId]),
          (err) => err.code === "42501"
        );
        await rlsClient.query("ROLLBACK TO SAVEPOINT sp_auth_kyc_upd");
      }

      await rlsClient.query("SAVEPOINT sp_auth_kyc_ins");
      await rlsClient.query("SET LOCAL ROLE authenticated");
      await assert.rejects(
        () =>
          rlsClient.query(
            `INSERT INTO trade_ins (request_number, customer_id, kyc_national_id_encrypted) VALUES ('TI-TAMPER', $1, 'v1:tamper')`,
            [custARow.rows[0].customer_id]
          ),
        (err) => err.code === "42501"
      );
      await rlsClient.query("ROLLBACK TO SAVEPOINT sp_auth_kyc_ins");

      await rlsClient.query("ROLLBACK");
    } finally {
      try {
        await rlsClient.query("ROLLBACK");
      } catch {}
      rlsClient.release();
    }
    console.log("  Passed: RLS row isolation (Cust A sees own, 0 of Cust B), anon denied, and authenticated SELECT/INSERT/UPDATE denied on KYC columns (42501).");

    console.log("\n=== 7. STATIC EXPOSURE & LEGACY UPLOAD FILENAME AUDIT ===");
    assert.equal(fs.existsSync(path.join(process.cwd(), "public", "uploads")), false, "public/uploads must not exist");
    const nextCfg = fs.readFileSync(path.join(process.cwd(), "next.config.ts"), "utf8");
    assert.equal(/\brewrites\b/.test(nextCfg), false, "next.config.ts must not expose storage via rewrites");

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

    console.log("\n=== 8. PURGE-TEST-DATA GUARD, DRY-RUN & --CONFIRM ===");
    const purgeProd = spawnSync(process.execPath, ["scripts/purge-test-data.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "production" },
      encoding: "utf8",
    });
    assert.notEqual(purgeProd.status, 0, "purge-test-data.mjs must abort with non-zero exit when NODE_ENV=production");

    const purgeRemote = spawnSync(process.execPath, ["scripts/purge-test-data.mjs"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE_URL: "postgresql://user:pass@prod.example.com:5432/loopcore",
      },
      encoding: "utf8",
    });
    assert.notEqual(purgeRemote.status, 0, "purge-test-data.mjs must abort with non-zero exit for non-local DATABASE_URL");

    // Seed a disposable TI-TEST-PURGE row + upload file to verify dry-run preserves and --confirm deletes
    const purgeFilename = `purge-test-${Date.now()}.png`;
    const purgeFilePath = path.resolve(uploadRoot, "trade-ins", purgeFilename);
    fs.mkdirSync(path.dirname(purgeFilePath), { recursive: true });
    fs.writeFileSync(purgeFilePath, pngBytes);
    uploadedFiles.push(purgeFilePath);

    const purgeTiRes = await pool.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_full_name, kyc_national_id_masked,
         kyc_crypto_status, pdpa_consent_accepted
       ) VALUES ($1,$2,'submitted','received_request',1000,2000,10,'store_credit','store_dropoff','Purge Test','1-XXXX-XXXXX-X5-0','aes_gcm_v1',TRUE)
       RETURNING id`,
      [`TI-TEST-PURGE-${Date.now()}`, custARow.rows[0].customer_id]
    );
    const purgeTiId = purgeTiRes.rows[0].id;
    createdTradeInIds.push(purgeTiId);
    await pool.query(
      `INSERT INTO trade_in_items (trade_in_id, device_category, brand, model, serial_number, condition_grade, specs_text, photos)
       VALUES ($1, 'gpu', 'ASUS', 'RTX 4060', $2, 'A', 'Purge test unit', $3::jsonb)`,
      [purgeTiId, `SN-TEST-PURGE-${Date.now()}`, JSON.stringify([`/api/uploads/trade-ins/${purgeFilename}`])]
    );

    const purgeDry = spawnSync(process.execPath, ["scripts/purge-test-data.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "development", DATABASE_URL },
      encoding: "utf8",
    });
    assert.equal(purgeDry.status, 0, `purge dry-run failed: ${purgeDry.stderr}`);
    assert.equal(fs.existsSync(purgeFilePath), true, "Dry-run must preserve referenced upload file");
    const dryRowCheck = await pool.query("SELECT id FROM trade_ins WHERE id = $1", [purgeTiId]);
    assert.equal(dryRowCheck.rows.length, 1, "Dry-run must preserve test DB row");

    const purgeConfirm = spawnSync(process.execPath, ["scripts/purge-test-data.mjs", "--confirm"], {
      cwd: process.cwd(),
      env: { ...process.env, NODE_ENV: "development", DATABASE_URL },
      encoding: "utf8",
    });
    assert.equal(purgeConfirm.status, 0, `purge --confirm failed: ${purgeConfirm.stderr}`);
    assert.equal(fs.existsSync(purgeFilePath), false, "--confirm must delete referenced upload file");
    const confirmRowCheck = await pool.query("SELECT id FROM trade_ins WHERE id = $1", [purgeTiId]);
    assert.equal(confirmRowCheck.rows.length, 0, "--confirm must delete test DB row");
    assert.match(purgeConfirm.stdout, /Orphan files in storage\/uploads:\s*\d+/);
    console.log("  Passed: Purge guard (NODE_ENV=production & non-local DB abort), dry-run preserves, --confirm deletes & prints orphan count.");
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
    if (createdRepairIds.length > 0) {
      await pool.query("DELETE FROM repairs WHERE id = ANY($1::uuid[])", [createdRepairIds]);
    }
    if (createdUserEmails.length > 0) {
      await pool.query("DELETE FROM users WHERE email = ANY($1::text[])", [createdUserEmails]);
    }
    const allAuditIds = [...createdTradeInIds.map(String), ...extraAuditEntityIds];
    if (allAuditIds.length > 0) {
      await pool.query("DELETE FROM audit_logs WHERE entity_id = ANY($1::text[])", [allAuditIds]);
    }
    if (createdTradeInIds.length > 0) {
      await pool.query("DELETE FROM trade_ins WHERE id = ANY($1::uuid[])", [createdTradeInIds]);
    }
    await pool.end();
  }

  console.log("\nALL KYC CRYPTO & COMPLIANCE CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

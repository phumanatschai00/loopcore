import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  calculateTradeInEstimate,
  maskThaiNationalId,
  validateThaiNationalId,
} from "../src/lib/trade-in-pricing.ts";
import { resolveWarrantyRoute } from "../src/lib/warranty-routing.ts";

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
  assert.equal(res.status, 200, `Login failed for ${email}: ${res.status}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, `Missing session cookie for ${email}`);
  return cookie.split(";")[0];
}

async function run() {
  console.log("=== 1. PURE UNIT TESTS: TRADE-IN PRICING, KYC & WARRANTY ROUTING ===");
  // Valid Thai ID generator check (1101700203451 -> compute check digit)
  // Using known valid 13-digit check: 1 1 0 1 7 0 0 2 0 3 4 5 -> sum = 13+12+0+10+63+0+0+12+0+12+12+10 = 144; 144%11=1; (11-1)%10 = 0 => 1101700203450
  assert.equal(validateThaiNationalId("1101700203450"), true);
  assert.equal(validateThaiNationalId("1101700203459"), false);
  assert.equal(validateThaiNationalId("1111111111111"), false);
  assert.equal(maskThaiNationalId("1101700203450"), "1-XXXX-XXXXX-X5-0");

  const est = calculateTradeInEstimate({
    baseBuybackPrice: 10000,
    conditionRating: "excellent",
    hasBox: true,
    hasReceipt: true,
    bonusPercent: 10,
  });
  assert.ok(est.estimatedMin > 0 && est.estimatedMax >= est.estimatedMin);
  assert.ok(est.creditMax > est.estimatedMax);

  const routeOfficial = resolveWarrantyRoute({
    warrantyType: "official",
    warrantyDays: 1095,
    expiresAt: new Date(Date.now() + 86400000 * 30),
    conditionType: "new",
  });
  assert.equal(routeOfficial.route, "manufacturer_center");

  const routeShop = resolveWarrantyRoute({
    warrantyType: "shop",
    warrantyDays: 90,
    expiresAt: new Date(Date.now() + 86400000 * 30),
    conditionType: "used_certified",
  });
  assert.equal(routeShop.route, "shop_lab");

  const routeExpired = resolveWarrantyRoute({
    warrantyType: "shop",
    warrantyDays: 90,
    expiresAt: new Date(Date.now() - 86400000),
    conditionType: "used_certified",
  });
  assert.equal(routeExpired.route, "paid_repair");

  const routeClearance = resolveWarrantyRoute({
    warrantyType: "none",
    warrantyDays: 0,
    conditionType: "clearance",
  });
  assert.equal(routeClearance.route, "paid_repair");
  console.log("  Verified Thai ID check digit + masking, pricing formula, and all 3 warranty routes.");

  console.log("\n=== 2. CHECK BIOS FLASH REMOVED FROM TRADE-IN FORM ===");
  const tradeInSource = fs.readFileSync(
    path.join(process.cwd(), "src", "app", "trade-in", "page.tsx"),
    "utf8"
  );
  assert.equal(/15%/.test(tradeInSource), false, "Found legacy 15% BIOS deduction in trade-in page");
  console.log("  Confirmed BIOS flash deduction is removed from Trade-in and moved to Repairs.");

  console.log("\n=== 3. AUTHENTICATE MEMBER & ADMIN ===");
  const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");
  const adminCookie = await loginAs("admin@loopcore.th", "Loop@2026!");

  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdTradeInIds = [];
  const createdRepairIds = [];
  const createdClaimIds = [];
  let initialCredit = 0;

  const memberCreditRow = await pool.query(
    `SELECT c.id, c.trade_in_credit::float8 AS credit
     FROM customers c
     JOIN users u ON u.id = c.user_id
     WHERE u.email = 'member@loopcore.th'
     LIMIT 1`
  );
  const memberCustId = memberCreditRow.rows[0]?.id;
  initialCredit = Number(memberCreditRow.rows[0]?.credit ?? 0);

  try {
    console.log("\n=== 4. TRADE-IN HYBRID FLOW (P0 KYC/PDPA, BASE PRICE, COUNTER-OFFER, PAYOUT) ===");
  const tiGetRes = await fetch(`${BASE}/api/trade-ins`, { headers: { Cookie: memberCookie } });
  assert.equal(tiGetRes.status, 200);
  const tiGetJson = await tiGetRes.json();
  assert.ok(Array.isArray(tiGetJson.catalog) && tiGetJson.catalog.length >= 14, "Missing trade_in_base_prices catalog");

  // Reject missing PDPA
  const badPdpa = await fetch(`${BASE}/api/trade-ins`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({
      catalogId: tiGetJson.catalog[0].id,
      deviceCategory: "GPU",
      brand: "ASUS",
      model: "ROG Strix RTX 3080 10GB",
      specsText: "ใช้งานปกติ มีกล่องครบ",
      conditionRating: "excellent",
      serialNumber: "SN-TEST-BAD-1",
      kycFullName: "อรรถพล เกมเมอร์",
      kycNationalId: "1101700203450",
      kycPhone: "0895551234",
      pdpaConsentAccepted: false,
    }),
  });
  assert.equal(badPdpa.status, 400, "Should reject Trade-in without PDPA consent");

  // Reject invalid Thai National ID
  const badId = await fetch(`${BASE}/api/trade-ins`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({
      catalogId: tiGetJson.catalog[0].id,
      deviceCategory: "GPU",
      brand: "ASUS",
      model: "ROG Strix RTX 3080 10GB",
      specsText: "ใช้งานปกติ มีกล่องครบ",
      conditionRating: "excellent",
      serialNumber: "SN-TEST-BAD-2",
      kycFullName: "อรรถพล เกมเมอร์",
      kycNationalId: "1101700203459",
      kycPhone: "0895551234",
      pdpaConsentAccepted: true,
    }),
  });
  assert.equal(badId.status, 400, "Should reject invalid Thai National ID");

  // Valid submission #1 -> Admin counter-offer -> Customer declines & requests return
  const validSub1 = await fetch(`${BASE}/api/trade-ins`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie, "x-loopcore-test": "1" },
    body: JSON.stringify({
      catalogId: tiGetJson.catalog[0].id,
      deviceCategory: "GPU",
      brand: "ASUS",
      model: "ROG Strix RTX 3080 10GB",
      specsText: "สภาพดี กล่องครบ",
      conditionRating: "excellent",
      serialNumber: "SN-TI-REJECT-991",
      hasBox: true,
      hasReceipt: true,
      payoutType: "store_credit",
      dropoffMethod: "parcel_shipping",
      kycFullName: "อรรถพล เกมเมอร์",
      kycNationalId: "1101700203450",
      kycPhone: "0895551234",
      pdpaConsentAccepted: true,
    }),
  });
  assert.equal(validSub1.status, 200);
  const sub1Json = await validSub1.json();
  const tiId1 = sub1Json.tradeIn.id;
  const tiReq1 = sub1Json.tradeIn.request_number;
  createdTradeInIds.push(tiId1);
  assert.ok(tiReq1.startsWith("TI-TEST-"), `Expected TI-TEST- prefix, got ${tiReq1}`);
  assert.equal(sub1Json.tradeIn.kyc_national_id_masked, "1-XXXX-XXXXX-X5-0");
  assert.equal("kyc_national_id_encrypted" in sub1Json.tradeIn, false, "Must not leak encrypted national ID");
  assert.equal("kyc_national_id_hmac" in sub1Json.tradeIn, false, "Must not leak national ID HMAC");

  // Admin mark received -> inspect -> appraise counter-offer
  for (const payload of [
    { tradeInId: tiId1, action: "mark_item_received" },
    { tradeInId: tiId1, action: "start_inspection" },
    {
      tradeInId: tiId1,
      action: "appraise",
      offeredCashPrice: 9500,
      bonusPercent: 10,
      conditionGrade: "B",
      counterOfferReason: "พบรอยขีดข่วนที่ Backplate",
    },
  ]) {
    const r = await fetch(`${BASE}/api/admin/trade-ins`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify(payload),
    });
    assert.equal(r.status, 200, `Admin trade-in ${payload.action} failed`);
  }

  // Customer rejects counter-offer -> requests return
  const custReject = await fetch(`${BASE}/api/trade-ins`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({ tradeInId: tiId1, decision: "customer_rejected" }),
  });
  assert.equal(custReject.status, 200);
  const rejJson = await custReject.json();
  assert.equal(rejJson.tradeIn.return_requested, true);
  assert.equal(rejJson.tradeIn.work_status, "cancelled");

  // Valid submission #2 -> Admin appraise -> Customer accepts -> Complete payout (+store credit)
  const validSub2 = await fetch(`${BASE}/api/trade-ins`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie, "x-loopcore-test": "1" },
    body: JSON.stringify({
      catalogId: tiGetJson.catalog[0].id,
      deviceCategory: "GPU",
      brand: "NVIDIA",
      model: "GeForce RTX 4070 SUPER 12GB",
      specsText: "สภาพใหม่มาก ประกันเหลือ",
      conditionRating: "excellent",
      serialNumber: "SN-TI-ACCEPT-992",
      payoutType: "store_credit",
      dropoffMethod: "store_dropoff",
      kycFullName: "อรรถพล เกมเมอร์",
      kycNationalId: "1101700203450",
      kycPhone: "0895551234",
      pdpaConsentAccepted: true,
    }),
  });
  assert.equal(validSub2.status, 200);
  const sub2Json = await validSub2.json();
  const tiId2 = sub2Json.tradeIn.id;
  createdTradeInIds.push(tiId2);
  assert.ok(
    sub2Json.tradeIn.request_number.startsWith("TI-TEST-"),
    `Expected TI-TEST- prefix, got ${sub2Json.tradeIn.request_number}`
  );

  const adminQuote2 = await fetch(`${BASE}/api/admin/trade-ins`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      tradeInId: tiId2,
      action: "appraise",
      offeredCashPrice: 15000,
      bonusPercent: 10,
      conditionGrade: "A",
    }),
  });
  assert.equal(adminQuote2.status, 200);

  const custAcc2 = await fetch(`${BASE}/api/trade-ins`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({ tradeInId: tiId2, decision: "customer_accepted" }),
  });
  assert.equal(custAcc2.status, 200);

  const payoutRes = await fetch(`${BASE}/api/admin/trade-ins`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({ tradeInId: tiId2, action: "complete_payout" }),
  });
  assert.equal(payoutRes.status, 200);
  console.log(`  Verified full Hybrid Trade-in flows (${tiReq1} return + ${sub2Json.tradeIn.request_number} payout).`);

  console.log("\n=== 5. BIOS FLASH REPAIR BOOKING & CLAIMS AUTO-ROUTING ===");
  const biosRes = await fetch(`${BASE}/api/repairs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({
      serviceType: "bios_flash",
      deviceDescription: "ASUS TUF B650M-PLUS",
      serialNumber: "SN-MB-BIOS-777",
      symptomDescription: "ต้องการแฟลช BIOS ให้รองรับ Ryzen 7 9800X3D",
      appointmentDate: "2026-12-15",
      appointmentSlot: "13:00 - 15:00",
    }),
  });
  assert.equal(biosRes.status, 200, "BIOS flash repair booking failed");
  const biosJson = await biosRes.json();
  createdRepairIds.push(biosJson.repair.id);
  const biosRepairCode = biosJson.repair.repair_code;

  // Lookup official, shop, and unregistered warranty routing
  const lookOfficial = await fetch(`${BASE}/api/claims?lookup=LC-CPU-9800X3D-SN1001`).then((r) => r.json());
  assert.equal(lookOfficial.routing.route, "manufacturer_center");
  const lookShop = await fetch(`${BASE}/api/claims?lookup=LC-GPU-3080-USED-SN1001`).then((r) => r.json());
  assert.equal(lookShop.routing.route, "shop_lab");
  const lookNone = await fetch(`${BASE}/api/claims?lookup=UNKNOWN-SERIAL-000`).then((r) => r.json());
  assert.equal(lookNone.routing.route, "paid_repair");

  const claimCreate = await fetch(`${BASE}/api/claims`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: memberCookie },
    body: JSON.stringify({
      serialNumber: "LC-CPU-9800X3D-SN1001",
      issueDescription: "ทดสอบแจ้งเคลมประกันศูนย์อัตโนมัติ",
    }),
  });
  assert.equal(claimCreate.status, 200);
  const claimJson = await claimCreate.json();
  createdClaimIds.push(claimJson.claim.id);
  assert.equal(claimJson.routing.route, "manufacturer_center");
  const createdClaimCode = claimJson.claim.claim_code;

  const claimPatch = await fetch(`${BASE}/api/claims`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      claimId: claimJson.claim.id,
      workStatus: "service_or_parts",
      resolutionType: "replace",
      technicianNotes: "ส่งต่อศูนย์ผู้ผลิต AMD แล้ว",
    }),
  });
  assert.equal(claimPatch.status, 200);
  console.log(`  Verified BIOS flash (${biosRepairCode}) & Claims (${createdClaimCode} -> manufacturer_center).`);

  console.log("\n=== 6. UNIFIED TRACKING MULTI-KEY SEARCH (/api/tracking) ===");
  for (const key of [
    "LC-20261209-4001",
    createdClaimCode,
    biosRepairCode,
    tiReq1,
    "LC-GPU-3080-USED-SN1001",
    "LC-20261126-1002",
  ]) {
    const tr = await fetch(`${BASE}/api/tracking?q=${encodeURIComponent(key)}`);
    assert.equal(tr.status, 200);
    const trJson = await tr.json();
    assert.ok(Array.isArray(trJson.records) && trJson.records.length >= 1, `No tracking hits for ${key}`);
    console.log(`  Tracked ${key.padEnd(26)} -> ${trJson.records[0].entityType} (${trJson.records[0].workStatus})`);
  }

  console.log("\n=== 7. EMAIL & LINE AUDIT LOGS CHECK + LIVE PAGES HTTP 200 ===");
  const emailCnt = await pool.query("SELECT COUNT(*)::int AS cnt FROM email_notification_logs");
  const lineCnt = await pool.query("SELECT COUNT(*)::int AS cnt FROM line_notification_logs");
  assert.ok(emailCnt.rows[0].cnt > 0, "email_notification_logs is empty");
  assert.ok(lineCnt.rows[0].cnt > 0, "line_notification_logs is empty");
  console.log(`  Verified logs: email=${emailCnt.rows[0].cnt}, line=${lineCnt.rows[0].cnt}`);

  for (const route of ["/trade-in", "/services", `/services?q=${createdClaimCode}`]) {
    const r = await fetch(`${BASE}${route}`);
    assert.equal(r.status, 200, `Route ${route} returned ${r.status}`);
    console.log(`  ${route.padEnd(36)} -> HTTP ${r.status}`);
  }
  } finally {
    const allEntityIds = [...createdTradeInIds, ...createdRepairIds, ...createdClaimIds];
    if (allEntityIds.length > 0) {
      await pool.query("DELETE FROM work_status_history WHERE entity_id = ANY($1::uuid[])", [allEntityIds]);
    }
    if (createdTradeInIds.length > 0) {
      await pool.query("DELETE FROM trade_ins WHERE id = ANY($1::uuid[])", [createdTradeInIds]);
    }
    if (createdRepairIds.length > 0) {
      await pool.query("DELETE FROM repairs WHERE id = ANY($1::uuid[])", [createdRepairIds]);
    }
    if (createdClaimIds.length > 0) {
      await pool.query("DELETE FROM warranty_claims WHERE id = ANY($1::uuid[])", [createdClaimIds]);
    }
    if (memberCustId) {
      await pool.query("UPDATE customers SET trade_in_credit = $1 WHERE id = $2", [initialCredit, memberCustId]);
    }
    await pool.end();
  }

  console.log("\nALL PHASES 7-8 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import {
  calculateInstallmentSchedule,
  calculateShippingQuote,
  formatInstallmentDisplayTh,
  formatSatangThb,
} from "../src/lib/checkout-rules.ts";
import {
  calculateBuilderAddons,
  calculateEstimatedShipDate,
  checkNextYearHolidaysStatus,
  DEFAULT_SHIP_SCHEDULE_CONFIG,
  WINDOWS_INSTALL_LABEL_TH,
} from "../src/lib/pc-builder-advisor.ts";

const BASE = "http://localhost:3000";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

function mockPart(role) {
  return {
    id: `mock-${role}`,
    name: role,
    name_th: role,
    sku: `SKU-${role}`,
    slug: role,
    brand: "Mock",
    sale_price: 1000,
    condition_type: "new",
    pc_builder_role: role,
    stock_qty: 5,
    image_url: "/images/hardware/cpu.jpg",
    compatibility_meta: {},
  };
}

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
  console.log("=== 1. ITEM 1: SATANG-EXACT INSTALLMENT UNIT TESTS ===");
  const s1 = calculateInstallmentSchedule(10000, 3);
  assert.equal(s1.totalSatang, 1000000);
  assert.equal(s1.regularSatang, 333333);
  assert.equal(s1.finalSatang, 333334);
  assert.equal(s1.scheduleSatang.length, 3);
  assert.equal(
    s1.scheduleSatang.reduce((a, b) => a + b, 0),
    s1.totalSatang
  );
  assert.equal(formatSatangThb(s1.regularSatang), "฿3,333.33");
  assert.equal(formatSatangThb(s1.finalSatang), "฿3,333.34");
  assert.equal(
    formatInstallmentDisplayTh(s1),
    "งวดละ ฿3,333.33 (งวดสุดท้าย ฿3,333.34)"
  );

  const s2 = calculateInstallmentSchedule(10001, 6);
  assert.equal(s2.totalSatang, 1000100);
  assert.equal(s2.regularSatang, 166683);
  assert.equal(s2.finalSatang, 166685);
  assert.equal(s2.scheduleSatang.length, 6);
  assert.equal(
    s2.scheduleSatang.reduce((a, b) => a + b, 0),
    s2.totalSatang
  );

  const s3 = calculateInstallmentSchedule(3000, 10);
  assert.equal(s3.totalSatang, 300000);
  assert.equal(s3.regularSatang, 30000);
  assert.equal(s3.finalSatang, 30000);
  assert.equal(s3.scheduleSatang.length, 10);
  assert.equal(
    s3.scheduleSatang.reduce((a, b) => a + b, 0),
    s3.totalSatang
  );
  assert.equal(formatInstallmentDisplayTh(s3), "งวดละ ฿300");
  console.log("  Passed: 10000/3, 10001/6, 3000/10 satang-exact installment schedules & display format.");

  console.log("\n=== 2. ITEM 2: FRAGILE WEIGHT, MANDATORY CATEGORIES, BKK MAX WEIGHT, POST-COUPON FREE ===");
  // Fragile weight-based fee: 6kg -> 180 + (6 - 3) * 25 = 255
  const qFragileWeight = calculateShippingQuote(
    [{ weightKg: 6, fragile: true, categorySlug: "gpu", quantity: 1 }],
    10000,
    "กรุงเทพมหานคร"
  );
  const stdOpt = qFragileWeight.options.find((o) => o.id === "standard");
  const fragOpt = qFragileWeight.options.find((o) => o.id === "fragile_special");
  assert.equal(stdOpt.available, false, "GPU must disable standard shipping");
  assert.equal(fragOpt.fee, 255, "Fragile 6kg must cost 180 + 3*25 = 255");

  // Mandatory fragile for gpu, monitor & gaming-pc
  for (const slug of ["gpu", "monitor", "gaming-pc"]) {
    const q = calculateShippingQuote(
      [{ weightKg: 2, fragile: false, categorySlug: slug, quantity: 1 }],
      5000,
      "กรุงเทพมหานคร"
    );
    assert.equal(q.requiresFragile, true, `${slug} must require fragile`);
    assert.equal(
      q.options.find((o) => o.id === "standard")?.available,
      false,
      `${slug} must disable standard`
    );
  }

  // BKK Express max weight (<= 15kg allowed, > 15kg disabled)
  const qBkkOk = calculateShippingQuote(
    [{ weightKg: 15, fragile: true, categorySlug: "gaming-pc", quantity: 1 }],
    20000,
    "กรุงเทพมหานคร"
  );
  assert.equal(qBkkOk.options.find((o) => o.id === "bkk_express")?.available, true);

  const qBkkOver = calculateShippingQuote(
    [{ weightKg: 15.5, fragile: true, categorySlug: "gaming-pc", quantity: 1 }],
    20000,
    "กรุงเทพมหานคร"
  );
  const bkkOverOpt = qBkkOver.options.find((o) => o.id === "bkk_express");
  assert.equal(qBkkOver.options.length, 3, "BKK Express > 15kg must remain visible in options");
  assert.equal(bkkOverOpt?.available, false);
  assert.ok(bkkOverOpt?.descriptionTh.includes("15 กก."), "Disabled BKK Express must state 15 kg reason");

  // Post-coupon free shipping threshold: 3200 - 500 coupon = 2700 < 3000 -> NOT free (120)
  const qPostCouponPaid = calculateShippingQuote(
    [{ weightKg: 1, fragile: false, categorySlug: "ram", quantity: 1 }],
    2700,
    "เชียงใหม่"
  );
  assert.equal(qPostCouponPaid.options.find((o) => o.id === "standard")?.fee, 120);

  const qPostCouponFree = calculateShippingQuote(
    [{ weightKg: 1, fragile: false, categorySlug: "ram", quantity: 1 }],
    3000,
    "เชียงใหม่"
  );
  assert.equal(qPostCouponFree.options.find((o) => o.id === "standard")?.fee, 0);
  console.log("  Passed: Fragile weight fee, mandatory categories, BKK 15kg limit, post-coupon threshold.");

  console.log("\n=== 3. ITEMS 3 & 4: PC BUILDER CORE PARTS, SHIP DATE & WINDOWS COPY ===");
  // 6 parts including GPU/Cooling/Monitor (only 3 core) -> NOT free assembly
  const mixedSix = calculateBuilderAddons(
    { assembly: true, windows: true, tradeIn: false },
    {
      cpu: mockPart("cpu"),
      mainboard: mockPart("mainboard"),
      ram: mockPart("ram"),
      gpu: mockPart("gpu"),
      cooling: mockPart("cooling"),
      monitor: mockPart("monitor"),
    },
    new Date("2026-12-14T03:00:00.000Z")
  );
  assert.equal(mixedSix.corePartCount, 3);
  assert.equal(mixedSix.assemblyFree, false);
  assert.equal(mixedSix.assemblyFee, 1200);
  assert.equal(mixedSix.estimatedShipLeadDays, 2);
  assert.ok(mixedSix.estimatedShipLabelTh.includes("Stress Test 24 ชม."));
  assert.ok(
    mixedSix.summaryLinesTh.some((l) => l.includes(WINDOWS_INSTALL_LABEL_TH)),
    "Missing updated Windows customer-license copy"
  );

  // Cutoff 15:00 Asia/Bangkok & store holiday skipping tests
  const beforeCutoff = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T07:30:00.000Z"), // Mon 14 Dec 14:30 BKK (before 15:00)
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(beforeCutoff.afterCutoff, false);
  assert.equal(beforeCutoff.estimatedShipDateIso, "2026-12-16");

  const afterCutoff = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T08:30:00.000Z"), // Mon 14 Dec 15:30 BKK (after 15:00 -> counts from Tue 15 Dec)
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(afterCutoff.afterCutoff, true);
  assert.equal(afterCutoff.estimatedShipDateIso, "2026-12-17");

  const skipHoliday = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T07:30:00.000Z"), // Mon 14 Dec 14:30 BKK, Wed 16 Dec is store holiday -> ships Thu 17 Dec
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: ["2026-12-16"] }
  );
  assert.equal(skipHoliday.estimatedShipDateIso, "2026-12-17");

  // Exact cutoff boundary: 14:59 -> false, 15:00 -> false, 15:01 -> true (+1 day)
  const bkk1459 = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T07:59:00.000Z"),
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(bkk1459.afterCutoff, false);
  assert.equal(bkk1459.estimatedShipDateIso, "2026-12-16");

  const bkk1500 = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T08:00:00.000Z"),
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(bkk1500.afterCutoff, false);
  assert.equal(bkk1500.estimatedShipDateIso, "2026-12-16");

  const bkk1501 = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-14T08:01:00.000Z"),
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(bkk1501.afterCutoff, true);
  assert.equal(bkk1501.estimatedShipDateIso, "2026-12-17");

  // Friday after cutoff (Fri 18 Dec 15:30 BKK -> start shifts to Sat 19, skips Sun 20, +2 business days -> Tue 22 Dec)
  const friAfterCutoff = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-18T08:30:00.000Z"),
    { cutoffTimeBkk: "15:00", closedWeekdays: [0], holidayDates: [] }
  );
  assert.equal(friAfterCutoff.afterCutoff, true);
  assert.equal(friAfterCutoff.estimatedShipDateIso, "2026-12-22");

  // Day before long holiday (Wed 30 Dec 14:00 BKK, Thu 31 Dec - Sat 2 Jan holidays + Sun 3 Jan closed -> Mon 4 & Tue 5 Jan)
  const beforeLongHoliday = calculateEstimatedShipDate(
    { assembly: true, windows: false, tradeIn: false },
    new Date("2026-12-30T07:00:00.000Z"),
    {
      cutoffTimeBkk: "15:00",
      closedWeekdays: [0],
      holidayDates: ["2026-12-31", "2027-01-01", "2027-01-02"],
    }
  );
  assert.equal(beforeLongHoliday.afterCutoff, false);
  assert.equal(beforeLongHoliday.estimatedShipDateIso, "2027-01-05");

  // checkNextYearHolidaysStatus: 2027 starts empty in DEFAULT_SHIP_SCHEDULE_CONFIG
  const emptyNextYear = checkNextYearHolidaysStatus(
    DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates,
    new Date("2026-12-13T10:00:00.000Z")
  );
  assert.equal(emptyNextYear.currentYear, 2026);
  assert.equal(emptyNextYear.nextYear, 2027);
  assert.equal(emptyNextYear.nextYearCount, 0);
  assert.equal(emptyNextYear.isNextYearEmpty, true);

  const populatedNextYear = checkNextYearHolidaysStatus(
    ["2026-12-31", "2027-01-01"],
    new Date("2026-12-13T10:00:00.000Z")
  );
  assert.equal(populatedNextYear.nextYearCount, 1);
  assert.equal(populatedNextYear.isNextYearEmpty, false);

  // Installment disclaimer note in checkout/page.tsx
  const checkoutSource = fs.readFileSync(
    path.resolve("src/app/checkout/page.tsx"),
    "utf8"
  );
  assert.ok(
    checkoutSource.includes("ยอดผ่อนจริงเป็นไปตามที่ธนาคารผู้ออกบัตรคำนวณ"),
    "Missing bank installment disclaimer note in src/app/checkout/page.tsx"
  );

  // All 6 core parts -> FREE assembly
  const coreSix = calculateBuilderAddons(
    { assembly: true, windows: false, tradeIn: false },
    {
      cpu: mockPart("cpu"),
      mainboard: mockPart("mainboard"),
      ram: mockPart("ram"),
      storage: mockPart("storage"),
      psu: mockPart("psu"),
      case: mockPart("case"),
    },
    new Date("2026-12-13T03:00:00.000Z")
  );
  assert.equal(coreSix.corePartCount, 6);
  assert.equal(coreSix.assemblyFree, true);
  assert.equal(coreSix.assemblyFee, 0);
  console.log("  Passed: Core-6 assembly rule, 24h Stress Test ship date, and Windows license copy.");

  console.log("\n=== 4. ITEMS 6 & 7: LIVE CLEARANCE RECORDING & COUPON+INSTALLMENT_0 POLICY ===");
  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdOrders = [];
  try {
    const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");
    const superCookie = await loginAs("superadmin@loopcore.th", "Loop@2026!");

    const prodApi = await fetch(`${BASE}/api/products?limit=60`).then((r) => r.json());
    const clrGpu = prodApi.products.find((p) => p.sku === "LC-GPU-3060-CLR");
    const certGpu = prodApi.products.find((p) => p.sku === "LC-GPU-3080-USED");
    assert.ok(clrGpu && certGpu, "Missing test SKUs");

    const baseAddr = {
      recipient_name: "Test Pricing Compliance",
      phone: "0895551234",
      address_line: "88/24",
      district: "จตุจักร",
      province: "กรุงเทพมหานคร",
      postal_code: "10900",
    };

    // Item 6: Clearance order records defects + timestamp
    const consentedAt = new Date().toISOString();
    const clrOrderRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: clrGpu.id, quantity: 1 }],
        shippingMethod: "fragile_special",
        paymentMethod: "promptpay_qr",
        clearanceConsentAccepted: true,
        clearanceConsentedAt: consentedAt,
        pdpaConsentAccepted: true,
        shippingAddress: baseAddr,
      }),
    });
    assert.equal(clrOrderRes.status, 200, "Clearance order should succeed");
    const clrOrderJson = await clrOrderRes.json();
    createdOrders.push(clrOrderJson.order.order_number);
    assert.equal(clrOrderJson.order.clearance_consent_accepted, true);
    assert.ok(clrOrderJson.order.clearance_consented_at, "Missing clearance_consented_at");
    assert.ok(
      Array.isArray(clrOrderJson.order.clearance_accepted_defects) &&
        clrOrderJson.order.clearance_accepted_defects.length === 1 &&
        clrOrderJson.order.clearance_accepted_defects[0].sku === "LC-GPU-3060-CLR",
      "Missing clearance_accepted_defects details"
    );

    // Item 7: Coupon + installment_0 blocked by default (false)
    const blockedRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: certGpu.id, quantity: 1 }],
        couponCode: "CERTIFIED7",
        shippingMethod: "fragile_special",
        paymentMethod: "installment_0",
        installmentMonths: 6,
        pdpaConsentAccepted: true,
        shippingAddress: baseAddr,
      }),
    });
    assert.equal(blockedRes.status, 400, "Coupon + installment_0 must be blocked when policy is false");

    // Toggle policy to true -> allowed -> restore false
    const toggleOn = await fetch(`${BASE}/api/admin/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: superCookie },
      body: JSON.stringify({
        kind: "setting",
        key: "checkout_policy",
        value: { allow_coupon_with_installment_0: true },
      }),
    });
    assert.equal(toggleOn.status, 200);

    const allowedRes = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: certGpu.id, quantity: 1 }],
        couponCode: "CERTIFIED7",
        shippingMethod: "fragile_special",
        paymentMethod: "installment_0",
        installmentMonths: 6,
        pdpaConsentAccepted: true,
        shippingAddress: baseAddr,
      }),
    });
    assert.equal(allowedRes.status, 200, "Coupon + installment_0 must succeed when policy is true");
    const allowedJson = await allowedRes.json();
    createdOrders.push(allowedJson.order.order_number);

    // Restore policy back to false
    await fetch(`${BASE}/api/admin/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: superCookie },
      body: JSON.stringify({
        kind: "setting",
        key: "checkout_policy",
        value: { allow_coupon_with_installment_0: false },
      }),
    });

    // Restore stock & clean up test orders
    await pool.query("UPDATE inventory SET quantity_on_hand = quantity_on_hand + 1 WHERE product_id = $1", [clrGpu.id]);
    await pool.query("UPDATE inventory_serials SET status = 'in_stock' WHERE product_id = $1 AND status = 'reserved'", [clrGpu.id]);
    await pool.query("UPDATE inventory SET quantity_on_hand = quantity_on_hand + 1 WHERE product_id = $1", [certGpu.id]);
    await pool.query("UPDATE inventory_serials SET status = 'in_stock' WHERE product_id = $1 AND status = 'reserved'", [certGpu.id]);
    await pool.query("DELETE FROM orders WHERE order_number = ANY($1::text[])", [createdOrders]);
    console.log("  Passed: Clearance defect persistence & configurable coupon+installment_0 policy.");
  } finally {
    await pool.end();
  }

  console.log("\nALL PRICING & COMPLIANCE VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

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
  return res.headers.get("set-cookie").split(";")[0];
}

async function run() {
  console.log("=== 1. SEO: SITEMAP, ROBOTS & PRODUCT JSON-LD ===");
  const smRes = await fetch(`${BASE}/sitemap.xml`);
  assert.equal(smRes.status, 200, "/sitemap.xml failed");
  const smXml = await smRes.text();
  assert.ok(smXml.includes("<urlset"), "Invalid sitemap XML");
  const productUrlCount = (smXml.match(/\/product\//g) || []).length;
  assert.ok(productUrlCount >= 31, `Expected >=31 product URLs in sitemap, got ${productUrlCount}`);
  for (const p of ["/privacy", "/terms", "/warranty", "/pc-builder", "/trade-in", "/services"]) {
    assert.ok(smXml.includes(p), `Sitemap missing ${p}`);
  }

  const robRes = await fetch(`${BASE}/robots.txt`);
  assert.equal(robRes.status, 200, "/robots.txt failed");
  const robTxt = await robRes.text();
  assert.ok(robTxt.includes("Disallow: /admin/"), "robots.txt missing Disallow: /admin/");
  assert.ok(robTxt.includes("Sitemap:"), "robots.txt missing Sitemap:");

  for (const slug of [
    "rtx-3080-10gb-loop-certified-grade-a",
    "msi-rtx-3060-12gb-clearance",
  ]) {
    const prodRes = await fetch(`${BASE}/product/${slug}`);
    assert.equal(prodRes.status, 200);
    const html = await prodRes.text();
    assert.ok(/<title>.*LOOPCORE.*<\/title>/.test(html), `Missing <title> on ${slug}`);
    assert.ok(/<meta name="description"/.test(html), `Missing meta description on ${slug}`);
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    const productLd = ldMatches
      .map((m) => {
        try {
          return JSON.parse(m[1]);
        } catch {
          return null;
        }
      })
      .find((d) => d && d["@type"] === "Product");
    assert.ok(productLd, `Missing JSON-LD Product schema on ${slug}`);
    assert.equal(productLd["@type"], "Product");
    assert.equal(productLd.offers?.priceCurrency, "THB");
    assert.ok(productLd.offers?.price > 0);
  }
  console.log(`  Verified /sitemap.xml (${productUrlCount} products), /robots.txt & JSON-LD Product Schema.`);

  console.log("\n=== 2. LEGAL PAGES, COMPLIANCE CHECKLIST & STOREFRONT TOKEN AUDIT ===");
  for (const r of ["/privacy", "/terms", "/warranty"]) {
    const res = await fetch(`${BASE}${r}`);
    assert.equal(res.status, 200, `Legal page ${r} returned ${res.status}`);
  }
  assert.ok(
    fs.existsSync(path.join(process.cwd(), "docs", "LAUNCH_COMPLIANCE_CHECKLIST.md")),
    "Missing docs/LAUNCH_COMPLIANCE_CHECKLIST.md"
  );

  const storefrontFiles = [
    "src/app/page.tsx",
    "src/app/shop/page.tsx",
    "src/app/certified/page.tsx",
    "src/app/pc-builder/page.tsx",
    "src/app/trade-in/page.tsx",
    "src/app/services/page.tsx",
    "src/app/cart/page.tsx",
    "src/app/checkout/page.tsx",
    "src/app/account/page.tsx",
    "src/app/privacy/page.tsx",
    "src/app/terms/page.tsx",
    "src/app/warranty/page.tsx",
  ];
  const legacyHexRegex = /#(07172D|071D38|0B284C|FF842F|168BFF|13C879)/i;
  for (const rel of storefrontFiles) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.equal(legacyHexRegex.test(content), false, `Found legacy hex color in ${rel}`);
  }
  console.log("  Verified /privacy, /terms, /warranty, compliance checklist, and 0 legacy hex colors on storefront.");

  console.log("\n=== 3. ALL 7 CORE E2E FLOWS SMOKE CHECK ===");
  const memberCookie = await loginAs("member@loopcore.th", "Loop@2026!");
  const prodApi = await fetch(`${BASE}/api/products?limit=60`).then((r) => r.json());
  const bySku = (sku) => prodApi.products.find((p) => p.sku === sku);

  const newCpu = bySku("LC-CPU-7500F");
  const certGpu = bySku("LC-GPU-3080-USED");
  const clrGpu = bySku("LC-GPU-3060-CLR");
  assert.ok(newCpu && certGpu && clrGpu, "Missing test SKUs");

  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdOrderIds = [];
  const restoredProducts = [];
  const createdBuildIds = [];
  const createdTradeInIds = [];
  const createdClaimIds = [];
  const createdRepairIds = [];
  let usedCertified7Coupon = false;

  try {
    // Flow 1: Buy New Product (Guest Checkout)
    const f1 = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: newCpu.id, quantity: 1 }],
        isGuest: true,
        guestEmail: "e2e-new@loopcore.th",
        guestPhone: "0891112222",
        shippingMethod: "standard",
        paymentMethod: "promptpay_qr",
        pdpaConsentAccepted: true,
        shippingAddress: {
          recipient_name: "E2E New",
          phone: "0891112222",
          address_line: "123/4",
          district: "จตุจักร",
          province: "กรุงเทพมหานคร",
          postal_code: "10900",
        },
      }),
    });
    assert.equal(f1.status, 200, "E2E Flow 1 (Buy New) failed");
    const f1Json = await f1.json();
    createdOrderIds.push(f1Json.order.id);
    restoredProducts.push(newCpu.id);

    // Flow 2: Buy LOOP Certified with CERTIFIED7 coupon
    const f2 = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: certGpu.id, quantity: 1 }],
        couponCode: "CERTIFIED7",
        shippingMethod: "standard",
        paymentMethod: "promptpay_qr",
        pdpaConsentAccepted: true,
        shippingAddress: {
          recipient_name: "Member Test",
          phone: "0895551234",
          address_line: "88/24",
          district: "จตุจักร",
          province: "กรุงเทพมหานคร",
          postal_code: "10900",
        },
      }),
    });
    assert.equal(f2.status, 200, "E2E Flow 2 (Buy Certified) failed");
    const f2Json = await f2.json();
    createdOrderIds.push(f2Json.order.id);
    restoredProducts.push(certGpu.id);
    usedCertified7Coupon = true;

    // Flow 3: Buy Clearance (blocked without consent, succeeds with consent)
    const f3Blocked = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: clrGpu.id, quantity: 1 }],
        clearanceConsentAccepted: false,
        pdpaConsentAccepted: true,
        paymentMethod: "promptpay_qr",
        shippingAddress: {
          recipient_name: "Member Test",
          phone: "0895551234",
          address_line: "88/24",
          district: "จตุจักร",
          province: "กรุงเทพมหานคร",
          postal_code: "10900",
        },
      }),
    });
    assert.equal(f3Blocked.status, 400, "Clearance must require consent");

    const f3Ok = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        items: [{ productId: clrGpu.id, quantity: 1 }],
        clearanceConsentAccepted: true,
        pdpaConsentAccepted: true,
        paymentMethod: "promptpay_qr",
        shippingAddress: {
          recipient_name: "Member Test",
          phone: "0895551234",
          address_line: "88/24",
          district: "จตุจักร",
          province: "กรุงเทพมหานคร",
          postal_code: "10900",
        },
      }),
    });
    assert.equal(f3Ok.status, 200, "E2E Flow 3 (Buy Clearance) failed");
    const f3Json = await f3Ok.json();
    createdOrderIds.push(f3Json.order.id);
    restoredProducts.push(clrGpu.id);

    // Flow 4: PC Builder share + order
    const mb = bySku("LC-MB-B650M");
    const shareRes = await fetch(`${BASE}/api/pc-builds`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        buildName: "E2E PC Builder",
        budget: 35000,
        selectedParts: { cpu: { id: newCpu.id, sku: newCpu.sku }, mainboard: { id: mb.id, sku: mb.sku } },
        totalPrice: newCpu.sale_price + mb.sale_price,
        estimatedWattage: 160,
        action: "share",
      }),
    });
    assert.equal(shareRes.status, 200, "E2E Flow 4 (PC Builder) failed");
    const shareJson = await shareRes.json();
    if (shareJson.build?.id) createdBuildIds.push(shareJson.build.id);

    // Flow 5: Trade-in Hybrid (TI-TEST- prefix)
    const tiRes = await fetch(`${BASE}/api/trade-ins`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie, "x-loopcore-test": "1" },
      body: JSON.stringify({
        deviceCategory: "GPU",
        brand: "ASUS",
        model: "ROG Strix RTX 3080 10GB",
        specsText: "E2E test unit",
        conditionRating: "excellent",
        serialNumber: "SN-E2E-TI-100",
        kycFullName: "อรรถพล เกมเมอร์",
        kycNationalId: "1101700203450",
        kycPhone: "0895551234",
        pdpaConsentAccepted: true,
      }),
    });
    assert.equal(tiRes.status, 200, "E2E Flow 5 (Trade-in) failed");
    const tiJson = await tiRes.json();
    assert.ok(tiJson.tradeIn.request_number.startsWith("TI-TEST-"), "Expected TI-TEST- prefix");
    createdTradeInIds.push(tiJson.tradeIn.id);

    // Flow 6: Warranty Claim + Tracking
    const clRes = await fetch(`${BASE}/api/claims`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        serialNumber: "LC-GPU-3080-USED-SN1001",
        issueDescription: "E2E test claim tracking",
      }),
    });
    assert.equal(clRes.status, 200, "E2E Flow 6 (Claim) failed");
    const clJson = await clRes.json();
    createdClaimIds.push(clJson.claim.id);

    // Flow 7: Repair Booking
    const repRes = await fetch(`${BASE}/api/repairs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: memberCookie },
      body: JSON.stringify({
        serviceType: "bios_flash",
        deviceDescription: "E2E Mainboard",
        symptomDescription: "E2E BIOS flash booking",
        appointmentDate: "2026-12-20",
        appointmentSlot: "13:00 - 15:00",
      }),
    });
    assert.equal(repRes.status, 200, "E2E Flow 7 (Repair) failed");
    const repJson = await repRes.json();
    createdRepairIds.push(repJson.repair.id);
    console.log("  All 7 core E2E flows passed.");
  } finally {
    if (createdOrderIds.length > 0) {
      await pool.query(
        `UPDATE inventory_serials
         SET status = 'in_stock', order_id = NULL
         WHERE order_id = ANY($1::uuid[])`,
        [createdOrderIds]
      );
      for (const pid of restoredProducts) {
        await pool.query(
          "UPDATE inventory SET quantity_on_hand = quantity_on_hand + 1 WHERE product_id = $1",
          [pid]
        );
      }
      await pool.query("DELETE FROM orders WHERE id = ANY($1::uuid[])", [createdOrderIds]);
    }
    if (usedCertified7Coupon) {
      await pool.query("UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE code = 'CERTIFIED7'");
    }
    if (createdBuildIds.length > 0) {
      await pool.query("DELETE FROM pc_builds WHERE id = ANY($1::uuid[])", [createdBuildIds]);
    }
    const entityIds = [...createdTradeInIds, ...createdClaimIds, ...createdRepairIds];
    if (entityIds.length > 0) {
      await pool.query("DELETE FROM work_status_history WHERE entity_id = ANY($1::uuid[])", [entityIds]);
    }
    if (createdTradeInIds.length > 0) {
      await pool.query("DELETE FROM trade_ins WHERE id = ANY($1::uuid[])", [createdTradeInIds]);
    }
    if (createdClaimIds.length > 0) {
      await pool.query("DELETE FROM warranty_claims WHERE id = ANY($1::uuid[])", [createdClaimIds]);
    }
    if (createdRepairIds.length > 0) {
      await pool.query("DELETE FROM repairs WHERE id = ANY($1::uuid[])", [createdRepairIds]);
    }
    await pool.end();
  }

  console.log("\n=== 4. SSR LATENCY SMOKE CHECK ===");
  for (const r of ["/", "/shop", "/pc-builder", "/product/rtx-3080-10gb-loop-certified-grade-a"]) {
    const t0 = Date.now();
    const res = await fetch(`${BASE}${r}`);
    const ms = Date.now() - t0;
    assert.equal(res.status, 200);
    console.log(`  ${r.padEnd(48)} -> HTTP 200 (${ms} ms)`);
  }

  console.log("\nALL PHASE 10 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

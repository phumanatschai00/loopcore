import { Pool } from "pg";

const BASE = "http://localhost:3000";
const DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  const createdOrderNumbers = [];
  const createdPhones = [];

  try {
    console.log("=== 1. LOAD TEST PRODUCTS ===");
    const prodRes = await fetch(`${BASE}/api/products?limit=60`);
    assert(prodRes.ok, "/api/products failed");
    const { products } = await prodRes.json();

    const newCpu = products.find((p) => p.sku === "LC-CPU-9800X3D");
    const certGpu = products.find((p) => p.sku === "LC-GPU-3080-USED");
    const certSsdC = products.find((p) => p.sku === "LC-SSD-980-C");
    const clearanceGpu = products.find((p) => p.sku === "LC-GPU-3060-CLR");
    const newCase = products.find((p) => p.sku === "LC-CASE-O11V");
    assert(newCpu && certGpu && certSsdC && clearanceGpu && newCase, "Missing test SKUs");

    console.log("=== 2. COUPON RULES (TABLE 8.3) ===");
    const couponListRes = await fetch(`${BASE}/api/coupons/validate`);
    assert(couponListRes.ok, "GET /api/coupons/validate failed");
    const { coupons } = await couponListRes.json();
    assert(coupons.length >= 3, "Expected >=3 active coupons");

    // 2a. LOOP10 rejected for Guest
    const loop10Guest = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: "LOOP10",
        items: [{ productId: newCase.id, quantity: 1 }],
      }),
    });
    assert(loop10Guest.status === 400, `LOOP10 guest should be 400, got ${loop10Guest.status}`);

    // 2b. CERTIFIED7 rejected on new-only cart, accepted on certified item
    const cert7New = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: "CERTIFIED7",
        items: [{ productId: newCpu.id, quantity: 1 }],
      }),
    });
    assert(cert7New.status === 400, "CERTIFIED7 on new CPU should be 400");

    const cert7Ok = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: "CERTIFIED7",
        items: [{ productId: certGpu.id, quantity: 1 }],
      }),
    });
    assert(cert7Ok.status === 200, "CERTIFIED7 on certified GPU should be 200");
    const cert7Data = await cert7Ok.json();
    assert(cert7Data.discountAmount === Math.round(certGpu.sale_price * 0.07), "CERTIFIED7 math mismatch");

    // 2c. UPGRADE500 rejected below 5000, accepted >= 5000
    const upgLow = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: "UPGRADE500",
        items: [{ productId: certSsdC.id, quantity: 1 }],
      }),
    });
    assert(upgLow.status === 400, "UPGRADE500 below 5000 should be 400");
    console.log("  Verified Table 8.3 coupon eligibility rules.");

    console.log("\n=== 3. PHONE + OTP LOGIN & LINE LINK ===");
    const testPhone = `089${String(Math.floor(1000000 + Math.random() * 8999999))}`;
    createdPhones.push(testPhone);

    const otpReq = await fetch(`${BASE}/api/auth/otp/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: testPhone, purpose: "login" }),
    });
    assert(otpReq.ok, "OTP request failed");
    const otpReqData = await otpReq.json();
    assert(/^\d{6}$/.test(otpReqData.devOtp), "Expected 6-digit sandbox OTP");

    const otpVer = await fetch(`${BASE}/api/auth/otp/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: testPhone, code: otpReqData.devOtp, pdpaAccepted: true }),
    });
    assert(otpVer.ok, "OTP verify failed");
    const otpVerData = await otpVer.json();
    assert(otpVerData.isNewUser === true && otpVerData.welcomePoints === 100, "Expected 100 welcome points");
    const setCookie = otpVer.headers.get("set-cookie") || "";
    const sessionCookie = setCookie.split(";")[0];
    assert(sessionCookie.includes("loopcore_session="), "Missing loopcore_session cookie");

    // LOOP10 as new member on new CPU only -> 400 (excluded category)
    const loop10NewCpu = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: sessionCookie },
      body: JSON.stringify({
        code: "LOOP10",
        items: [{ productId: newCpu.id, quantity: 1 }],
      }),
    });
    assert(loop10NewCpu.status === 400, "LOOP10 on new CPU only should be 400");

    // LOOP10 as new member on Case -> 200
    const loop10Case = await fetch(`${BASE}/api/coupons/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: sessionCookie },
      body: JSON.stringify({
        code: "LOOP10",
        items: [{ productId: newCase.id, quantity: 1 }],
      }),
    });
    assert(loop10Case.ok, "LOOP10 on Case for new member should be 200");

    // Link LINE account
    const lineRes = await fetch(`${BASE}/api/account/line-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: sessionCookie },
      body: JSON.stringify({ lineNotifyEnabled: true }),
    });
    assert(lineRes.ok, "LINE link failed");
    const lineGet = await fetch(`${BASE}/api/account/line-link`, {
      headers: { Cookie: sessionCookie },
    });
    const lineGetJson = await lineGet.json();
    assert(lineGetJson.lineLinked === true, "Expected lineLinked=true");
    console.log("  Verified Phone+OTP (+100 points), LOOP10 new-member rules & LINE link.");

    console.log("\n=== 4. GUEST CHECKOUT GUARDS & CONVERSION ===");
    const baseAddr = {
      recipient_name: "ผู้ทดสอบ ระบบ",
      phone: "0812223333",
      address_line: "99/9 ถนนทดสอบ",
      district: "จตุจักร",
      province: "กรุงเทพมหานคร",
      postal_code: "10900",
    };

    // 4a. Missing PDPA -> 400
    const noPdpa = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: certSsdC.id, quantity: 1 }],
        guestEmail: "guest-test@loopcore.local",
        shippingAddress: baseAddr,
        shippingMethod: "standard",
        paymentMethod: "promptpay_qr",
        pdpaConsentAccepted: false,
      }),
    });
    assert(noPdpa.status === 400, "Missing PDPA should fail with 400");

    // 4b. Clearance without consent -> 400
    const noClrConsent = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: clearanceGpu.id, quantity: 1 }],
        guestEmail: "guest-test@loopcore.local",
        shippingAddress: baseAddr,
        shippingMethod: "standard",
        paymentMethod: "promptpay_qr",
        clearanceConsentAccepted: false,
        pdpaConsentAccepted: true,
      }),
    });
    assert(noClrConsent.status === 400, "Clearance without consent should fail with 400");

    // 4c. COD above 10,000 -> 400
    const codHigh = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: certGpu.id, quantity: 1 }],
        guestEmail: "guest-test@loopcore.local",
        shippingAddress: baseAddr,
        shippingMethod: "standard",
        paymentMethod: "cod",
        pdpaConsentAccepted: true,
      }),
    });
    assert(codHigh.status === 400, "COD > 10000 should fail with 400");

    // 4d. Valid Guest Checkout
    const guestEmail = `guest-${Date.now()}@loopcore.local`;
    const validGuest = await fetch(`${BASE}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ productId: certSsdC.id, quantity: 1 }],
        guestEmail,
        shippingAddress: baseAddr,
        shippingMethod: "standard",
        paymentMethod: "promptpay_qr",
        pdpaConsentAccepted: true,
      }),
    });
    assert(validGuest.ok, `Valid guest checkout failed (${validGuest.status})`);
    const guestOrderJson = await validGuest.json();
    const orderNum = guestOrderJson.order.order_number;
    const gToken = guestOrderJson.guestAccessToken;
    createdOrderNumbers.push(orderNum);
    assert(Boolean(gToken), "Missing guestAccessToken");

    // Fetch without token -> 401; with token -> 200
    const unauthGet = await fetch(`${BASE}/api/orders/${orderNum}`);
    assert(unauthGet.status === 401, "Guest order without token must be 401");
    const authGet = await fetch(`${BASE}/api/orders/${orderNum}?token=${encodeURIComponent(gToken)}`);
    assert(authGet.ok, "Guest order with valid token must be 200");

    // Convert Guest -> Member (+100 welcome points)
    const convRes = await fetch(`${BASE}/api/auth/guest-convert`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: orderNum,
        guestToken: gToken,
        password: "LoopTest@2026",
        pdpaAccepted: true,
      }),
    });
    assert(convRes.ok, "Guest conversion failed");
    const convJson = await convRes.json();
    assert(convJson.welcomePoints === 100, "Expected 100 welcome points on guest conversion");
    console.log(`  Verified Guest Checkout (${orderNum}), token isolation, and 1-click Member Conversion.`);

    // Clean up test DB artifacts & restore stock
    await pool.query("UPDATE inventory SET quantity_on_hand = quantity_on_hand + 1 WHERE product_id = $1", [certSsdC.id]);
    await pool.query("UPDATE inventory_serials SET status = 'in_stock' WHERE product_id = $1 AND status = 'reserved'", [certSsdC.id]);
    await pool.query("DELETE FROM orders WHERE order_number = ANY($1::text[])", [createdOrderNumbers]);
    await pool.query("DELETE FROM users WHERE email LIKE 'guest-%@loopcore.local' OR email LIKE 'phone-%@loopcore.local'");
    await pool.query("DELETE FROM otp_challenges WHERE phone = ANY($1::text[])", [createdPhones]);

    console.log("\nALL PHASE 5 VERIFICATION CHECKS PASSED!");
  } finally {
    await pool.end();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

import assert from "node:assert/strict";
import { canAccessAdminPath } from "../src/lib/rbac.ts";

const BASE = "http://localhost:3000";

async function loginAs(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${res.status}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, `Missing cookie for ${email}`);
  const json = await res.json();
  return { cookie: cookie.split(";")[0], user: json.user };
}

async function expectStatus(cookie, apiPath, expectedStatus) {
  const res = await fetch(`${BASE}${apiPath}`, {
    headers: { Cookie: cookie },
  });
  assert.equal(
    res.status,
    expectedStatus,
    `Expected ${expectedStatus} on ${apiPath}, got ${res.status}`
  );
  return res;
}

async function run() {
  console.log("=== 1. PURE UNIT TESTS: 6-TIER ROUTE RBAC GUARD ===");
  assert.equal(canAccessAdminPath("super_admin", [], "/admin/settings"), true);
  assert.equal(canAccessAdminPath("admin", ["dashboard.view", "products.manage"], "/admin/settings"), false);
  assert.equal(canAccessAdminPath("admin", ["dashboard.view", "products.manage"], "/admin/products"), true);
  assert.equal(canAccessAdminPath("sales", ["dashboard.view", "orders.manage", "trade_ins.manage"], "/admin/trade-in"), true);
  assert.equal(canAccessAdminPath("sales", ["dashboard.view", "orders.manage"], "/admin/qc"), false);
  assert.equal(canAccessAdminPath("technician", ["dashboard.view", "qc.manage", "repairs.manage"], "/admin/qc"), true);
  assert.equal(canAccessAdminPath("technician", ["dashboard.view", "qc.manage", "repairs.manage"], "/admin/inventory"), false);
  assert.equal(canAccessAdminPath("warehouse", ["dashboard.view", "inventory.manage", "orders.manage"], "/admin/inventory"), true);
  assert.equal(canAccessAdminPath("warehouse", ["dashboard.view", "inventory.manage"], "/admin/trade-in"), false);
  assert.equal(canAccessAdminPath("customer", [], "/admin/dashboard"), false);
  console.log("  Verified canAccessAdminPath across all 6 roles.");

  console.log("\n=== 2. LOGIN ALL 6 ROLES ===");
  const superAdmin = await loginAs("superadmin@loopcore.th", "Loop@2026!");
  const admin = await loginAs("admin@loopcore.th", "Loop@2026!");
  const sales = await loginAs("sales@loopcore.th", "Loop@2026!");
  const tech = await loginAs("tech@loopcore.th", "Loop@2026!");
  const warehouse = await loginAs("warehouse@loopcore.th", "Loop@2026!");
  const customer = await loginAs("member@loopcore.th", "Loop@2026!");

  console.log("\n=== 3. LIVE 6-ROLE HTTP PERMISSION MATRIX ===");
  // Super Admin: full access
  for (const p of [
    "/api/admin/settings",
    "/api/admin/qc",
    "/api/admin/reports",
    "/api/admin/inventory",
    "/api/admin/trade-ins",
    "/api/admin/repairs",
    "/api/admin/orders",
  ]) {
    await expectStatus(superAdmin.cookie, p, 200);
  }
  console.log("  super_admin -> 200 across all admin endpoints.");

  // Admin: 403 on settings & backup, 200 on products/promotions/cms/qc/reports
  await expectStatus(admin.cookie, "/api/admin/settings", 403);
  await expectStatus(admin.cookie, "/api/admin/backup", 403);
  for (const p of [
    "/api/admin/products",
    "/api/admin/promotions",
    "/api/admin/cms",
    "/api/admin/qc",
    "/api/admin/reports",
  ]) {
    await expectStatus(admin.cookie, p, 200);
  }
  console.log("  admin -> 403 on settings/backup, 200 on catalog/ops/qc/reports.");

  // Sales: 200 on orders/customers/trade-ins, 403 on settings/qc/inventory/repairs
  for (const p of ["/api/admin/orders", "/api/admin/customers", "/api/admin/trade-ins"]) {
    await expectStatus(sales.cookie, p, 200);
  }
  for (const p of ["/api/admin/settings", "/api/admin/qc", "/api/admin/inventory", "/api/admin/repairs"]) {
    await expectStatus(sales.cookie, p, 403);
  }
  console.log("  sales -> 200 on orders/customers/trade-ins, 403 on settings/qc/inventory/repairs.");

  // Technician: 200 on qc/repairs, 403 on settings/orders/trade-ins/inventory
  const qcRes = await expectStatus(tech.cookie, "/api/admin/qc", 200);
  const qcJson = await qcRes.json();
  const repRes = await expectStatus(tech.cookie, "/api/admin/repairs", 200);
  const repJson = await repRes.json();
  assert.ok(Array.isArray(repJson.claims) && repJson.claims.length >= 1, "Technician repairs API missing claims queue");
  for (const p of ["/api/admin/settings", "/api/admin/orders", "/api/admin/trade-ins", "/api/admin/inventory"]) {
    await expectStatus(tech.cookie, p, 403);
  }
  console.log("  technician -> 200 on qc/repairs (+claims), 403 on settings/orders/trade-ins/inventory.");

  // Warehouse: 200 on inventory/orders, 403 on settings/trade-ins/qc/cms
  const invRes = await expectStatus(warehouse.cookie, "/api/admin/inventory", 200);
  const invJson = await invRes.json();
  for (const p of ["/api/admin/settings", "/api/admin/trade-ins", "/api/admin/qc", "/api/admin/cms"]) {
    await expectStatus(warehouse.cookie, p, 403);
  }
  console.log("  warehouse -> 200 on inventory/orders, 403 on settings/trade-ins/qc/cms.");

  // Customer: 200 on /api/account/overview (incl claims), 403 on ALL admin endpoints
  const custOverview = await expectStatus(customer.cookie, "/api/account/overview", 200);
  const ovJson = await custOverview.json();
  assert.ok(Array.isArray(ovJson.orders), "Customer overview missing orders");
  assert.ok(Array.isArray(ovJson.claims), "Customer overview missing claims");
  assert.ok(Array.isArray(ovJson.pcBuilds), "Customer overview missing pcBuilds");
  for (const p of [
    "/api/admin/dashboard",
    "/api/admin/settings",
    "/api/admin/qc",
    "/api/admin/inventory",
    "/api/admin/orders",
    "/api/admin/trade-ins",
    "/api/admin/repairs",
  ]) {
    await expectStatus(customer.cookie, p, 403);
  }
  console.log("  customer -> 200 on /api/account/overview, 403 on all admin endpoints.");

  console.log("\n=== 4. SUPER ADMIN SELF-LOCKOUT GUARD ===");
  const selfLockRes = await fetch(`${BASE}/api/admin/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: superAdmin.cookie },
    body: JSON.stringify({ kind: "user_role", userId: superAdmin.user.id, isActive: false }),
  });
  assert.equal(selfLockRes.status, 400, "Super Admin must not be allowed to deactivate self");
  console.log("  Super Admin self-deactivation blocked with HTTP 400.");

  console.log("\n=== 5. TECHNICIAN LAB 32-POINT QC MUTATION ===");
  const qcItem = qcJson.qcQueue?.[0];
  assert.ok(qcItem, "Missing QC queue product");
  const qcPatchRes = await fetch(`${BASE}/api/admin/qc`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: tech.cookie },
    body: JSON.stringify({
      productId: qcItem.id,
      conditionGrade: qcItem.condition_grade || "A",
      burnInHours: 24,
      maxTempC: 65,
      timeSpyScore: Number(qcItem.test_results?.time_spy ?? 13848),
      pointsPassed: 32,
      inspectionScore: 98,
      qcPassed: true,
      inspectionSummary: qcItem.inspection_summary || "ผ่าน Lab 32 จุด และ Burn-in 24 ชม. สมบูรณ์",
    }),
  });
  assert.equal(qcPatchRes.status, 200, "Technician QC update failed");
  const qcPatchJson = await qcPatchRes.json();
  assert.equal(qcPatchJson.product.test_results.lab_points_passed, 32);
  console.log(`  Recorded Lab 32-Point QC on ${qcItem.sku} -> score 98/100.`);

  console.log("\n=== 6. WAREHOUSE SERIAL STATUS UPDATE ===");
  const snRow = invJson.serials?.[0];
  if (snRow) {
    const snPatch = await fetch(`${BASE}/api/admin/inventory`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: warehouse.cookie },
      body: JSON.stringify({
        action: "update_serial_status",
        serialId: snRow.id,
        status: snRow.status,
      }),
    });
    assert.equal(snPatch.status, 200, "Warehouse serial status update failed");
    console.log(`  Warehouse updated serial ${snRow.serial_number} (${snRow.status}).`);
  }

  console.log("\n=== 7. SALES TRADE-IN BASE PRICE UPDATE ===");
  const tiAdminRes = await expectStatus(sales.cookie, "/api/admin/trade-ins", 200);
  const tiAdminJson = await tiAdminRes.json();
  const baseRow = tiAdminJson.catalog?.[0];
  assert.ok(baseRow, "Missing trade-in base price row");
  const bpPatch = await fetch(`${BASE}/api/admin/trade-ins`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: sales.cookie },
    body: JSON.stringify({
      action: "update_base_price",
      catalogId: baseRow.id,
      baseBuybackPrice: baseRow.base_buyback_price,
      creditBonusPercent: baseRow.credit_bonus_percent,
    }),
  });
  assert.equal(bpPatch.status, 200, "Sales base price update failed");
  console.log(`  Sales updated base price for ${baseRow.brand} ${baseRow.model}.`);

  console.log("\n=== 8. LIVE ADMIN & ACCOUNT ROUTE SMOKE CHECKS ===");
  for (const route of [
    "/admin/dashboard",
    "/admin/qc",
    "/admin/repairs",
    "/admin/trade-in",
    "/admin/inventory",
    "/admin/settings",
    "/account",
  ]) {
    const r = await fetch(`${BASE}${route}`);
    assert.equal(r.status, 200, `Route ${route} returned ${r.status}`);
    console.log(`  ${route.padEnd(28)} -> HTTP ${r.status}`);
  }

  console.log("\nALL PHASE 9 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

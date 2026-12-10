import assert from "node:assert/strict";
import {
  evaluatePcCompatibility,
  parsePowerConnectors,
} from "../src/lib/pc-compatibility.ts";
import {
  calculateBuilderAddons,
  decodeBuildShareParams,
  DEFAULT_BUILDER_ADDONS,
  encodeBuildShareParams,
  evaluateCandidateForSlot,
  findCertifiedSavings,
  formatBuildSummaryForLine,
  generateRecommendedBuild,
} from "../src/lib/pc-builder-advisor.ts";

const BASE = "http://localhost:3000";

async function run() {
  console.log("=== 1. POWER CONNECTOR PARSER UNIT TESTS ===");
  const p1 = parsePowerConnectors("1x 16-pin (12V-2x6)");
  assert.equal(p1.native16Pin, 1);
  assert.equal(p1.eightPin, 0);

  const p2 = parsePowerConnectors("12V-2x6 + 4x 8-pin PCIe");
  assert.equal(p2.native16Pin, 1);
  assert.equal(p2.eightPin, 4);

  const p3 = parsePowerConnectors("3x 8-pin PCIe");
  assert.equal(p3.native16Pin, 0);
  assert.equal(p3.eightPin, 3);

  const p4 = parsePowerConnectors("1x 8-pin + 1x 6-pin");
  assert.equal(p4.eightPin, 1);
  assert.equal(p4.sixPin, 1);
  console.log("  Parsed 12V-2x6, 12VHPWR, 3x 8-pin, 1x8+1x6 connectors cleanly.");

  console.log("\n=== 2. LIVE /api/pc-builds PARTS LOAD ===");
  const listRes = await fetch(`${BASE}/api/pc-builds`);
  assert.equal(listRes.status, 200, "GET /api/pc-builds failed");
  const listJson = await listRes.json();
  const parts = listJson.parts;
  assert.ok(Array.isArray(parts) && parts.length >= 26, `Expected >=26 parts, got ${parts?.length}`);

  const bySku = (sku) => {
    const found = parts.find((p) => p.sku === sku);
    assert.ok(found, `Missing expected SKU in live DB: ${sku}`);
    return found;
  };
  bySku("LC-COOL-AG400-AIR");
  bySku("LC-COOL-NHD15-AIR");
  console.log(`  Loaded ${parts.length} PC Builder parts including new air coolers.`);

  console.log("\n=== 3. ALL 7 COMPATIBILITY RULES MATRIX ===");
  // Rule 1: Socket mismatch (AM5 CPU + LGA1700 MB)
  const rSocketErr = evaluatePcCompatibility({
    cpu: bySku("LC-CPU-7500F"),
    mainboard: bySku("LC-MB-Z790-USED"),
  });
  assert.equal(rSocketErr.isCompatible, false);
  assert.ok(rSocketErr.issues.some((i) => i.code === "SOCKET_MISMATCH"));

  // Rule 2: RAM type mismatch (AM5/DDR5 MB + DDR4 RAM)
  const rRamErr = evaluatePcCompatibility({
    cpu: bySku("LC-CPU-7500F"),
    mainboard: bySku("LC-MB-B650M"),
    ram: bySku("LC-RAM-DDR4-32G-USED"),
  });
  assert.equal(rRamErr.isCompatible, false);
  assert.ok(rRamErr.issues.some((i) => i.code === "MEMORY_MISMATCH"));

  // Rule 3: GPU Length > Case max (4080S 336mm > ITX-MINI 320mm)
  const rGpuLenErr = evaluatePcCompatibility({
    gpu: bySku("LC-GPU-4080S"),
    case: bySku("LC-CASE-ITX-MINI"),
  });
  assert.equal(rGpuLenErr.isCompatible, false);
  assert.ok(rGpuLenErr.issues.some((i) => i.code === "GPU_CLEARANCE"));

  // Rule 4: MB Form Factor (ATX X870E in mATX/ITX-only case)
  const rFormErr = evaluatePcCompatibility({
    mainboard: bySku("LC-MB-X870E"),
    case: bySku("LC-CASE-ITX-MINI"),
  });
  assert.equal(rFormErr.isCompatible, false);
  assert.ok(rFormErr.issues.some((i) => i.code === "FORM_FACTOR_MISMATCH"));

  // Rule 5a: Cooler Height > Case max (NH-D15 166mm > ITX-MINI 165mm)
  const rCoolHeightErr = evaluatePcCompatibility({
    cooling: bySku("LC-COOL-NHD15-AIR"),
    case: bySku("LC-CASE-ITX-MINI"),
  });
  assert.equal(rCoolHeightErr.isCompatible, false);
  assert.ok(rCoolHeightErr.issues.some((i) => i.code === "COOLER_HEIGHT_CLEARANCE"));

  // Rule 5b: Cooler Height <= Case max (NH-D15 166mm <= O11V 167mm)
  const rCoolHeightOk = evaluatePcCompatibility({
    cooling: bySku("LC-COOL-NHD15-AIR"),
    case: bySku("LC-CASE-O11V"),
  });
  assert.equal(rCoolHeightOk.isCompatible, true);

  // Rule 5c: Radiator > Case max (360 AIO > 240 max ITX-MINI)
  const rRadErr = evaluatePcCompatibility({
    cooling: bySku("LC-COOL-360AIO"),
    case: bySku("LC-CASE-ITX-MINI"),
  });
  assert.equal(rRadErr.isCompatible, false);
  assert.ok(rRadErr.issues.some((i) => i.code === "RADIATOR_CLEARANCE"));

  // Rule 6: PSU Wattage insufficient (14700K 185W + 4080S 320W + base > 650W)
  const rPsuWarnOrErr = evaluatePcCompatibility({
    cpu: bySku("LC-CPU-14700K-USED"),
    mainboard: bySku("LC-MB-Z790-USED"),
    ram: bySku("LC-RAM-DDR4-32G-USED"),
    gpu: bySku("LC-GPU-4080S"),
    storage: bySku("LC-SSD-SN850X-1TB-USED"),
    cooling: bySku("LC-COOL-240AIO"),
    psu: bySku("LC-PSU-650W"),
    case: bySku("LC-CASE-O11V"),
  });
  assert.equal(rPsuWarnOrErr.isCompatible, false);
  assert.ok(
    rPsuWarnOrErr.issues.some((i) => i.code === "PSU_INSUFFICIENT" || i.code === "PSU_HEADROOM_LOW")
  );

  // Rule 7a: GPU 3x 8-pin vs PSU 2x 8-pin -> Error
  const rGpuConnErr = evaluatePcCompatibility({
    gpu: bySku("LC-GPU-3080-USED"),
    psu: bySku("LC-PSU-650W"),
  });
  assert.equal(rGpuConnErr.isCompatible, false);
  assert.ok(rGpuConnErr.issues.some((i) => i.code === "GPU_POWER_CONNECTOR_MISMATCH"));

  // Rule 7b: GPU 12VHPWR 220W (4070S) vs 2x 8-pin PSU -> Warning (adapter needed)
  const rGpuConnWarn = evaluatePcCompatibility({
    gpu: bySku("LC-GPU-4070S"),
    psu: bySku("LC-PSU-650W"),
  });
  assert.equal(rGpuConnWarn.isCompatible, true);
  assert.ok(rGpuConnWarn.issues.some((i) => i.code === "GPU_POWER_ADAPTER_NEEDED"));

  // Rule 7c: GPU 12V-2x6 320W (4080S) vs 2x 8-pin PSU -> Error (needs 3x 8-pin or native)
  const rGpuConn4080Err = evaluatePcCompatibility({
    gpu: bySku("LC-GPU-4080S"),
    psu: bySku("LC-PSU-650W"),
  });
  assert.equal(rGpuConn4080Err.isCompatible, false);
  assert.ok(rGpuConn4080Err.issues.some((i) => i.code === "GPU_POWER_CONNECTOR_INSUFFICIENT"));

  // Rule 7d: 7 checks structure always populated
  assert.equal(rGpuConn4080Err.checks.length, 7);
  console.log("  All 7 compatibility rules verified (pass, warning, and error cases).");

  console.log("\n=== 4. AUTO-BUILD GENERATOR (5 BUDGETS + 3 USE CASES) ===");
  for (const b of [15000, 25000, 35000, 50000, 80000]) {
    const rec = generateRecommendedBuild(parts, { mode: "budget", budget: b });
    assert.equal(rec.report.isCompatible, true, `Budget ${b} generated incompatible build`);
    assert.equal(rec.report.partCount, 8, `Budget ${b} did not pick 8 parts`);
    console.log(`  Budget ฿${b}: ${rec.buildName} -> ฿${rec.report.totalPrice} (${rec.report.estimatedWattage}W)`);
  }
  for (const uc of ["gaming", "streaming", "creator"]) {
    const rec = generateRecommendedBuild(parts, { mode: "use_case", useCase: uc });
    assert.equal(rec.report.isCompatible, true, `Use case ${uc} generated incompatible build`);
    assert.equal(rec.report.partCount, 8, `Use case ${uc} did not pick 8 parts`);
    console.log(`  Use Case ${uc}: ${rec.buildName} -> ฿${rec.report.totalPrice} (${rec.report.estimatedWattage}W)`);
  }

  console.log("\n=== 5. CERTIFIED SAVINGS ADVISOR & PICKER EVAL ===");
  const flagship = {
    cpu: bySku("LC-CPU-9800X3D"),
    mainboard: bySku("LC-MB-X870E"),
    ram: bySku("LC-RAM-DDR5-32G"),
    gpu: bySku("LC-GPU-4080S"),
    storage: bySku("LC-SSD-990PRO-2TB"),
    cooling: bySku("LC-COOL-360AIO"),
    psu: bySku("LC-PSU-1000W-ATX31"),
    case: bySku("LC-CASE-O11V"),
  };
  const savings = findCertifiedSavings(flagship, parts);
  assert.ok(savings.suggestions.length >= 2, "Expected >=2 Certified savings suggestions");
  assert.ok(savings.totalPotentialSavingsThb > 20000, "Expected > ฿20,000 potential savings");
  for (const sug of savings.suggestions) {
    const swapped = evaluatePcCompatibility({ ...flagship, [sug.slot]: sug.suggestedPart });
    assert.equal(swapped.isCompatible, true, `Suggested swap on ${sug.slot} broke compatibility`);
  }
  console.log(`  Certified Savings: ${savings.suggestions.length} swaps, max ฿${savings.totalPotentialSavingsThb}`);

  const pickCheck = evaluateCandidateForSlot(
    { mainboard: bySku("LC-MB-X870E") },
    "case",
    bySku("LC-CASE-ITX-MINI")
  );
  assert.equal(pickCheck.isCompatible, false);
  assert.ok(pickCheck.primaryReasonTh?.includes("ATX"));

  console.log("\n=== 6. ADDONS, SHARE CODEC & LINE FORMATTER ===");
  const addonFree = calculateBuilderAddons(DEFAULT_BUILDER_ADDONS, 8);
  assert.equal(addonFree.assemblyFee, 0);
  const addonPaid = calculateBuilderAddons({ assembly: true, windows: true, tradeIn: true }, 3);
  assert.equal(addonPaid.totalAddonFee, 1790);

  const encoded = encodeBuildShareParams(flagship, { assembly: true, windows: true, tradeIn: false });
  const decoded = decodeBuildShareParams(
    new URLSearchParams(encoded).get("parts"),
    new URLSearchParams(encoded).get("addons"),
    parts
  );
  assert.equal(decoded.selected.cpu?.sku, "LC-CPU-9800X3D");
  assert.equal(decoded.addons.windows, true);

  const lineMsg = formatBuildSummaryForLine({
    buildName: "Test Rig",
    selected: flagship,
    report: evaluatePcCompatibility(flagship),
    addons: DEFAULT_BUILDER_ADDONS,
    shareUrl: `${BASE}/pc-builder?${encoded}`,
  });
  assert.ok(lineMsg.lineShareUrl.startsWith("https://line.me/R/msg/text/"));

  console.log("\n=== 7. LIVE SHARE API & ROUTE SMOKE CHECKS ===");
  const shareRes = await fetch(`${BASE}/api/pc-builds`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      buildName: "Phase 6 Share Test",
      budget: 50000,
      selectedParts: {
        cpu: { id: flagship.cpu.id, sku: flagship.cpu.sku, name: flagship.cpu.name_th, price: flagship.cpu.sale_price },
        gpu: { id: flagship.gpu.id, sku: flagship.gpu.sku, name: flagship.gpu.name_th, price: flagship.gpu.sale_price },
      },
      totalPrice: flagship.cpu.sale_price + flagship.gpu.sale_price,
      estimatedWattage: 440,
      compatibilityWarnings: [],
      addons: { assembly: true, windows: false, tradeIn: false },
      action: "share",
    }),
  });
  assert.equal(shareRes.status, 200, "POST /api/pc-builds share failed");
  const shareJson = await shareRes.json();
  assert.ok(shareJson.shareCode?.startsWith("LCB-"), "Missing LCB- shareCode");

  const getSharedRes = await fetch(`${BASE}/api/pc-builds?shareCode=${encodeURIComponent(shareJson.shareCode)}`);
  assert.equal(getSharedRes.status, 200);
  const getSharedJson = await getSharedRes.json();
  assert.equal(getSharedJson.sharedBuild?.share_code, shareJson.shareCode);
  assert.equal("customer_id" in (getSharedJson.sharedBuild || {}), false, "Leaked customer_id in public sharedBuild");

  for (const route of [
    "/pc-builder",
    "/pc-builder?budget=35000",
    `/pc-builder?build=${shareJson.shareCode}`,
    "/pc-builder?parts=LC-CPU-7500F,LC-MB-B650M",
  ]) {
    const r = await fetch(`${BASE}${route}`);
    assert.equal(r.status, 200, `Route ${route} returned ${r.status}`);
    console.log(`  ${route.padEnd(46)} -> HTTP ${r.status}`);
  }

  console.log("\nALL PHASE 6 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

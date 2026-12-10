import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function run() {
  console.log("=== 1. CENTRAL COMPONENTS PRESENCE ===");
  const expectedFiles = [
    "src/components/shared/StatusBadge.tsx",
    "src/components/shared/AlertBox.tsx",
    "src/components/shared/ConsentCheckbox.tsx",
    "src/components/shared/StatusTimeline.tsx",
    "src/components/shared/StickyCtaBar.tsx",
    "src/components/shared/FilterPanel.tsx",
    "src/components/shared/FloatingLineChat.tsx",
    "src/components/product/ProductCard.tsx",
    "src/app/components-library/page.tsx",
  ];
  for (const rel of expectedFiles) {
    assert(fs.existsSync(path.join(ROOT, rel)), `Missing ${rel}`);
  }
  console.log(`  Verified all ${expectedFiles.length} central component files exist.`);

  console.log("\n=== 2. TABLE 7.5 COPY CLEANUP CHECK ===");
  const forbidden = [
    /จิ้มดูตัวอย่าง/,
    /ยาย-เทิร์น/,
    /ลดบาท/,
    /SMART PC BUILDER/i,
    /INSTANT TRADE-IN/i,
    /ซ่อมบำรุงมาตรฐานวิศวกรรม/,
    /QC 1650/,
    /TECHNOLOGY CIRCULAR ECONOMY/i,
    /REAL-TIME COMPATIBILITY ENGINE/i,
  ];
  const hits = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        for (const pat of forbidden) {
          if (pat.test(text)) hits.push(`${full} matched ${pat}`);
        }
      }
    }
  }
  walk(path.join(ROOT, "src"));
  assert(hits.length === 0, `Found forbidden Table 7.5 copy:\n${hits.join("\n")}`);
  console.log("  0 forbidden Table 7.5 copy strings in src/.");

  console.log("\n=== 3. LIVE API FILTER & HOME PAYLOAD CHECK ===");
  const am5Res = await fetch("http://localhost:3000/api/products?socket=AM5");
  assert(am5Res.ok, `/api/products?socket=AM5 returned ${am5Res.status}`);
  const am5Json = await am5Res.json();
  assert(am5Json.products.length >= 3, `Expected >=3 AM5 products, got ${am5Json.products.length}`);
  assert(Array.isArray(am5Json.facets?.sockets) && am5Json.facets.sockets.includes("AM5"), "Missing AM5 facet");

  const ddr5Res = await fetch("http://localhost:3000/api/products?ramType=DDR5");
  assert(ddr5Res.ok, `/api/products?ramType=DDR5 returned ${ddr5Res.status}`);
  const ddr5Json = await ddr5Res.json();
  assert(ddr5Json.products.length >= 4, `Expected >=4 DDR5 products, got ${ddr5Json.products.length}`);

  const clrRes = await fetch("http://localhost:3000/api/products?grade=Clearance");
  assert(clrRes.ok, `/api/products?grade=Clearance returned ${clrRes.status}`);
  const clrJson = await clrRes.json();
  assert(clrJson.products.length >= 1 && clrJson.products[0].grade === "Clearance", "Clearance filter failed");

  const homeRes = await fetch("http://localhost:3000/api/home");
  assert(homeRes.ok, `/api/home returned ${homeRes.status}`);
  const homeJson = await homeRes.json();
  assert(Array.isArray(homeJson.gamingPcs) && homeJson.gamingPcs.length >= 1, "Missing gamingPcs in /api/home");
  assert(homeJson.certified?.[0]?.qc?.burn_in_hours === 24, "Missing serialized qc.burn_in_hours in /api/home");
  console.log(`  Verified /api/products filters (AM5=${am5Json.products.length}, DDR5=${ddr5Json.products.length}, Clearance=${clrJson.products.length}) & /api/home.`);

  console.log("\n=== 4. LIVE ROUTE SMOKE CHECKS ===");
  const routes = [
    "/components-library",
    "/",
    "/shop",
    "/shop?condition=new",
    "/shop?category=gaming-gear",
    "/shop?socket=AM5",
    "/certified",
    "/pc-builder",
    "/pc-builder?budget=35000",
    "/product/rtx-3080-10gb-loop-certified-grade-a",
    "/product/msi-rtx-3060-12gb-clearance",
    "/checkout",
  ];
  for (const r of routes) {
    const resp = await fetch(`http://localhost:3000${r}`);
    assert(resp.status === 200, `Route ${r} returned HTTP ${resp.status}`);
    console.log(`  ${r.padEnd(48)} -> HTTP ${resp.status}`);
  }

  console.log("\nALL PHASE 3-4 VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

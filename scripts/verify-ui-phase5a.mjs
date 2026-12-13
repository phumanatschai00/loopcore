import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(msg);
  }
}

function checkStatic() {
  const storeQueriesPath = path.join(ROOT, "src", "lib", "store-queries.ts");
  assert(fs.existsSync(storeQueriesPath), "Missing src/lib/store-queries.ts");

  const pages = [
    "src/app/page.tsx",
    "src/app/shop/page.tsx",
    "src/app/certified/page.tsx",
    "src/app/pc-builder/page.tsx",
    "src/app/trade-in/page.tsx",
    "src/app/services/page.tsx",
  ];

  for (const rel of pages) {
    const full = path.join(ROOT, rel);
    assert(fs.existsSync(full), `Missing Server Component page: ${rel}`);
    const content = fs.readFileSync(full, "utf8");
    assert(
      !/^\s*["']use client["']\s*;?/m.test(content),
      `Server Component ${rel} must NOT have "use client"`
    );
  }

  const clients = [
    "src/components/home/HomeClient.tsx",
    "src/components/shop/ShopClient.tsx",
    "src/components/certified/CertifiedClient.tsx",
    "src/components/pc-builder/PcBuilderClient.tsx",
    "src/components/trade-in/TradeInClient.tsx",
    "src/components/services/ServicesClient.tsx",
  ];

  for (const rel of clients) {
    const full = path.join(ROOT, rel);
    assert(fs.existsSync(full), `Missing Client Island: ${rel}`);
    const content = fs.readFileSync(full, "utf8").trimStart();
    assert(
      content.startsWith('"use client"') || content.startsWith("'use client'"),
      `Client Island ${rel} must start with "use client"`
    );
  }

  console.log("[PASS] Static Phase 5A checks passed (store-queries, 6 Server pages, 6 Client islands).");
}

async function checkLiveSsr() {
  const routes = [
    "/",
    "/shop",
    "/shop?socket=AM5",
    "/certified",
    "/pc-builder",
    "/trade-in",
    "/services",
  ];

  const htmlByRoute = {};

  for (const route of routes) {
    const res = await fetch(`${BASE_URL}${route}`, {
      headers: { Accept: "text/html" },
    });
    assert(res.status === 200, `Expected HTTP 200 for ${route}, got ${res.status}`);
    htmlByRoute[route] = await res.text();
  }

  for (const route of ["/", "/shop", "/certified"]) {
    const html = htmlByRoute[route];
    assert(
      !html.includes("animate-pulse"),
      `SSR HTML for ${route} must not contain animate-pulse skeleton`
    );
    const hasRealProductContent =
      html.includes("LOOP Certified") || html.includes("RTX") || html.includes("฿");
    assert(
      hasRealProductContent,
      `SSR HTML for ${route} must contain real DB-backed product content (LOOP Certified / RTX / ฿)`
    );
  }

  const homeHtml = htmlByRoute["/"];
  const expectedSections = [
    "hero",
    "trust-pillars",
    "budget-selector",
    "certified-new-arrivals",
    "ready-to-ship-pcs",
    "trade-in-estimator",
    "grade-standards",
    "reviews",
  ];

  let prevIdx = -1;
  for (const sectionName of expectedSections) {
    const marker = `data-section="${sectionName}"`;
    const idx = homeHtml.indexOf(marker);
    assert(idx !== -1, `Home SSR HTML missing ${marker}`);
    assert(
      idx > prevIdx,
      `Home SSR HTML section "${sectionName}" is out of order (index ${idx} <= ${prevIdx})`
    );
    prevIdx = idx;
  }

  const footerIdx = homeHtml.indexOf("<footer", prevIdx);
  assert(
    footerIdx !== -1 && footerIdx > prevIdx,
    "Home SSR HTML missing <footer> after the 8 locked sections"
  );

  console.log("[PASS] Live SSR Phase 5A checks passed (7 routes HTTP 200, real DB HTML, 0 animate-pulse, 8 locked sections).");
}

async function main() {
  checkStatic();
  await checkLiveSsr();
  console.log("ALL PHASE 5A CHECKS PASSED");
}

main().catch((err) => {
  console.error("PHASE 5A VERIFICATION FAILED:", err.message);
  process.exit(1);
});

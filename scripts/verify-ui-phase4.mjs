import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hexToRgb(hex1));
  const l2 = luminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(message);
  }
}

function readRel(relPath) {
  const fullPath = path.join(ROOT, relPath);
  assert(fs.existsSync(fullPath), `Missing required file: ${relPath}`);
  return fs.readFileSync(fullPath, "utf8");
}

function runContrastAudit() {
  console.log("=== Phase 4 WCAG 2.2 AA Dark-Mode Contrast Audit ===");
  const globalsCss = readRel("src/app/globals.css");
  const tokenRegex = /--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g;
  const tokens = {};
  let m;
  while ((m = tokenRegex.exec(globalsCss)) !== null) {
    tokens[m[1]] = m[2];
  }

  const requiredTokens = [
    "bg",
    "surface",
    "text",
    "text-muted",
    "primary",
    "primary-hover",
    "primary-foreground",
    "accent",
    "accent-foreground",
    "border-strong",
    "grade-a-text",
    "grade-b-text",
    "grade-c-text",
    "clearance-text",
    "danger-text",
  ];
  for (const t of requiredTokens) {
    assert(tokens[t], `Missing CSS hex token --${t} in src/app/globals.css`);
  }

  const textTokens = [
    "text",
    "text-muted",
    "grade-a-text",
    "grade-b-text",
    "grade-c-text",
    "clearance-text",
    "danger-text",
  ];

  const aaChecks = [];
  for (const fg of textTokens) {
    aaChecks.push([`--${fg} on --bg`, tokens[fg], tokens["bg"], 4.5]);
    aaChecks.push([`--${fg} on --surface`, tokens[fg], tokens["surface"], 4.5]);
  }
  aaChecks.push([
    "--primary-foreground on --primary",
    tokens["primary-foreground"],
    tokens["primary"],
    4.5,
  ]);
  aaChecks.push([
    "--primary-foreground on --primary-hover",
    tokens["primary-foreground"],
    tokens["primary-hover"],
    4.5,
  ]);
  aaChecks.push([
    "--accent-foreground on --accent",
    tokens["accent-foreground"],
    tokens["accent"],
    4.5,
  ]);
  aaChecks.push([
    "--border-strong on --bg",
    tokens["border-strong"],
    tokens["bg"],
    3.0,
  ]);
  aaChecks.push([
    "--border-strong on --surface",
    tokens["border-strong"],
    tokens["surface"],
    3.0,
  ]);

  for (const [label, fg, bg, minRatio] of aaChecks) {
    const ratio = contrastRatio(fg, bg);
    console.log(`${label}: ${fg} on ${bg} -> ${ratio.toFixed(2)}:1 (min ${minRatio}:1)`);
    assert(
      ratio >= minRatio,
      `WCAG 2.2 AA contrast failure for ${label}: ${ratio.toFixed(2)}:1 < ${minRatio}:1`
    );
  }
  console.log(`PASS: All ${aaChecks.length} dark-mode contrast checks meet WCAG 2.2 AA`);
}

function runStaticAriaAndBottomBarChecks() {
  console.log("=== Phase 4 Static ARIA, Focus-Trap & Bottom-Bar Checks ===");

  // 1. use-focus-trap.ts
  const focusTrapSrc = readRel("src/lib/use-focus-trap.ts");
  assert(
    focusTrapSrc.includes("export function useFocusTrap"),
    "src/lib/use-focus-trap.ts must export useFocusTrap"
  );
  for (const keyword of ["Escape", "Tab", "focus"]) {
    assert(
      focusTrapSrc.includes(keyword),
      `src/lib/use-focus-trap.ts must handle ${keyword}`
    );
  }
  console.log("PASS: src/lib/use-focus-trap.ts contract verified");

  // 2. StoreNavbar.tsx & AdminShell.tsx drawer ARIA & useFocusTrap
  for (const relPath of [
    "src/components/layout/StoreNavbar.tsx",
    "src/components/admin/AdminShell.tsx",
  ]) {
    const src = readRel(relPath);
    for (const attr of [
      "aria-expanded",
      "aria-controls",
      'role="dialog"',
      'aria-modal="true"',
      "useFocusTrap",
    ]) {
      assert(src.includes(attr), `${relPath} must include ${attr}`);
    }
  }
  console.log("PASS: StoreNavbar.tsx and AdminShell.tsx have drawer ARIA & useFocusTrap");

  // 3. FilterPanel.tsx & HomeClient.tsx label[htmlFor] + FilterPanel semantics
  for (const relPath of [
    "src/components/shared/FilterPanel.tsx",
    "src/components/home/HomeClient.tsx",
  ]) {
    const src = readRel(relPath);
    const labelRegex = /<label\b([^>]*)>/g;
    let lm;
    const missingHtmlFor = [];
    while ((lm = labelRegex.exec(src)) !== null) {
      if (!/\bhtmlFor\s*=/.test(lm[1])) {
        missingHtmlFor.push(lm[0]);
      }
    }
    assert(
      missingHtmlFor.length === 0,
      `${relPath} has ${missingHtmlFor.length} <label> tag(s) lacking htmlFor: ${missingHtmlFor.join(", ")}`
    );
  }

  const filterPanelSrc = readRel("src/components/shared/FilterPanel.tsx");
  for (const semantic of ["<fieldset", "<legend", "aria-pressed"]) {
    assert(
      filterPanelSrc.includes(semantic),
      `src/components/shared/FilterPanel.tsx must use ${semantic}`
    );
  }
  console.log("PASS: FilterPanel.tsx & HomeClient.tsx labels and FilterPanel semantics verified");

  // 4. Bottom-bar coordination
  const globalsCss = readRel("src/app/globals.css");
  assert(
    globalsCss.includes("--sticky-cta-offset") &&
      globalsCss.includes("--compare-bar-offset"),
    "src/app/globals.css must define --sticky-cta-offset and --compare-bar-offset"
  );

  const stickyCtaSrc = readRel("src/components/shared/StickyCtaBar.tsx");
  assert(
    stickyCtaSrc.includes("dataset.stickyCta"),
    "src/components/shared/StickyCtaBar.tsx must coordinate dataset.stickyCta"
  );

  const compareBarSrc = readRel("src/components/product/CompareBar.tsx");
  assert(
    compareBarSrc.includes("dataset.compareBar"),
    "src/components/product/CompareBar.tsx must coordinate dataset.compareBar"
  );

  const floatingLineSrc = readRel("src/components/shared/FloatingLineChat.tsx");
  assert(
    floatingLineSrc.includes("--sticky-cta-offset") &&
      floatingLineSrc.includes("--compare-bar-offset"),
    "src/components/shared/FloatingLineChat.tsx must reference --sticky-cta-offset and --compare-bar-offset"
  );

  const storeFooterSrc = readRel("src/components/layout/StoreFooter.tsx");
  assert(
    storeFooterSrc.includes("pb-24 lg:pb-0"),
    "src/components/layout/StoreFooter.tsx must include pb-24 lg:pb-0"
  );
  console.log("PASS: Bottom-bar coordination verified across CSS and components");
}

async function main() {
  runContrastAudit();
  runStaticAriaAndBottomBarChecks();

  if (process.env.SKIP_LIVE === "1") {
    console.log("SKIP_LIVE=1 set; skipping live HTTP smoke checks.");
    console.log("PHASE 4 UI VERIFICATION PASSED (STATIC)");
    return;
  }

  console.log("=== Phase 4 Live HTTP Smoke Checks ===");
  const routes = [
    "/",
    "/shop",
    "/certified",
    "/product/rtx-3080-10gb-loop-certified-grade-a",
    "/pc-builder",
    "/checkout",
    "/admin/dashboard",
  ];
  for (const r of routes) {
    const res = await fetch(`${BASE_URL}${r}`);
    if (!res.ok) {
      throw new Error(`Route ${r} returned ${res.status}`);
    }
    console.log(`GET ${r} -> ${res.status}`);
  }
  console.log("PHASE 4 UI VERIFICATION PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

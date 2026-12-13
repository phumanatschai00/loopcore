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

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      walk(full, results);
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      results.push({ full, rel });
    }
  }
  return results;
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(message);
  }
}

function runStaticChecks() {
  console.log("=== Phase 2 Static & Token Checks ===");

  // 1. SectionHeader.tsx exists
  const sectionHeaderPath = path.join(SRC_DIR, "components", "shared", "SectionHeader.tsx");
  assert(fs.existsSync(sectionHeaderPath), "Missing src/components/shared/SectionHeader.tsx");
  const sectionHeaderSrc = fs.readFileSync(sectionHeaderPath, "utf8");
  assert(
    sectionHeaderSrc.includes("export function SectionHeader") &&
      sectionHeaderSrc.includes("export interface SectionHeaderProps"),
    "SectionHeader.tsx must export SectionHeader and SectionHeaderProps"
  );
  console.log("PASS: SectionHeader.tsx exists and exports expected contract");

  // 2. globals.css checks
  const globalsPath = path.join(SRC_DIR, "app", "globals.css");
  const globalsCss = fs.readFileSync(globalsPath, "utf8");

  assert(
    /--input:\s*var\(--border-strong\)\s*;/.test(globalsCss),
    "globals.css must set --input: var(--border-strong);"
  );
  assert(
    /\.font-mono\s*\{[^}]*font-variant-numeric:\s*tabular-nums\s*;/.test(globalsCss),
    "globals.css must enforce font-variant-numeric: tabular-nums; on .font-mono"
  );
  for (const cls of [".type-display", ".type-h1", ".type-h2"]) {
    const re = new RegExp(`\\${cls}\\s*\\{[^}]*font-family:\\s*var\\(--font-heading\\)\\s*;`);
    assert(re.test(globalsCss), `globals.css ${cls} must include font-family: var(--font-heading);`);
  }
  assert(
    /@layer base[\s\S]*a\[href\][\s\S]*select:not\(:disabled\)[\s\S]*input\[type="checkbox"\]:not\(:disabled\)[\s\S]*input\[type="radio"\]:not\(:disabled\)[\s\S]*cursor:\s*pointer\s*;/.test(
      globalsCss
    ),
    "globals.css @layer base must include expanded cursor: pointer rules"
  );
  assert(
    /@layer base[\s\S]*button:disabled,\s*input:disabled,\s*select:disabled,\s*textarea:disabled\s*\{[^}]*cursor:\s*not-allowed\s*;/.test(
      globalsCss
    ),
    "globals.css @layer base must include cursor: not-allowed for disabled controls"
  );
  console.log("PASS: globals.css tokens, typography, tabular-nums, and cursor rules");

  // 3. WCAG 1.4.11 contrast for --border-strong on --bg and --surface >= 3.0:1
  const tokenRegex = /--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g;
  const tokens = {};
  let m;
  while ((m = tokenRegex.exec(globalsCss)) !== null) {
    tokens[m[1]] = m[2];
  }
  assert(tokens["border-strong"], "Missing --border-strong hex token in globals.css");
  assert(tokens["bg"], "Missing --bg hex token in globals.css");
  assert(tokens["surface"], "Missing --surface hex token in globals.css");

  const borderOnBg = contrastRatio(tokens["border-strong"], tokens["bg"]);
  const borderOnSurface = contrastRatio(tokens["border-strong"], tokens["surface"]);
  console.log(
    `--border-strong (${tokens["border-strong"]}) on --bg (${tokens["bg"]}): ${borderOnBg.toFixed(2)}:1`
  );
  console.log(
    `--border-strong (${tokens["border-strong"]}) on --surface (${tokens["surface"]}): ${borderOnSurface.toFixed(2)}:1`
  );
  assert(borderOnBg >= 3.0, `WCAG 1.4.11 failure: --border-strong on --bg is ${borderOnBg.toFixed(2)}:1 < 3.0:1`);
  assert(
    borderOnSurface >= 3.0,
    `WCAG 1.4.11 failure: --border-strong on --surface is ${borderOnSurface.toFixed(2)}:1 < 3.0:1`
  );

  // 4. UI primitives touch-target checks
  const buttonSrc = fs.readFileSync(path.join(SRC_DIR, "components", "ui", "button.tsx"), "utf8");
  assert(buttonSrc.includes("border-[var(--border-strong)]"), "button.tsx outline must use border-[var(--border-strong)]");
  assert(buttonSrc.includes("h-11 min-h-11") && buttonSrc.includes("size-11"), "button.tsx must use 44px default/icon touch targets");

  const inputSrc = fs.readFileSync(path.join(SRC_DIR, "components", "ui", "input.tsx"), "utf8");
  assert(inputSrc.includes("h-11 min-h-11"), "input.tsx must use h-11 min-h-11");

  const selectSrc = fs.readFileSync(path.join(SRC_DIR, "components", "ui", "select.tsx"), "utf8");
  assert(
    selectSrc.includes("data-[size=default]:h-11") &&
      selectSrc.includes("data-[size=sm]:h-9") &&
      selectSrc.includes("min-h-[40px]"),
    "select.tsx must use h-11/h-9 triggers and min-h-[40px] items"
  );

  const textareaSrc = fs.readFileSync(path.join(SRC_DIR, "components", "ui", "textarea.tsx"), "utf8");
  assert(textareaSrc.includes("min-h-24"), "textarea.tsx must use min-h-24");
  console.log("PASS: UI primitives touch targets and border tokens");

  // 5. StoreNavbar.tsx has 0 px-3 sm:px-6 mismatches
  const navbarPath = path.join(SRC_DIR, "components", "layout", "StoreNavbar.tsx");
  const navbarSrc = fs.readFileSync(navbarPath, "utf8");
  assert(
    !navbarSrc.includes("px-3 sm:px-6"),
    "StoreNavbar.tsx must have 0 px-3 sm:px-6 container padding mismatches"
  );
  console.log("PASS: StoreNavbar.tsx container padding aligned");

  // 6. StoreFooter.tsx has 0 #facebook/#youtube/#instagram dead anchors
  const footerPath = path.join(SRC_DIR, "components", "layout", "StoreFooter.tsx");
  const footerSrc = fs.readFileSync(footerPath, "utf8");
  assert(
    !/#(facebook|youtube|instagram)\b/.test(footerSrc),
    "StoreFooter.tsx must have 0 #facebook/#youtube/#instagram dead anchors"
  );
  console.log("PASS: StoreFooter.tsx has 0 dead social anchors");

  // 7. FilterPanel.tsx, HomeClient.tsx, ProductDetailClient.tsx inputs/selects use border-[var(--border-strong)]
  for (const rel of [
    "src/components/shared/FilterPanel.tsx",
    "src/components/home/HomeClient.tsx",
    "src/components/product/ProductDetailClient.tsx",
  ]) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert(
      content.includes("border-[var(--border-strong)]"),
      `${rel} inputs/selects must use border-[var(--border-strong)]`
    );
  }
  console.log("PASS: FilterPanel, HomeClient, ProductDetailClient use border-[var(--border-strong)]");

  // 8. Phase 1 hygiene checks across src/
  const files = walk(SRC_DIR);
  const allowedAccentFiles = new Set([
    "src/app/globals.css",
    "src/components/ui/dropdown-menu.tsx",
    "src/components/ui/select.tsx",
  ]);
  const violations = [];
  for (const { full, rel } of files) {
    const content = fs.readFileSync(full, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      const ln = idx + 1;
      if (!allowedAccentFiles.has(rel) && /(?:var\(--accent|bg-accent|text-accent)/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed accent usage -> ${line.trim()}`);
      }
      if (rel !== "src/app/globals.css" && /#[0-9a-fA-F]{3,8}\b/.test(line)) {
        violations.push(`${rel}:${ln}: hardcoded hex -> ${line.trim()}`);
      }
      if (/(?:transition-all|backdrop-blur|animate-ping|loop-beacon|loop-blur-in)/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed motion/blur -> ${line.trim()}`);
      }
      if (/(?<![\w:-])animate-pulse/.test(line)) {
        violations.push(`${rel}:${ln}: bare animate-pulse -> ${line.trim()}`);
      }
      if (rel.endsWith(".tsx") && /[✓✗]/.test(line)) {
        violations.push(`${rel}:${ln}: literal checkmark/cross -> ${line.trim()}`);
      }
    });
  }
  assert(
    violations.length === 0,
    `Found ${violations.length} Phase 1 hygiene violations:\n${violations.join("\n")}`
  );
  console.log(`PASS: Phase 1 hygiene clean across ${files.length} files`);
}

async function runLiveChecks() {
  runStaticChecks();
  if (process.env.SKIP_LIVE === "1") {
    console.log("SKIP_LIVE=1 set; skipping live HTTP smoke checks.");
    return;
  }
  console.log("=== Phase 2 Live HTTP Smoke Checks ===");
  const routes = [
    "/",
    "/shop",
    "/product/rtx-3080-10gb-loop-certified-grade-a",
    "/admin/dashboard",
  ];
  for (const r of routes) {
    const res = await fetch(`${BASE_URL}${r}`);
    if (!res.ok) {
      throw new Error(`Route ${r} returned ${res.status}`);
    }
    console.log(`GET ${r} -> ${res.status}`);
  }
  console.log("PHASE 2 UI VERIFICATION PASSED");
}

runLiveChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});

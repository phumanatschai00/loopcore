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

function main() {
  const globalsPath = path.join(SRC_DIR, "app", "globals.css");
  const globalsCss = fs.readFileSync(globalsPath, "utf8");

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
    "ring",
    "border-strong",
    "grade-a-text",
    "grade-b-text",
    "grade-c-text",
    "clearance-text",
    "danger-text",
  ];
  for (const t of requiredTokens) {
    if (!tokens[t]) {
      throw new Error(`Missing CSS token --${t} in globals.css`);
    }
  }

  const contrastChecks = [
    ["primary-foreground on primary", tokens["primary-foreground"], tokens["primary"]],
    ["accent-foreground on accent", tokens["accent-foreground"], tokens["accent"]],
    ["text on bg", tokens["text"], tokens["bg"]],
    ["text-muted on bg", tokens["text-muted"], tokens["bg"]],
    ["grade-a-text on surface", tokens["grade-a-text"], tokens["surface"]],
    ["grade-b-text on surface", tokens["grade-b-text"], tokens["surface"]],
    ["grade-c-text on surface", tokens["grade-c-text"], tokens["surface"]],
    ["clearance-text on surface", tokens["clearance-text"], tokens["surface"]],
    ["danger-text on surface", tokens["danger-text"], tokens["surface"]],
  ];

  console.log("=== Phase 1A Contrast Audit ===");
  for (const [label, fg, bg] of contrastChecks) {
    const ratio = contrastRatio(fg, bg);
    console.log(`${label}: ${fg} on ${bg} -> ${ratio.toFixed(2)}:1`);
    if (ratio < 4.5) {
      throw new Error(`Contrast failure for ${label}: ${ratio.toFixed(2)}:1 < 4.5:1`);
    }
  }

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
      if (
        !allowedAccentFiles.has(rel) &&
        /(?:var\(--accent|bg-accent|text-accent)/.test(line)
      ) {
        violations.push(`${rel}:${ln}: disallowed accent usage -> ${line.trim()}`);
      }
      if (rel !== "src/app/globals.css" && /#[0-9a-fA-F]{3,8}\b/.test(line)) {
        violations.push(`${rel}:${ln}: hardcoded hex -> ${line.trim()}`);
      }
      if (
        /(?:transition-all|backdrop-blur|animate-ping|loop-beacon|loop-blur-in)/.test(
          line
        )
      ) {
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

  if (violations.length > 0) {
    throw new Error(`Found ${violations.length} Phase 1 violations:\n${violations.join("\n")}`);
  }
  console.log(`Scanned ${files.length} files (Storefront + Admin): 0 accent leaks, 0 hexes, 0 motion/pulse violations, 0 literal checkmarks.`);
}

async function runLiveChecks() {
  main();
  const routes = [
    "/",
    "/shop",
    "/pc-builder",
    "/checkout",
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
  const otpRes = await fetch(`${BASE_URL}/api/auth/otp/request`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone: "12345" }),
  });
  const otpJson = await otpRes.json();
  const expectedMsg = "กรอกเบอร์มือถือ 10 หลัก ขึ้นต้นด้วย 06, 08 หรือ 09";
  if (otpRes.status !== 400 || !JSON.stringify(otpJson).includes(expectedMsg)) {
    throw new Error(`Unexpected OTP validation response: ${otpRes.status} ${JSON.stringify(otpJson)}`);
  }
  console.log(`POST /api/auth/otp/request (invalid phone) -> 400 "${expectedMsg}"`);
  console.log("PHASE 1A UI VERIFICATION PASSED");
}

runLiveChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});

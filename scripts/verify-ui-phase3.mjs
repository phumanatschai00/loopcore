import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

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

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (match) =>
    match.replace(/[^\r\n]/g, " ")
  );
}

function runStaticChecks() {
  console.log("=== Phase 3 Terminal Motion Audit ===");

  // 1. package.json: 0 framer-motion / motion dependency
  const pkgPath = path.join(ROOT, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };
  assert(
    !("framer-motion" in allDeps) && !("motion" in allDeps),
    "package.json must not contain framer-motion or motion dependencies"
  );
  console.log("PASS: No framer-motion or motion dependency in package.json");

  // 2. globals.css checks
  const globalsPath = path.join(SRC_DIR, "app", "globals.css");
  const globalsCss = fs.readFileSync(globalsPath, "utf8");
  const globalsNoComments = stripCssComments(globalsCss);

  assert(
    /--ease-emil:\s*cubic-bezier\(0\.2,\s*0,\s*0,\s*1\)\s*;/.test(globalsCss),
    "globals.css must define --ease-emil: cubic-bezier(0.2, 0, 0, 1);"
  );
  assert(
    /--ease-smooth:\s*cubic-bezier\(0\.22,\s*1,\s*0\.36,\s*1\)\s*;/.test(globalsCss),
    "globals.css must keep --ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);"
  );
  assert(
    !/--ease-spring\b/.test(globalsNoComments),
    "globals.css must not define --ease-spring"
  );

  // 0 bare `ease` outside comments in globals.css
  const bareEaseMatches = [];
  globalsNoComments.split(/\r?\n/).forEach((line, idx) => {
    if (/(?<!-)\bease\b(?!-)/.test(line)) {
      bareEaseMatches.push(`src/app/globals.css:${idx + 1}: bare ease -> ${line.trim()}`);
    }
  });
  assert(
    bareEaseMatches.length === 0,
    `Found bare ease in globals.css:\n${bareEaseMatches.join("\n")}`
  );

  // Universal prefers-reduced-motion override
  assert(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation-duration:\s*0\.01ms\s*!important/.test(
      globalsCss
    ),
    "globals.css must include universal @media (prefers-reduced-motion: reduce) rule with animation-duration: 0.01ms !important"
  );
  console.log("PASS: globals.css motion tokens, zero bare ease, and universal reduced-motion rule");

  // 3. Scan 100% of src/
  const files = walk(SRC_DIR);
  const violations = [];
  const heroEnterFiles = [];

  for (const { full, rel } of files) {
    const raw = fs.readFileSync(full, "utf8");
    const content = rel.endsWith(".css") ? stripCssComments(raw) : raw;
    const lines = content.split(/\r?\n/);

    if (/\bloop-hero-enter\b/.test(content)) {
      heroEnterFiles.push(rel);
    }

    lines.forEach((line, idx) => {
      const ln = idx + 1;

      if (/\btransition-all\b/.test(line) || /transition-\[width\]/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed transition (transition-all / transition-[width]) -> ${line.trim()}`);
      }
      if (/\bbackdrop-blur\b/.test(line) || /filter:\s*blur\b/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed blur -> ${line.trim()}`);
      }
      if (/\b(animate-ping|loop-beacon|loopPulseSoft)\b/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed ping/beacon/pulse -> ${line.trim()}`);
      }
      if (/(?<![\w:-])animate-pulse\b/.test(line)) {
        violations.push(`${rel}:${ln}: bare animate-pulse -> ${line.trim()}`);
      }
      if (
        /scale\(\s*0\s*\)/.test(line) ||
        /(?<![\w-])(scale-0|zoom-in-0|zoom-out-0)(?![\w.-])/.test(line)
      ) {
        violations.push(`${rel}:${ln}: disallowed zero-scale animation -> ${line.trim()}`);
      }
      if (/\bease-in-out\b/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed ease-in-out -> ${line.trim()}`);
      }
      if (/cubic-bezier\(\s*0\.34/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed overshoot cubic-bezier(0.34 -> ${line.trim()}`);
      }
      if (/\bduration-(300|400|500|700|1000)\b/.test(line)) {
        violations.push(`${rel}:${ln}: disallowed duration >= 300ms -> ${line.trim()}`);
      }
      if (/\b(loop-fade-up|loop-slide-right|loop-pill-pop|loop-admin-enter)\b/.test(line) || /\bloop-stagger-/.test(line)) {
        violations.push(`${rel}:${ln}: removed legacy motion utility -> ${line.trim()}`);
      }
    });
  }

  assert(
    violations.length === 0,
    `Found ${violations.length} Phase 3 motion audit violation(s):\n${violations.join("\n")}`
  );
  console.log(`PASS: All ${files.length} src/ files clean of banned motion/blur/easing/duration patterns`);

  // 4. .loop-hero-enter referenced ONLY in globals.css and HomeClient.tsx
  const allowedHeroEnter = new Set([
    "src/app/globals.css",
    "src/components/home/HomeClient.tsx",
  ]);
  const unexpectedHeroEnter = heroEnterFiles.filter((f) => !allowedHeroEnter.has(f));
  assert(
    unexpectedHeroEnter.length === 0,
    `.loop-hero-enter must only be referenced in globals.css and HomeClient.tsx, found in: ${unexpectedHeroEnter.join(", ")}`
  );
  console.log("PASS: .loop-hero-enter restricted to globals.css and HomeClient.tsx");

  // 5. GPU progress bars in cart/page.tsx and PcBuilderClient.tsx
  for (const rel of ["src/app/cart/page.tsx", "src/components/pc-builder/PcBuilderClient.tsx"]) {
    const filePath = path.join(ROOT, rel);
    const content = fs.readFileSync(filePath, "utf8");
    assert(
      content.includes("scaleX(") && content.includes("origin-left"),
      `${rel} must use GPU transform scaleX( + origin-left for progress bar`
    );
    assert(
      !/style=\{\{\s*width:/.test(content),
      `${rel} must not animate progress bar via style={{ width: ... }}`
    );
  }
  console.log("PASS: cart/page.tsx and PcBuilderClient.tsx use scaleX( + origin-left");
}

async function runLiveChecks() {
  runStaticChecks();
  if (process.env.SKIP_LIVE === "1") {
    console.log("SKIP_LIVE=1 set; skipping live HTTP smoke checks.");
    console.log("PHASE 3 UI VERIFICATION PASSED (STATIC)");
    return;
  }
  console.log("=== Phase 3 Live HTTP Smoke Checks ===");
  const routes = ["/", "/shop", "/checkout", "/pc-builder", "/admin/dashboard"];
  for (const r of routes) {
    const res = await fetch(`${BASE_URL}${r}`);
    if (!res.ok) {
      throw new Error(`Route ${r} returned ${res.status}`);
    }
    console.log(`GET ${r} -> ${res.status}`);
  }
  console.log("PHASE 3 UI VERIFICATION PASSED");
}

runLiveChecks().catch((err) => {
  console.error(err);
  process.exit(1);
});

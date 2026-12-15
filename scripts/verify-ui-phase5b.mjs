import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");
const PUBLIC_DIR = path.join(ROOT, "public");
const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const SKIP_LIVE = process.env.SKIP_LIVE === "1";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(msg);
  }
}

function loadEnvVar(name) {
  if (process.env[name]) return process.env[name];
  const envPath = path.join(ROOT, ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const match = trimmed.match(new RegExp(`^${name}\\s*=\\s*(.+)$`));
      if (match) {
        return match[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  return null;
}

function loadDatabaseUrl() {
  const url = loadEnvVar("DATABASE_URL");
  if (url) return url;
  throw new Error("DATABASE_URL not found in environment or .env.local");
}

const UPLOAD_DIR =
  loadEnvVar("UPLOAD_DIR") || "/home/antigravity/loopcore/storage/uploads";

function walkFiles(dir, extRegex, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, extRegex, results);
    } else if (extRegex.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function checkStatic() {
  const nextConfigPath = path.join(ROOT, "next.config.ts");
  const nextConfig = fs.readFileSync(nextConfigPath, "utf8");
  assert(nextConfig.includes("image/avif"), "next.config.ts must include image/avif");
  assert(nextConfig.includes("image/webp"), "next.config.ts must include image/webp");
  assert(
    !/unoptimized\s*:\s*true/.test(nextConfig),
    "next.config.ts must not contain unoptimized: true"
  );

  const tsxFiles = walkFiles(SRC_DIR, /\.tsx$/);
  assert(tsxFiles.length > 0, "Expected .tsx files under src/");
  const rawImgFiles = [];
  for (const file of tsxFiles) {
    const content = fs.readFileSync(file, "utf8");
    if (/<img\b/.test(content)) {
      rawImgFiles.push(path.relative(ROOT, file).replace(/\\/g, "/"));
    }
  }
  assert(
    rawImgFiles.length === 0,
    `Found raw <img tag(s) in: ${rawImgFiles.join(", ")}`
  );

  const homeClientPath = path.join(SRC_DIR, "components", "home", "HomeClient.tsx");
  const homeClient = fs.readFileSync(homeClientPath, "utf8");
  assert(
    /<Image\b[\s\S]*?\bpriority\b/.test(homeClient),
    "HomeClient.tsx must use <Image with priority"
  );

  const layoutPath = path.join(SRC_DIR, "app", "layout.tsx");
  const layout = fs.readFileSync(layoutPath, "utf8");
  assert(
    !layout.includes("Noto_Sans_Thai"),
    "src/app/layout.tsx must not reference Noto_Sans_Thai"
  );

  const productDetailPath = path.join(
    SRC_DIR,
    "components",
    "product",
    "ProductDetailClient.tsx"
  );
  const productDetail = fs.readFileSync(productDetailPath, "utf8");
  assert(
    productDetail.includes("<figcaption"),
    "ProductDetailClient.tsx must include <figcaption"
  );

  const imagesDir = path.join(PUBLIC_DIR, "images");
  const jpgFiles = walkFiles(imagesDir, /\.jpg$/i);
  assert(jpgFiles.length > 0, "Expected .jpg files under public/images/");
  const maxBytes = 250 * 1024;
  for (const jpg of jpgFiles) {
    const stat = fs.statSync(jpg);
    const rel = path.relative(ROOT, jpg).replace(/\\/g, "/");
    assert(stat.size > 0, `Image ${rel} is empty`);
    assert(
      stat.size < maxBytes,
      `Image ${rel} exceeds 250 KB (${(stat.size / 1024).toFixed(1)} KB)`
    );
  }

  console.log(
    `[PASS] Static Phase 5B checks passed (${tsxFiles.length} .tsx files, 0 raw <img>, ${jpgFiles.length} .jpg files < 250 KB).`
  );
}

async function checkDatabase() {
  const databaseUrl = loadDatabaseUrl();
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    const svgRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM product_images WHERE url ILIKE '%.svg%'`
    );
    assert(
      svgRes.rows[0].cnt === 0,
      `Expected 0 .svg URLs in product_images, found ${svgRes.rows[0].cnt}`
    );

    const urlsRes = await pool.query(
      `SELECT DISTINCT url FROM product_images ORDER BY url ASC`
    );
    const distinctUrls = urlsRes.rows.map((r) => r.url).filter(Boolean);
    assert(distinctUrls.length > 0, "Expected at least 1 URL in product_images");

    for (const url of distinctUrls) {
      if (url.startsWith("/api/uploads/")) {
        const rest = url.slice("/api/uploads/".length);
        const diskPath = path.join(UPLOAD_DIR, rest);
        assert(
          fs.existsSync(diskPath),
          `DB product_images.url missing on disk: ${url} (${diskPath})`
        );
      } else if (url.startsWith("/images/")) {
        const rest = url.slice("/images/".length);
        const diskPath = path.join(PUBLIC_DIR, "images", rest);
        assert(
          fs.existsSync(diskPath),
          `DB product_images.url missing on disk: ${url} (${diskPath})`
        );
      } else if (url.startsWith("/")) {
        const diskPath = path.join(PUBLIC_DIR, url.replace(/^\/+/, ""));
        assert(
          fs.existsSync(diskPath),
          `DB product_images.url missing on disk: ${url} (${diskPath})`
        );
      }
    }

    const slugRes = await pool.query(
      `SELECT slug FROM products WHERE is_active = TRUE ORDER BY id ASC LIMIT 1`
    );
    const sampleSlug = slugRes.rows[0]?.slug || null;
    assert(sampleSlug, "Expected at least 1 active product in products table");

    console.log(
      `[PASS] DB Phase 5B checks passed (0 .svg URLs, ${distinctUrls.length} distinct image URLs verified on disk).`
    );

    return { distinctUrls, sampleSlug };
  } finally {
    await pool.end();
  }
}

function extractJsonLdTypes(html) {
  const types = new Set();
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed["@graph"])
          ? parsed["@graph"]
          : [parsed];
      for (const item of items) {
        if (item && typeof item["@type"] === "string") {
          types.add(item["@type"]);
        } else if (item && Array.isArray(item["@type"])) {
          for (const t of item["@type"]) types.add(t);
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return types;
}

async function checkLive({ distinctUrls, sampleSlug }) {
  const publicRoutes = [
    { path: "/", expectedTypes: ["Organization", "WebSite", "BreadcrumbList"] },
    { path: "/shop", expectedTypes: ["CollectionPage", "BreadcrumbList"] },
    { path: "/certified", expectedTypes: ["CollectionPage", "BreadcrumbList"] },
    { path: "/pc-builder", expectedTypes: ["WebApplication", "BreadcrumbList"] },
    { path: "/trade-in", expectedTypes: ["Service", "BreadcrumbList"] },
    { path: "/services", expectedTypes: ["Service", "BreadcrumbList"] },
    { path: `/product/${sampleSlug}`, expectedTypes: ["Product", "BreadcrumbList"] },
  ];

  for (const route of publicRoutes) {
    const res = await fetch(`${BASE_URL}${route.path}`, {
      headers: { Accept: "text/html" },
    });
    assert(res.status === 200, `Expected HTTP 200 for ${route.path}, got ${res.status}`);
    const html = await res.text();
    const types = extractJsonLdTypes(html);
    for (const expected of route.expectedTypes) {
      assert(
        types.has(expected),
        `Route ${route.path} missing JSON-LD @type "${expected}" (found: ${[...types].join(", ")})`
      );
    }
  }

  const noindexRoutes = ["/cart", "/checkout", "/account", "/admin/dashboard"];
  for (const route of noindexRoutes) {
    const res = await fetch(`${BASE_URL}${route}`, {
      headers: { Accept: "text/html" },
    });
    assert(res.status === 200, `Expected HTTP 200 for ${route}, got ${res.status}`);
    const html = await res.text();
    const hasNoindex =
      /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html) ||
      /<meta[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i.test(html);
    assert(hasNoindex, `Route ${route} missing <meta name="robots" content="noindex...">`);
  }

  for (const url of distinctUrls) {
    const target = url.startsWith("http") ? url : `${BASE_URL}${url}`;
    const res = await fetch(target);
    assert(
      res.status === 200,
      `Expected HTTP 200 for product_images.url ${url}, got ${res.status}`
    );
  }

  console.log(
    `[PASS] Live Phase 5B checks passed (7 public JSON-LD routes, 4 noindex routes, ${distinctUrls.length} image URLs HTTP 200).`
  );
}

async function main() {
  checkStatic();
  const dbInfo = await checkDatabase();
  if (SKIP_LIVE) {
    console.log("[SKIP] Live checks skipped (SKIP_LIVE=1).");
  } else {
    await checkLive(dbInfo);
  }
  console.log("ALL PHASE 5B CHECKS PASSED");
}

main().catch((err) => {
  console.error("PHASE 5B VERIFICATION FAILED:", err.message);
  process.exit(1);
});

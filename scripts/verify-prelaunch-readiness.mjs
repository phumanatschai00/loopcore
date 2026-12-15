import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";

const { Pool } = pg;

const ROOT = process.cwd();
const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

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

const DATABASE_URL =
  loadEnvVar("DATABASE_URL") ||
  "postgresql://loopcore:loopcore_dev_pass@127.0.0.1:5433/loopcore";

const UPLOAD_ROOT =
  loadEnvVar("UPLOAD_DIR") || "/home/antigravity/loopcore/storage/uploads";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) {
    throw new Error("No Chrome/Edge executable found for headless DOM verification");
  }
  return found;
}

async function withCdpBrowser(fn) {
  const chromePath = findChrome();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "loopcore-qa-cdp-"));
  const port = 9330 + Math.floor(Math.random() * 60);
  const proc = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  try {
    let wsUrl = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (res.ok) {
          const targets = await res.json();
          const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
          if (page) {
            wsUrl = page.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {
        // retry
      }
      await sleep(150);
    }
    assert.ok(wsUrl, "Failed to connect to headless Chrome CDP");

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    let msgId = 1;
    const pending = new Map();
    ws.addEventListener("message", (ev) => {
      const data = JSON.parse(String(ev.data));
      if (data.id && pending.has(data.id)) {
        const { resolve, reject } = pending.get(data.id);
        pending.delete(data.id);
        if (data.error) reject(new Error(data.error.message || "CDP error"));
        else resolve(data.result);
      }
    });

    const cdp = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await cdp("Page.enable");
    await cdp("Runtime.enable");

    const readBodyText = async (url, expectedSubstring) => {
      await cdp("Page.navigate", { url });
      for (let i = 0; i < 50; i++) {
        const evalRes = await cdp("Runtime.evaluate", {
          expression: `(() => ({ ready: document.readyState, text: document.body ? document.body.innerText : "" }))()`,
          returnByValue: true,
        });
        const val = evalRes?.result?.value;
        if (
          val &&
          val.ready === "complete" &&
          val.text &&
          (!expectedSubstring || val.text.includes(expectedSubstring))
        ) {
          return val.text;
        }
        await sleep(200);
      }
      const finalRes = await cdp("Runtime.evaluate", {
        expression: `document.body ? document.body.innerText : ""`,
        returnByValue: true,
      });
      return finalRes?.result?.value || "";
    };

    try {
      return await fn({ readBodyText });
    } finally {
      ws.close();
    }
  } finally {
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      // Windows Chrome child process may hold lock briefly on temp dir
    }
  }
}

async function loginAs(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie, `Missing set-cookie for ${email}`);
  return cookie.split(";")[0];
}

async function createLargeTestPng() {
  const width = 1200;
  const height = 900;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      raw[idx] = (x * 7 + y * 3) & 0xff;
      raw[idx + 1] = (x * 5 ^ y * 11) & 0xff;
      raw[idx + 2] = (x * 13 + y * 17) & 0xff;
    }
  }
  const png = await sharp(raw, { raw: { width, height, channels: 3 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
  assert.ok(
    png.length >= 100 * 1024,
    `Generated PNG must be >= 100KB, got ${png.length} bytes`
  );
  return png;
}

async function run() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  let createdImageId = null;
  let uploadedFileRel = null;
  let originalPrimaryImageId = null;
  let targetProductId = null;
  let createdConsentId = null;

  try {
    // 1. GET /api/health (strictly { status: "ok" } + Cache-Control: no-store + zero leaked internals)
    {
      const res = await fetch(`${BASE_URL}/api/health`);
      assert.equal(res.status, 200, `GET /api/health expected 200, got ${res.status}`);
      const cacheControl = (res.headers.get("cache-control") || "").toLowerCase();
      assert.ok(
        cacheControl.includes("no-store"),
        `GET /api/health must include Cache-Control: no-store, got: ${cacheControl}`
      );
      const data = await res.json();
      assert.ok(
        data && typeof data === "object" && Object.keys(data).length === 1 && data.status === "ok",
        `GET /api/health must return strictly { status: "ok" }, got ${JSON.stringify(data)}`
      );
      for (const forbidden of ["db", "kycCryptoReady", "uptimeSeconds", "timestamp", "version", "env"]) {
        assert.equal(
          Object.prototype.hasOwnProperty.call(data, forbidden),
          false,
          `GET /api/health must not expose ${forbidden}`
        );
      }
      console.log("[PASS] 1. GET /api/health returns 200, Cache-Control: no-store, strictly { status: 'ok' }");
    }

    // 2. OAuth feature-flag & timingSafeEqual retention
    {
      const cfgRes = await fetch(`${BASE_URL}/api/store-config`);
      assert.equal(cfgRes.status, 200, `GET /api/store-config expected 200, got ${cfgRes.status}`);
      const cfgData = await cfgRes.json();
      assert.equal(
        cfgData?.features?.oauthLoginEnabled,
        false,
        `Expected /api/store-config features.oauthLoginEnabled === false, got ${JSON.stringify(cfgData?.features)}`
      );

      const oauthEndpoints = [
        { method: "GET", url: `${BASE_URL}/api/auth/oauth/line` },
        { method: "GET", url: `${BASE_URL}/api/auth/oauth/google` },
        { method: "POST", url: `${BASE_URL}/api/auth/oauth/line` },
        { method: "GET", url: `${BASE_URL}/api/auth/oauth/line/callback?code=abc&state=bad` },
      ];
      for (const ep of oauthEndpoints) {
        const res = await fetch(ep.url, { method: ep.method, redirect: "manual" });
        assert.equal(
          res.status,
          403,
          `Expected 403 for ${ep.method} ${ep.url}, got ${res.status}`
        );
        const cc = (res.headers.get("cache-control") || "").toLowerCase();
        assert.ok(
          cc.includes("no-store"),
          `Expected Cache-Control: no-store for ${ep.method} ${ep.url}, got: ${cc}`
        );
      }

      const acctHtmlRes = await fetch(`${BASE_URL}/account`, { headers: { Accept: "text/html" } });
      assert.equal(acctHtmlRes.status, 200, `GET /account expected 200, got ${acctHtmlRes.status}`);
      const acctHtml = await acctHtmlRes.text();
      assert.ok(
        !acctHtml.includes("เข้าสู่ระบบด้วย LINE") && !acctHtml.includes("เข้าสู่ระบบด้วย Google"),
        "GET /account HTML must NOT contain LINE/Google OAuth buttons when disabled"
      );

      const callbackSource = fs.readFileSync(
        path.join(ROOT, "src", "app", "api", "auth", "oauth", "[provider]", "callback", "route.ts"),
        "utf8"
      );
      assert.ok(
        callbackSource.includes("crypto.timingSafeEqual"),
        "OAuth callback must retain crypto.timingSafeEqual"
      );
      assert.ok(
        callbackSource.includes("invalid_state"),
        "OAuth callback must retain invalid_state rejection logic"
      );

      await withCdpBrowser(async ({ readBodyText }) => {
        const acctDomText = await readBodyText(`${BASE_URL}/account`, "เข้าสู่ระบบ");
        assert.ok(
          !acctDomText.includes("เข้าสู่ระบบด้วย LINE") &&
            !acctDomText.includes("เข้าสู่ระบบด้วย Google"),
          "Rendered /account DOM must NOT contain LINE/Google OAuth buttons when disabled"
        );
      });

      console.log(
        "[PASS] 2. OAuth disabled in production (403 + no-store on all 4 endpoints, hidden on /account HTML & DOM, timingSafeEqual retained)"
      );
    }

    // 3. GET / HTML does NOT contain googletagmanager.com/gtag/js when no cookie consent exists
    {
      const res = await fetch(`${BASE_URL}/`, { headers: { Accept: "text/html" } });
      assert.equal(res.status, 200, `GET / expected 200, got ${res.status}`);
      const html = await res.text();
      assert.ok(
        !html.includes("googletagmanager.com/gtag/js"),
        "GET / HTML must NOT contain googletagmanager.com/gtag/js without consent"
      );
      console.log("[PASS] 3. GET / omits googletagmanager.com/gtag/js without cookie consent");
    }

    // 4. GET /privacy returns 200 and mentions 365 and 5 ปี
    {
      const res = await fetch(`${BASE_URL}/privacy`, { headers: { Accept: "text/html" } });
      assert.equal(res.status, 200, `GET /privacy expected 200, got ${res.status}`);
      const html = await res.text();
      assert.ok(html.includes("365"), "/privacy must mention 365");
      assert.ok(html.includes("5 ปี"), "/privacy must mention 5 ปี");
      console.log("[PASS] 4. GET /privacy returns 200 and mentions 365 and 5 ปี");
    }

    // 5. POST /api/pdpa/consent persists to pdpa_consents
    {
      const res = await fetch(`${BASE_URL}/api/pdpa/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consentScope: "necessary_only",
          analyticsAccepted: false,
          policyVersion: "2026-12",
        }),
      });
      assert.equal(res.status, 200, `POST /api/pdpa/consent expected 200, got ${res.status}`);
      const data = await res.json();
      assert.equal(data.ok, true, "POST /api/pdpa/consent must return ok: true");
      assert.ok(data.id, "POST /api/pdpa/consent must return inserted id");
      createdConsentId = data.id;

      const dbRow = await pool.query(
        "SELECT id, consent_scope, analytics_accepted FROM pdpa_consents WHERE id = $1",
        [createdConsentId]
      );
      assert.equal(dbRow.rowCount, 1, "pdpa_consents row must exist in DB");
      assert.equal(dbRow.rows[0].consent_scope, "necessary_only");
      assert.equal(dbRow.rows[0].analytics_accepted, false);
      console.log("[PASS] 5. POST /api/pdpa/consent persists to pdpa_consents");
    }

    // 6. purge-expired-pdpa-files.mjs --confirm exits 1 with [PDPA_RETENTION_HOLD]
    {
      const proc = spawnSync(
        process.execPath,
        ["--env-file=.env.local", "scripts/purge-expired-pdpa-files.mjs", "--confirm"],
        { cwd: ROOT, encoding: "utf8" }
      );
      assert.equal(
        proc.status,
        1,
        `Expected purge-expired-pdpa-files.mjs --confirm to exit 1, got ${proc.status}`
      );
      const output = `${proc.stdout || ""}\n${proc.stderr || ""}`;
      assert.ok(
        output.includes("[PDPA_RETENTION_HOLD]"),
        `Expected [PDPA_RETENTION_HOLD] in output, got: ${output}`
      );
      assert.ok(
        output.includes("Deleted 0 files, mutated 0 DB rows"),
        `Expected 0 deletions in output, got: ${output}`
      );
      console.log("[PASS] 6. purge-expired-pdpa-files.mjs --confirm exits 1 with [PDPA_RETENTION_HOLD]");
    }

    // 7. POST /api/upload compression + POST /api/admin/products/[id]/images validation + ProductDetailClient DOM
    {
      const adminCookie = await loginAs("admin@loopcore.th", "Loop@2026!");
      const prodRes = await pool.query(
        `SELECT p.id, p.slug, pi.id AS primary_image_id
         FROM products p
         JOIN product_images pi ON pi.product_id = p.id
         WHERE p.is_active = TRUE
           AND pi.is_primary = TRUE
           AND pi.url LIKE '/images/hardware/%'
         ORDER BY p.id ASC
         LIMIT 1`
      );
      assert.ok(
        prodRes.rowCount > 0,
        "Expected at least 1 active product with studio /images/hardware/ primary image"
      );
      targetProductId = prodRes.rows[0].id;
      const targetSlug = prodRes.rows[0].slug;
      originalPrimaryImageId = prodRes.rows[0].primary_image_id;

      // 7a. Upload >= 100KB generated PNG and verify WebP compression
      const pngBuffer = await createLargeTestPng();
      const form = new FormData();
      form.append("bucket", "products");
      form.append("file", new Blob([pngBuffer], { type: "image/png" }), "qa-prelaunch-test.png");

      const uploadRes = await fetch(`${BASE_URL}/api/upload`, {
        method: "POST",
        headers: { Cookie: adminCookie },
        body: form,
      });
      assert.equal(uploadRes.status, 200, `POST /api/upload expected 200, got ${uploadRes.status}`);
      const uploadData = await uploadRes.json();
      assert.equal(uploadData.compressed, true, "Expected compressed: true");
      assert.ok(
        uploadData.compressedBytes < uploadData.originalBytes,
        `Expected compressedBytes (${uploadData.compressedBytes}) < originalBytes (${uploadData.originalBytes})`
      );
      assert.ok(
        typeof uploadData.url === "string" && uploadData.url.endsWith(".webp"),
        `Expected WebP URL, got ${uploadData.url}`
      );
      const urlMatch = /^\/api\/uploads\/([^/]+)\/([^/?#]+)$/.exec(uploadData.url);
      assert.ok(urlMatch, `Unexpected upload url format: ${uploadData.url}`);
      uploadedFileRel = path.join(urlMatch[1], urlMatch[2]);
      console.log(
        `[PASS] 7a. POST /api/upload compressed ${uploadData.originalBytes}B PNG -> ${uploadData.compressedBytes}B WebP`
      );

      // 7b. Reject isDefectPhoto=true without defectLocation (400)
      const badImgRes = await fetch(
        `${BASE_URL}/api/admin/products/${targetProductId}/images`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
          },
          body: JSON.stringify({
            url: uploadData.url,
            isActualPhoto: true,
            isDefectPhoto: true,
            defectLocation: "   ",
          }),
        }
      );
      assert.equal(
        badImgRes.status,
        400,
        `Expected 400 when isDefectPhoto=true without defectLocation, got ${badImgRes.status}`
      );
      console.log("[PASS] 7b. POST /api/admin/products/[id]/images rejects missing defectLocation (400)");

      // 7c. Verify studio product page in real browser does NOT show "รูปถ่ายสินค้าจริงจาก Lab"
      await withCdpBrowser(async ({ readBodyText }) => {
        const studioText = await readBodyText(
          `${BASE_URL}/product/${targetSlug}`,
          "ภาพสตูดิโออ้างอิงรุ่นสินค้า"
        );
        assert.ok(
          !studioText.includes("รูปถ่ายสินค้าจริงจาก Lab"),
          `Studio product /product/${targetSlug} must NOT render "รูปถ่ายสินค้าจริงจาก Lab"`
        );
        console.log("[PASS] 7c. Studio /images/hardware/ product does NOT render 'รูปถ่ายสินค้าจริงจาก Lab'");

        // 7d. Accept isDefectPhoto=true with defectLocation (200)
        const okImgRes = await fetch(
          `${BASE_URL}/api/admin/products/${targetProductId}/images`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: adminCookie,
            },
            body: JSON.stringify({
              url: uploadData.url,
              altText: "QA Unit Photo",
              serialNumber: "SN-PRELAUNCH-QA",
              isPrimary: true,
              isActualPhoto: true,
              isDefectPhoto: true,
              defectLocation: "ขอบเฟรมด้านขวา",
              defectNote: "รอยขีดข่วนเล็กน้อย",
              originalSizeBytes: uploadData.originalBytes,
              compressedSizeBytes: uploadData.compressedBytes,
            }),
          }
        );
        assert.equal(
          okImgRes.status,
          200,
          `Expected 200 when isDefectPhoto=true with defectLocation, got ${okImgRes.status}`
        );
        const okImgData = await okImgRes.json();
        createdImageId = okImgData.image?.id || null;
        assert.ok(createdImageId, "Expected created image id in response");
        console.log("[PASS] 7d. POST /api/admin/products/[id]/images accepts valid defectLocation (200)");

        // 7e. Verify unit photo renders "รูปถ่ายสินค้าจริงจาก Lab", S/N:, ตำแหน่งตำหนิ:
        const actualText = await readBodyText(
          `${BASE_URL}/product/${targetSlug}`,
          "รูปถ่ายสินค้าจริงจาก Lab"
        );
        assert.ok(
          actualText.includes("รูปถ่ายสินค้าจริงจาก Lab"),
          "Actual unit photo must render 'รูปถ่ายสินค้าจริงจาก Lab'"
        );
        assert.ok(
          actualText.includes("S/N: SN-PRELAUNCH-QA"),
          "Actual unit photo must render 'S/N: SN-PRELAUNCH-QA'"
        );
        assert.ok(
          actualText.includes("ตำแหน่งตำหนิ: ขอบเฟรมด้านขวา"),
          "Actual unit photo must render 'ตำแหน่งตำหนิ: ขอบเฟรมด้านขวา'"
        );
        console.log("[PASS] 7e. Unit with uploaded photo + is_actual_photo=true renders Lab badge, S/N, and defect location");
      });
    }

    console.log("\nALL PRELAUNCH READINESS CHECKS PASSED");
  } finally {
    if (createdImageId) {
      await pool.query("DELETE FROM product_images WHERE id = $1", [createdImageId]);
    }
    if (originalPrimaryImageId) {
      await pool.query("UPDATE product_images SET is_primary = TRUE WHERE id = $1", [
        originalPrimaryImageId,
      ]);
    }
    if (uploadedFileRel) {
      const abs = path.resolve(UPLOAD_ROOT, uploadedFileRel);
      if (fs.existsSync(abs)) {
        fs.unlinkSync(abs);
      }
    }
    if (createdConsentId) {
      await pool.query("DELETE FROM pdpa_consents WHERE id = $1", [createdConsentId]);
    }
    await pool.end();
  }
}

run().catch((err) => {
  console.error("PRELAUNCH READINESS VERIFICATION FAILED:", err);
  process.exit(1);
});

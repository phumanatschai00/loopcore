#!/usr/bin/env node
/**
 * Core Web Vitals (LCP, CLS, TTFB, FCP) Production Measurement Script
 * Simulates mid-tier mobile (390x844, 4x CPU throttle) + 4G network over CDP.
 *
 * Usage:
 *   node scripts/measure-cwv-prod.mjs
 *   TARGET_URL=https://loopcore.th node scripts/measure-cwv-prod.mjs
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";

if (typeof WebSocket === "undefined" || typeof fetch === "undefined") {
  console.error("Node 22+ (global WebSocket and fetch) is required.");
  process.exit(1);
}

const TARGET_URL = (
  process.env.TARGET_URL ||
  process.env.BASE_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

const ROUTES = [
  "/",
  "/shop",
  "/pc-builder",
  "/product/rtx-3080-10gb-loop-certified-grade-a",
  "/checkout",
];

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
    throw new Error(
      "No Chrome/Edge executable found. Set CHROME_PATH or install Chrome/Edge."
    );
  }
  return found;
}

const CWV_PROBE_SCRIPT = `(() => {
  const state = (window.__cwvProd = {
    lcp: 0,
    lcpElement: "",
    cls: 0,
    fcp: 0,
  });

  const observe = (type, opts, cb) => {
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) cb(entry);
      }).observe({ type, buffered: true, ...opts });
    } catch {
      // Unsupported entry type
    }
  };

  observe("largest-contentful-paint", {}, (entry) => {
    state.lcp = entry.startTime;
    const el = entry.element;
    state.lcpElement = el
      ? el.tagName.toLowerCase() +
        (typeof el.className === "string" && el.className
          ? "." + el.className.trim().split(/\\s+/)[0]
          : "")
      : "";
  });

  observe("layout-shift", {}, (entry) => {
    if (!entry.hadRecentInput) {
      state.cls += entry.value;
    }
  });

  observe("paint", {}, (entry) => {
    if (entry.name === "first-contentful-paint") {
      state.fcp = entry.startTime;
    }
  });
})();`;

const COLLECT_METRICS_SCRIPT = `(() => {
  const s = window.__cwvProd || { lcp: 0, lcpElement: "", cls: 0, fcp: 0 };
  const nav = performance.getEntriesByType("navigation")[0];
  const ttfb = nav ? Math.max(0, nav.responseStart - nav.requestStart) : 0;
  const fcpEntry = performance.getEntriesByName("first-contentful-paint")[0];
  const fcp = s.fcp || (fcpEntry ? fcpEntry.startTime : 0);

  return {
    lcpMs: Math.round(s.lcp || 0),
    lcpElement: s.lcpElement || "",
    cls: Number((s.cls || 0).toFixed(4)),
    ttfbMs: Math.round(ttfb),
    fcpMs: Math.round(fcp),
  };
})()`;

async function connectChrome(chromePath, profileDir) {
  const portFile = path.join(profileDir, "DevToolsActivePort");
  const child = spawn(
    chromePath,
    [
      "--headless=new",
      `--user-data-dir=${profileDir}`,
      "--remote-debugging-port=0",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      "--mute-audio",
      "--disable-gpu",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--window-size=390,844",
      "about:blank",
    ],
    { stdio: "ignore", windowsHide: true }
  );

  const exited = new Promise((resolve) => child.once("exit", resolve));
  const kill = () => {
    if (child.exitCode != null) return;
    if (process.platform === "win32") {
      try {
        execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
        return;
      } catch {
        // Fallback below
      }
    }
    try {
      child.kill("SIGKILL");
    } catch {
      // Already exited
    }
  };

  let port = null;
  for (let i = 0; i < 150 && !port; i++) {
    await sleep(100);
    try {
      port = parseInt(fs.readFileSync(portFile, "utf8"), 10) || null;
    } catch {
      // Waiting for DevToolsActivePort
    }
  }
  if (!port) {
    kill();
    throw new Error("Headless Chrome/Edge did not start within 15s.");
  }

  const versionRes = await fetch(`http://127.0.0.1:${port}/json/version`);
  const versionInfo = await versionRes.json();
  const ws = new WebSocket(versionInfo.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else {
      for (const fn of listeners) fn(msg);
    }
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve) => {
      const id = ++nextId;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  const S = async (sessionId, method, params = {}) => {
    const res = await send(method, params, sessionId);
    if (res.error) {
      throw new Error(`${method}: ${res.error.message}`);
    }
    return res.result;
  };

  const ev = async (sessionId, expression) => {
    const res = await S(sessionId, "Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        res.exceptionDetails.exception?.description ||
          res.exceptionDetails.text ||
          "Runtime.evaluate failed"
      );
    }
    return res.result?.value;
  };

  const waitForLoad = (sessionId, timeoutMs = 30000) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        listeners.delete(onMsg);
        reject(new Error(`Page load timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      const onMsg = (msg) => {
        if (
          msg.sessionId === sessionId &&
          msg.method === "Page.loadEventFired"
        ) {
          clearTimeout(timer);
          listeners.delete(onMsg);
          resolve();
        }
      };
      listeners.add(onMsg);
    });

  return {
    send,
    S,
    ev,
    waitForLoad,
    close: async () => {
      try {
        ws.close();
      } catch {
        // Ignore
      }
      kill();
      await Promise.race([exited, sleep(1500)]);
    },
  };
}

async function measureRoute(cdp, route) {
  const { targetId } = await cdp.S(undefined, "Target.createTarget", {
    url: "about:blank",
  });
  const { sessionId } = await cdp.S(undefined, "Target.attachToTarget", {
    targetId,
    flatten: true,
  });

  try {
    await cdp.S(sessionId, "Page.enable");
    await cdp.S(sessionId, "Network.enable");
    await cdp.S(sessionId, "Runtime.enable");

    // Simulate mid-tier mobile (390x844, 4x CPU) + 4G (150ms RTT, 1.6 Mbps down, 750 Kbps up)
    await cdp.S(sessionId, "Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await cdp.S(sessionId, "Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.S(sessionId, "Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: Math.floor((1.6 * 1024 * 1024) / 8),
      uploadThroughput: Math.floor((750 * 1024) / 8),
      connectionType: "cellular4g",
    });

    await cdp.S(sessionId, "Page.addScriptToEvaluateOnNewDocument", {
      source: CWV_PROBE_SCRIPT,
    });

    const loaded = cdp.waitForLoad(sessionId, 30000);
    await cdp.S(sessionId, "Page.navigate", { url: `${TARGET_URL}${route}` });
    await loaded;

    // Allow late LCP / layout shifts to settle
    await sleep(1200);

    const metrics = await cdp.ev(sessionId, COLLECT_METRICS_SCRIPT);
    return { route, ...metrics };
  } finally {
    await cdp
      .S(undefined, "Target.closeTarget", { targetId })
      .catch(() => {});
  }
}

async function main() {
  const chromePath = findChrome();
  const profileDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "loopcore-cwv-prod-")
  );
  const cdp = await connectChrome(chromePath, profileDir);

  console.log(
    `[CWV] Measuring ${ROUTES.length} routes on ${TARGET_URL} (Mobile 390x844, 4x CPU, 4G)...`
  );

  const results = [];
  try {
    for (const route of ROUTES) {
      const m = await measureRoute(cdp, route);
      results.push(m);
      console.log(
        `  ${m.route.padEnd(46)} | LCP=${String(m.lcpMs).padStart(5)}ms | FCP=${String(m.fcpMs).padStart(5)}ms | TTFB=${String(m.ttfbMs).padStart(4)}ms | CLS=${m.cls.toFixed(4)} (${m.lcpElement || "n/a"})`
      );
    }
  } finally {
    await cdp.close();
    fs.rmSync(profileDir, { recursive: true, force: true });
  }

  const maxLcp = Math.max(...results.map((r) => r.lcpMs));
  const maxCls = Math.max(...results.map((r) => r.cls));
  const maxTtfb = Math.max(...results.map((r) => r.ttfbMs));
  const maxFcp = Math.max(...results.map((r) => r.fcpMs));

  console.log("\n[CWV Summary]");
  console.log(
    JSON.stringify(
      {
        targetUrl: TARGET_URL,
        profile: "mid-tier-mobile-4g (390x844, 4x CPU, 1.6Mbps/150ms)",
        maxLcpMs: maxLcp,
        maxFcpMs: maxFcp,
        maxTtfbMs: maxTtfb,
        maxCls,
        routes: results,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("CWV measurement failed:", err);
  process.exit(1);
});

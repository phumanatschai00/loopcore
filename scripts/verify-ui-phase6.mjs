#!/usr/bin/env node
/**
 * Phase 6 UI & Core Web Vitals Verification Gate
 * Zero-dependency Node 26 script using headless Chrome over CDP (WebSocket + fetch).
 *
 * Usage:
 *   node scripts/verify-ui-phase6.mjs
 *   BASE_URL=http://localhost:3000 node scripts/verify-ui-phase6.mjs
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";

if (typeof WebSocket === "undefined" || typeof fetch === "undefined") {
  console.error("Node 22+ (global WebSocket and fetch) is required.");
  process.exit(1);
}

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");

const VIEWPORTS = [
  { width: 375, height: 812, mobile: true, label: "375x812" },
  { width: 390, height: 844, mobile: true, label: "390x844" },
  { width: 768, height: 1024, mobile: false, label: "768x1024" },
  { width: 1024, height: 768, mobile: false, label: "1024x768" },
  { width: 1280, height: 800, mobile: false, label: "1280x800" },
  { width: 1440, height: 900, mobile: false, label: "1440x900" },
];

const MATRIX_ROUTES = [
  "/",
  "/shop",
  "/certified",
  "/product/rtx-3080-10gb-loop-certified-grade-a",
  "/pc-builder",
  "/checkout",
];

const CWV_ROUTES = [
  "/",
  "/shop",
  "/certified",
  "/product/rtx-3080-10gb-loop-certified-grade-a",
  "/pc-builder",
];

const CWV_VIEWPORTS = [
  { width: 1440, height: 900, mobile: false, label: "Desktop 1440x900" },
  { width: 390, height: 844, mobile: true, label: "Mobile 390x844" },
];

const CWV_THRESHOLDS = {
  lcpMs: 2500,
  cls: 0.1,
  inpMs: 200,
};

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

const PROBE_SCRIPT = `(() => {
  const state = (window.__phase6 = {
    lcp: 0,
    lcpElement: "",
    cls: 0,
    interactions: new Map(),
    maxEventDuration: 0,
    webglContexts: 0,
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

  observe("event", { durationThreshold: 16 }, (entry) => {
    const dur = entry.duration || 0;
    if (dur > state.maxEventDuration) {
      state.maxEventDuration = dur;
    }
    if (entry.interactionId && entry.interactionId > 0) {
      const prev = state.interactions.get(entry.interactionId) || 0;
      if (dur > prev) state.interactions.set(entry.interactionId, dur);
    }
  });

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const ctx = origGetContext.call(this, type, ...rest);
    if (
      ctx &&
      (type === "webgl" || type === "webgl2" || type === "experimental-webgl")
    ) {
      state.webglContexts++;
    }
    return ctx;
  };
})();`;

const WAIT_IMAGES_AND_FONTS = `(async () => {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  const waitImg = (img) =>
    new Promise((resolve) => {
      if (img.complete) return resolve();
      const timer = setTimeout(resolve, 5000);
      img.addEventListener(
        "load",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
      img.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true }
      );
    });
  await Promise.all(Array.from(document.images).map(waitImg));
  return true;
})()`;

const SCROLL_LOAD_IMAGES = `(async () => {
  const imgs = Array.from(document.images);
  let needScroll = false;
  for (const img of imgs) {
    if (img.loading === "lazy") {
      img.loading = "eager";
    }
    if (!img.complete || img.naturalWidth === 0) {
      needScroll = true;
    }
  }
  if (needScroll) {
    for (const img of imgs) {
      if (!img.complete || img.naturalWidth === 0) {
        img.scrollIntoView({ block: "center", inline: "nearest" });
      }
    }
    const total = Math.max(
      document.documentElement.scrollHeight,
      document.body ? document.body.scrollHeight : 0
    );
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      window.scrollTo(0, Math.round((total * i) / steps));
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 80));
  }
  return true;
})()`;

const CHECK_MATRIX_DOM = `(() => {
  const scrollWidth = document.documentElement.scrollWidth;
  const innerWidth = window.innerWidth;
  const imgs = Array.from(document.images);
  const brokenImages = imgs
    .filter((img) => !img.complete || img.naturalWidth <= 0)
    .map((img) => img.currentSrc || img.getAttribute("src") || "(no src)");
  const canvasCount = document.querySelectorAll("canvas").length;
  const webglContexts = window.__phase6 ? window.__phase6.webglContexts : 0;
  return {
    overflow: scrollWidth > innerWidth,
    scrollWidth,
    innerWidth,
    totalImages: imgs.length,
    brokenImages,
    canvasCount,
    webglContexts,
  };
})()`;

const FIND_SAFE_INTERACTIVE = `(() => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const avoidRe = /checkout|pay|place order|delete|remove|clear|reset|logout|sign out/i;
  const preferRe = /all|filter|tab|spec|overview|grade|gpu|cpu|ram|ssd|sort|view|select|compare|category|build|add/i;

  const candidates = Array.from(
    document.querySelectorAll('main button:not([disabled]), main [role="tab"], main [role="button"], button:not([disabled])')
  ).filter((el) => {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    const text = (el.textContent || el.getAttribute("aria-label") || "").trim();
    if (avoidRe.test(text)) return false;
    return true;
  });

  if (!candidates.length) return null;

  const inView = candidates.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw;
  });

  const pool = inView.length ? inView : candidates;
  const preferred = pool.find((el) =>
    preferRe.test((el.textContent || el.getAttribute("aria-label") || "").trim())
  );
  const target = preferred || pool[0];
  target.scrollIntoView({ block: "center", inline: "center" });
  const r = target.getBoundingClientRect();
  return {
    x: Math.round(r.left + r.width / 2),
    y: Math.round(r.top + r.height / 2),
    label: (target.textContent || target.getAttribute("aria-label") || target.tagName).trim().slice(0, 40),
  };
})()`;

const READ_CWV = `(() => {
  const s = window.__phase6 || { lcp: 0, cls: 0, interactions: new Map(), maxEventDuration: 0 };
  const interactionValues = Array.from(s.interactions.values()).sort((a, b) => a - b);
  let inp = 0;
  if (interactionValues.length > 0) {
    const idx = Math.min(
      interactionValues.length - 1,
      Math.floor(interactionValues.length * 0.98)
    );
    inp = interactionValues[idx];
  } else {
    inp = s.maxEventDuration || 0;
  }
  return {
    lcp: Math.round(s.lcp),
    lcpElement: s.lcpElement || "",
    cls: Number(s.cls.toFixed(4)),
    inp: Math.round(inp),
    interactionCount: interactionValues.length,
    maxEventDuration: Math.round(s.maxEventDuration || 0),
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
      "--window-size=1440,900",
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
    throw new Error("Headless Chrome did not start within 15s.");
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
          "Runtime.evaluate exception"
      );
    }
    return res.result?.value;
  };

  const on = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  return { send, S, ev, on, ws, kill, exited };
}

async function openTabAndNavigate(chrome, url, viewport, { disableCache = false } = {}) {
  const { send, S, ev, on } = chrome;
  const {
    result: { targetId },
  } = await send("Target.createTarget", { url: "about:blank" });
  const {
    result: { sessionId },
  } = await send("Target.attachToTarget", { targetId, flatten: true });

  const reqs = new Map();
  const httpErrors = [];
  const consoleErrors = [];
  const exceptions = [];

  const off = on((msg) => {
    if (msg.sessionId !== sessionId) return;
    const p = msg.params;
    if (msg.method === "Network.requestWillBeSent") {
      reqs.set(p.requestId, { url: p.request.url, status: 0 });
    } else if (msg.method === "Network.responseReceived") {
      const r = reqs.get(p.requestId);
      if (r) r.status = p.response.status;
      if (p.response.status >= 400) {
        httpErrors.push(`${p.response.status} ${p.response.url}`);
      }
    } else if (msg.method === "Network.loadingFailed") {
      const r = reqs.get(p.requestId);
      const isAborted =
        p.canceled === true || p.errorText === "net::ERR_ABORTED";
      if (!isAborted && r && r.status === 0) {
        httpErrors.push(`${p.errorText || "FAILED"} ${r.url}`);
      }
    } else if (msg.method === "Runtime.consoleAPICalled") {
      if (p.type === "error") {
        const text = (p.args || [])
          .map((a) => a.value ?? a.description ?? "")
          .join(" ")
          .trim();
        consoleErrors.push(text || "console.error");
      }
    } else if (msg.method === "Runtime.exceptionThrown") {
      const desc =
        p.exceptionDetails?.exception?.description ||
        p.exceptionDetails?.text ||
        "Uncaught exception";
      exceptions.push(desc.split("\n")[0]);
    }
  });

  await S(sessionId, "Page.enable");
  await S(sessionId, "Runtime.enable");
  await S(sessionId, "Network.enable");
  if (disableCache) {
    await S(sessionId, "Network.setCacheDisabled", { cacheDisabled: true });
  }
  await S(sessionId, "Emulation.setDeviceMetricsOverride", {
    width: viewport.width,
    height: viewport.height,
    deviceScaleFactor: 1,
    mobile: viewport.mobile,
  });
  await S(sessionId, "Page.addScriptToEvaluateOnNewDocument", {
    source: PROBE_SCRIPT,
  });

  const loaded = new Promise((resolve) => {
    const unsub = on((m) => {
      if (m.sessionId === sessionId && m.method === "Page.loadEventFired") {
        unsub();
        resolve();
      }
    });
  });

  await S(sessionId, "Page.navigate", { url });
  await Promise.race([loaded, sleep(25000)]);
  await ev(sessionId, WAIT_IMAGES_AND_FONTS);
  await sleep(400);

  const close = async () => {
    off();
    await send("Target.closeTarget", { targetId }).catch(() => {});
  };

  return { sessionId, ev, S, httpErrors, consoleErrors, exceptions, close };
}

async function runMatrixCheck(chrome, route, viewport) {
  const url = `${BASE_URL}${route}`;
  const tab = await openTabAndNavigate(chrome, url, viewport);
  try {
    await tab.ev(tab.sessionId, SCROLL_LOAD_IMAGES);
    await tab.ev(tab.sessionId, WAIT_IMAGES_AND_FONTS);
    const dom = await tab.ev(tab.sessionId, CHECK_MATRIX_DOM);

    const failures = [];
    if (dom.overflow) {
      failures.push(`overflow (${dom.scrollWidth} > ${dom.innerWidth})`);
    }
    if (dom.brokenImages.length > 0) {
      failures.push(`brokenImgs=${dom.brokenImages.length}`);
    }
    const errCount = tab.consoleErrors.length + tab.exceptions.length;
    if (errCount > 0) {
      failures.push(`consoleErr=${errCount}`);
    }
    if (tab.httpErrors.length > 0) {
      failures.push(`httpErr=${tab.httpErrors.length}`);
    }
    if (dom.webglContexts > 0) {
      failures.push(`webgl=${dom.webglContexts}`);
    }

    return {
      route,
      viewport: viewport.label,
      pass: failures.length === 0,
      overflow: dom.overflow,
      brokenImages: dom.brokenImages,
      consoleErrors: [...tab.consoleErrors, ...tab.exceptions],
      httpErrors: tab.httpErrors,
      webglContexts: dom.webglContexts,
      failures,
    };
  } finally {
    await tab.close();
  }
}

async function runCwvCheck(chrome, route, viewport) {
  const url = `${BASE_URL}${route}`;
  const tab = await openTabAndNavigate(chrome, url, viewport, { disableCache: true });
  try {
    const target = await tab.ev(tab.sessionId, FIND_SAFE_INTERACTIVE);
    if (target) {
      await sleep(50);
      await tab.S(tab.sessionId, "Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: target.x,
        y: target.y,
      });
      await tab.S(tab.sessionId, "Input.dispatchMouseEvent", {
        type: "mousePressed",
        x: target.x,
        y: target.y,
        button: "left",
        clickCount: 1,
      });
      await tab.S(tab.sessionId, "Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x: target.x,
        y: target.y,
        button: "left",
        clickCount: 1,
      });
    }
    await sleep(250);

    const cwv = await tab.ev(tab.sessionId, READ_CWV);
    const failures = [];
    if (cwv.lcp >= CWV_THRESHOLDS.lcpMs) {
      failures.push(`LCP ${cwv.lcp}ms >= ${CWV_THRESHOLDS.lcpMs}ms`);
    }
    if (cwv.cls >= CWV_THRESHOLDS.cls) {
      failures.push(`CLS ${cwv.cls} >= ${CWV_THRESHOLDS.cls}`);
    }
    if (cwv.inp >= CWV_THRESHOLDS.inpMs) {
      failures.push(`INP ${cwv.inp}ms >= ${CWV_THRESHOLDS.inpMs}ms`);
    }

    return {
      route,
      viewport: viewport.label,
      pass: failures.length === 0,
      lcp: cwv.lcp,
      cls: cwv.cls,
      inp: cwv.inp,
      clicked: target ? target.label : "(none)",
      failures,
    };
  } finally {
    await tab.close();
  }
}

function printMatrixTable(results) {
  console.log("\n=== 1. 6-Viewport Matrix Checks ===");
  const header =
    "Status | Viewport   | Route                                          | Overflow | BrokenImg | Err/HTTP | WebGL";
  console.log(header);
  console.log("-".repeat(header.length));

  for (const r of results) {
    const status = r.pass ? "PASS  " : "FAIL  ";
    const vp = r.viewport.padEnd(10);
    const rt = r.route.padEnd(46);
    const ov = (r.overflow ? "YES" : "0").padEnd(8);
    const bi = String(r.brokenImages.length).padEnd(9);
    const eh = `${r.consoleErrors.length}/${r.httpErrors.length}`.padEnd(8);
    const gl = String(r.webglContexts);
    console.log(`${status} | ${vp} | ${rt} | ${ov} | ${bi} | ${eh} | ${gl}`);
    if (!r.pass) {
      if (r.brokenImages.length) {
        console.log(`       Broken images: ${r.brokenImages.slice(0, 3).join(", ")}`);
      }
      if (r.consoleErrors.length) {
        console.log(`       Console/Runtime errors: ${r.consoleErrors.slice(0, 3).join(" | ")}`);
      }
      if (r.httpErrors.length) {
        console.log(`       HTTP errors: ${r.httpErrors.slice(0, 3).join(", ")}`);
      }
    }
  }
}

function printCwvTable(results) {
  console.log("\n=== 2. Core Web Vitals (LCP < 2500ms, CLS < 0.1, INP < 200ms) ===");
  const header =
    "Status | Viewport         | Route                                          | LCP (ms) | CLS    | INP (ms) | Control";
  console.log(header);
  console.log("-".repeat(header.length));

  for (const r of results) {
    const status = r.pass ? "PASS  " : "FAIL  ";
    const vp = r.viewport.padEnd(16);
    const rt = r.route.padEnd(46);
    const lcp = String(r.lcp).padEnd(8);
    const cls = r.cls.toFixed(4).padEnd(6);
    const inp = String(r.inp).padEnd(8);
    console.log(`${status} | ${vp} | ${rt} | ${lcp} | ${cls} | ${inp} | ${r.clicked}`);
  }
}

async function main() {
  const chromePath = findChrome();
  const profileDir = path.join(
    os.tmpdir(),
    `loopcore-verify-ui-phase6-${process.pid}-${Date.now()}`
  );
  fs.mkdirSync(profileDir, { recursive: true });

  console.log(`Phase 6 UI & CWV Gate`);
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Browser:  ${chromePath}`);

  const chrome = await connectChrome(chromePath, profileDir);
  const onSignal = () => {
    chrome.kill();
    process.exit(1);
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);

  const matrixResults = [];
  const cwvResults = [];

  try {
    for (const viewport of VIEWPORTS) {
      console.log(`Checking Matrix @ ${viewport.label}...`);
      for (const route of MATRIX_ROUTES) {
        matrixResults.push(await runMatrixCheck(chrome, route, viewport));
      }
    }

    for (const viewport of CWV_VIEWPORTS) {
      console.log(`Checking CWV @ ${viewport.label}...`);
      for (const route of CWV_ROUTES) {
        cwvResults.push(await runCwvCheck(chrome, route, viewport));
      }
    }

    try {
      await Promise.race([chrome.send("Browser.close"), sleep(3000)]);
    } catch {
      // Ignore close error
    }
  } finally {
    process.removeListener("SIGINT", onSignal);
    process.removeListener("SIGTERM", onSignal);
    chrome.kill();
    await Promise.race([chrome.exited, sleep(4000)]);
    for (let i = 0; i < 8; i++) {
      try {
        fs.rmSync(profileDir, { recursive: true, force: true });
        break;
      } catch {
        await sleep(300);
      }
    }
  }

  printMatrixTable(matrixResults);
  printCwvTable(cwvResults);

  const matrixFailures = matrixResults.filter((r) => !r.pass).length;
  const cwvFailures = cwvResults.filter((r) => !r.pass).length;
  const totalFailures = matrixFailures + cwvFailures;

  console.log(
    `\nSUMMARY: Matrix ${matrixResults.length - matrixFailures}/${matrixResults.length} passed, ` +
      `CWV ${cwvResults.length - cwvFailures}/${cwvResults.length} passed.`
  );

  process.exit(totalFailures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("verify-ui-phase6 failed:", err?.stack || err);
  process.exit(1);
});

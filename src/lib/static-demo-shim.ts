import {
  evaluateCouponEligibility,
  type CouponCartItem,
  type CouponRecord,
} from "@/lib/coupon-rules";
import { resolveWarrantyRoute } from "@/lib/warranty-routing";
import {
  parsePrebuiltComponents,
  parseProductBenchmarks,
} from "@/lib/product-schema";

declare global {
  interface Window {
    __loopcoreStaticShimInstalled?: boolean;
  }
}

interface DemoApiPayload {
  products: Array<Record<string, unknown>>;
  productDetails: Record<string, Record<string, unknown>>;
  categories: Array<Record<string, unknown>>;
  facets: {
    brands: string[];
    sockets: string[];
    ramTypes: string[];
  };
  storeConfig: Record<string, unknown>;
  tradeIn: {
    bonusPercent: number;
    bonusPromoName: string | null;
    campaign: Record<string, unknown>;
    catalog: Array<Record<string, unknown>>;
    sampleItems: Array<Record<string, unknown>>;
  };
  coupons: CouponRecord[];
  demoUsers: Array<Record<string, unknown>>;
  pcBuilds: {
    parts: Array<Record<string, unknown>>;
    savedBuilds: Array<Record<string, unknown>>;
  };
  accountOverview: {
    addresses: Array<Record<string, unknown>>;
    orders: Array<Record<string, unknown>>;
    repairs: Array<Record<string, unknown>>;
    claims: Array<Record<string, unknown>>;
    tradeIns: Array<Record<string, unknown>>;
    warranties: Array<Record<string, unknown>>;
    pcBuilds: Array<Record<string, unknown>>;
    notifications: Array<Record<string, unknown>>;
    coupons: Array<Record<string, unknown>>;
  };
  trackingRecords: Array<Record<string, unknown>>;
  adminDashboard: Record<string, unknown>;
  adminData: {
    products: Array<Record<string, unknown>>;
    categories: Array<Record<string, unknown>>;
    orders: Array<Record<string, unknown>>;
    repairs: Array<Record<string, unknown>>;
    technicians: Array<Record<string, unknown>>;
    submittedBuilds: Array<Record<string, unknown>>;
    claims: Array<Record<string, unknown>>;
    tradeIns: Array<Record<string, unknown>>;
    customers: Array<Record<string, unknown>>;
    stockItems: Array<Record<string, unknown>>;
    transactions: Array<Record<string, unknown>>;
    serials: Array<Record<string, unknown>>;
    claimIntakeQueue: Array<Record<string, unknown>>;
    promotions: Array<Record<string, unknown>>;
    coupons: Array<Record<string, unknown>>;
    banners: Array<Record<string, unknown>>;
    articles: Array<Record<string, unknown>>;
    faqs: Array<Record<string, unknown>>;
    reviews: Array<Record<string, unknown>>;
    cmsSettings: Record<string, unknown>;
    reports: Record<string, unknown>;
    settings: Array<Record<string, unknown>>;
    roles: Array<Record<string, unknown>>;
    users: Array<Record<string, unknown>>;
    auditLogs: Array<Record<string, unknown>>;
    qcQueue: Array<Record<string, unknown>>;
  };
}

const DEMO_USER_STORAGE_KEY = "loopcore_demo_user_email";
const DEMO_WISHLIST_STORAGE_KEY = "loopcore_demo_wishlist";
const DEMO_ORDERS_STORAGE_KEY = "loopcore_demo_orders";
const DEMO_BUILDS_STORAGE_KEY = "loopcore_demo_pc_builds";
const DEMO_REPAIRS_STORAGE_KEY = "loopcore_demo_repairs";
const DEMO_CLAIMS_STORAGE_KEY = "loopcore_demo_claims";
const DEMO_TRADEINS_STORAGE_KEY = "loopcore_demo_tradeins";

let demoDataPromise: Promise<DemoApiPayload> | null = null;
const memoryReviews: Record<string, Array<Record<string, unknown>>> = {};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function getStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function setStorageJson(key: string, val: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage errors
  }
}

async function parseRequestBody(init?: RequestInit): Promise<Record<string, unknown>> {
  if (!init?.body) return {};
  if (typeof init.body === "string") {
    try {
      return JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function getActiveDemoUser(data: DemoApiPayload): Record<string, unknown> | null {
  try {
    const email = window.localStorage.getItem(DEMO_USER_STORAGE_KEY);
    if (!email) return null;
    const found = data.demoUsers.find(
      (u) => String(u.email || "").toLowerCase() === email.toLowerCase()
    );
    if (found) return found;
    const registered = getStorageJson<Record<string, unknown> | null>(
      "loopcore_demo_registered_user",
      null
    );
    if (
      registered &&
      String(registered.email || "").toLowerCase() === email.toLowerCase()
    ) {
      return registered;
    }
    return null;
  } catch {
    return null;
  }
}

export function installStaticDemoFetch(): void {
  if (typeof window === "undefined") return;
  if (process.env.NEXT_PUBLIC_STATIC_DEMO !== "true") return;
  if (window.__loopcoreStaticShimInstalled) return;
  window.__loopcoreStaticShimInstalled = true;

  const originalFetch = window.fetch.bind(window);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

  async function loadDemoData(): Promise<DemoApiPayload> {
    if (!demoDataPromise) {
      demoDataPromise = originalFetch(`${basePath}/demo-api.json`)
        .then((res) => {
          if (!res.ok) throw new Error("Failed to load demo-api.json");
          return res.json() as Promise<DemoApiPayload>;
        })
        .catch((err) => {
          demoDataPromise = null;
          throw err;
        });
    }
    return demoDataPromise;
  }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    const apiPrefix = `${basePath}/api/`;
    let apiPath = "";
    if (parsedUrl.pathname.startsWith("/api/")) {
      apiPath = parsedUrl.pathname;
    } else if (basePath && parsedUrl.pathname.startsWith(apiPrefix)) {
      apiPath = parsedUrl.pathname.slice(basePath.length);
    } else {
      return originalFetch(input, init);
    }

    const method = (init?.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
    const data = await loadDemoData();

    // 1. Auth endpoints
    if (apiPath === "/api/auth/me" && method === "GET") {
      const user = getActiveDemoUser(data);
      const wishlistIds = user
        ? getStorageJson<string[]>(DEMO_WISHLIST_STORAGE_KEY, [])
        : [];
      return jsonResponse({
        user,
        unreadNotifications: user ? data.accountOverview.notifications.length || 2 : 0,
        wishlistIds,
      });
    }

    if (apiPath === "/api/auth/login" && method === "POST") {
      const body = await parseRequestBody(init);
      const email = String(body.email || "").trim().toLowerCase();
      let matched = data.demoUsers.find(
        (u) => String(u.email || "").toLowerCase() === email
      );
      if (!matched) {
        const reg = getStorageJson<Record<string, unknown> | null>(
          "loopcore_demo_registered_user",
          null
        );
        if (reg && String(reg.email || "").toLowerCase() === email) {
          matched = reg;
        }
      }
      if (!matched) {
        return jsonResponse(
          { error: "โหมด Demo: กรุณาใช้บัญชีทดสอบที่กำหนด หรือสมัครสมาชิกใหม่" },
          401
        );
      }
      try {
        window.localStorage.setItem(DEMO_USER_STORAGE_KEY, String(matched.email));
      } catch {
        // ignore
      }
      return jsonResponse({ user: matched });
    }

    if (apiPath === "/api/auth/logout" && method === "POST") {
      try {
        window.localStorage.removeItem(DEMO_USER_STORAGE_KEY);
      } catch {
        // ignore
      }
      return jsonResponse({ ok: true });
    }

    if (
      (apiPath === "/api/auth/register" || apiPath === "/api/auth/guest-convert") &&
      method === "POST"
    ) {
      const body = await parseRequestBody(init);
      const email = String(body.email || `demo-${Date.now()}@loopcore.th`)
        .trim()
        .toLowerCase();
      const fullName = String(body.fullName || "สมาชิก Demo LOOPCORE").trim();
      const newUser = {
        id: `demo-user-${Date.now()}`,
        email,
        fullName,
        phone: String(body.phone || ""),
        avatarUrl: null,
        roleCode: "customer",
        roleName: "Customer",
        roleNameTh: "ลูกค้าสมาชิก",
        permissions: [],
        customerId: `demo-cust-${Date.now()}`,
        memberCode: "LC-DEMO-999",
        tier: "silver",
        points: 100,
        tradeInCredit: 0,
        lineLinked: false,
        lineNotifyEnabled: false,
        phoneVerified: true,
      };
      setStorageJson("loopcore_demo_registered_user", newUser);
      try {
        window.localStorage.setItem(DEMO_USER_STORAGE_KEY, email);
      } catch {
        // ignore
      }
      return jsonResponse({ user: newUser, message: "สมัครสมาชิก Demo สำเร็จ" });
    }

    if (apiPath === "/api/auth/forgot-password" && method === "POST") {
      return jsonResponse({ message: "โหมด Demo: ส่งคำขอรีเซ็ตรหัสผ่านเรียบร้อยแล้ว" });
    }

    if (apiPath.startsWith("/api/auth/otp/") && method === "POST") {
      return jsonResponse({
        ok: true,
        verified: true,
        message: "โหมด Demo: ยืนยัน OTP สำเร็จ",
      });
    }

    // 2. Store config & Home
    if (apiPath === "/api/store-config" && method === "GET") {
      return jsonResponse(data.storeConfig);
    }

    // 3. Products catalog
    if (apiPath === "/api/products" && method === "GET") {
      const sp = parsedUrl.searchParams;
      const idsParam = sp.get("ids") || "";
      const category = sp.get("category") || "";
      const condition = sp.get("condition") || "";
      const grade = sp.get("grade") || "";
      const socket = (sp.get("socket") || "").trim().toLowerCase();
      const ramType = (sp.get("ramType") || "").trim().toLowerCase();
      const brand = (sp.get("brand") || "").trim().toLowerCase();
      const search = (sp.get("search") || "").trim().toLowerCase();
      const pcRole = sp.get("pcRole") || "";
      const sort = sp.get("sort") || "popular";
      const inStockOnly = sp.get("inStock") === "true";
      const minPrice = Number(sp.get("minPrice") || 0);
      const maxPrice = Number(sp.get("maxPrice") || 0);
      const page = Math.max(1, Number(sp.get("page") || 1));
      const limit = Math.min(60, Math.max(1, Number(sp.get("limit") || 24)));

      let list = [...data.products];

      if (idsParam) {
        const idSet = new Set(
          idsParam
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        );
        if (idSet.size > 0) {
          list = list.filter((p) => idSet.has(String(p.id)));
        }
      }
      if (category && category !== "all") {
        list = list.filter((p) => p.category_slug === category);
      }
      if (condition && condition !== "all") {
        const norm = condition === "certified" ? "used_certified" : condition;
        list = list.filter((p) => p.condition_type === norm);
      }
      if (grade && grade !== "all") {
        list = list.filter((p) => p.condition_grade === grade);
      }
      if (socket && socket !== "all") {
        list = list.filter((p) => {
          const meta = (p.compatibility_meta || {}) as Record<string, unknown>;
          return String(meta.socket || "").toLowerCase() === socket;
        });
      }
      if (ramType && ramType !== "all") {
        list = list.filter((p) => {
          const meta = (p.compatibility_meta || {}) as Record<string, unknown>;
          const rt = String(meta.ram_type || meta.memory_type || "").toLowerCase();
          const supported = Array.isArray(meta.supported_memory)
            ? meta.supported_memory.map((x) => String(x).toLowerCase())
            : [];
          return rt === ramType || supported.includes(ramType);
        });
      }
      if (brand && brand !== "all") {
        list = list.filter((p) => String(p.brand || "").toLowerCase() === brand);
      }
      if (pcRole) {
        list = list.filter((p) => p.pc_builder_role === pcRole);
      }
      if (inStockOnly) {
        list = list.filter((p) => Number(p.stock_qty || 0) > 0);
      }
      if (minPrice > 0) {
        list = list.filter((p) => Number(p.sale_price || 0) >= minPrice);
      }
      if (maxPrice > 0) {
        list = list.filter((p) => Number(p.sale_price || 0) <= maxPrice);
      }
      if (search) {
        list = list.filter((p) =>
          [p.name, p.name_th, p.brand, p.sku, p.short_description]
            .map((v) => String(v || "").toLowerCase())
            .some((v) => v.includes(search))
        );
      }

      if (sort === "price_asc") {
        list.sort((a, b) => Number(a.sale_price) - Number(b.sale_price));
      } else if (sort === "price_desc") {
        list.sort((a, b) => Number(b.sale_price) - Number(a.sale_price));
      } else if (sort === "newest") {
        list.sort(
          (a, b) =>
            new Date(String(b.created_at || 0)).getTime() -
            new Date(String(a.created_at || 0)).getTime()
        );
      } else {
        list.sort((a, b) => Number(b.popularity_score || 0) - Number(a.popularity_score || 0));
      }

      const total = list.length;
      const offset = (page - 1) * limit;
      const paged = list.slice(offset, offset + limit);

      return jsonResponse({
        products: paged,
        categories: data.categories,
        facets: data.facets,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    }

    // 4. Product detail
    if (apiPath.startsWith("/api/products/")) {
      const slug = decodeURIComponent(apiPath.replace("/api/products/", "").replace(/\/$/, ""));
      let detail = data.productDetails[slug];
      if (!detail) {
        detail = Object.values(data.productDetails).find(
          (d) => String((d.product as Record<string, unknown>)?.id || "") === slug
        ) as Record<string, unknown>;
      }
      if (!detail) {
        return jsonResponse({ error: "ไม่พบสินค้าที่ต้องการ" }, 404);
      }

      if (method === "POST") {
        const user = getActiveDemoUser(data);
        if (!user) {
          return jsonResponse({ error: "กรุณาเข้าสู่ระบบก่อนรีวิวสินค้า" }, 401);
        }
        const body = await parseRequestBody(init);
        const newReview = {
          id: `demo-rev-${Date.now()}`,
          reviewer_name: String(user.fullName || "Demo Member"),
          rating: Number(body.rating || 5),
          title: String(body.title || "รีวิวสินค้า"),
          comment: String(body.comment || ""),
          is_verified_purchase: true,
          created_at: new Date().toISOString(),
        };
        if (!memoryReviews[slug]) memoryReviews[slug] = [];
        memoryReviews[slug].unshift(newReview);
        return jsonResponse({ review: newReview, message: "ส่งรีวิวสำเร็จ" }, 201);
      }

      const extraReviews = memoryReviews[slug] || [];
      const baseReviews = Array.isArray(detail.reviews) ? detail.reviews : [];
      const rawProduct =
        detail.product && typeof detail.product === "object"
          ? (detail.product as Record<string, unknown>)
          : {};
      const qcObj =
        rawProduct.qc && typeof rawProduct.qc === "object"
          ? (rawProduct.qc as Record<string, unknown>)
          : {};
      const testResultsObj =
        rawProduct.test_results && typeof rawProduct.test_results === "object"
          ? rawProduct.test_results
          : qcObj.raw;
      const compatMetaObj =
        rawProduct.compatibility_meta &&
        typeof rawProduct.compatibility_meta === "object"
          ? rawProduct.compatibility_meta
          : rawProduct.compatibility_specs;

      const normalizedProduct = {
        ...rawProduct,
        official_url:
          typeof rawProduct.official_url === "string"
            ? rawProduct.official_url
            : "",
        rich_overview: Array.isArray(rawProduct.rich_overview)
          ? rawProduct.rich_overview
          : [],
        prebuilt_components:
          Array.isArray(rawProduct.prebuilt_components) &&
          rawProduct.prebuilt_components.length > 0
            ? parsePrebuiltComponents({
                prebuilt_components: rawProduct.prebuilt_components,
              })
            : parsePrebuiltComponents(compatMetaObj),
        benchmarks: parseProductBenchmarks(testResultsObj, {
          time_spy: typeof qcObj.time_spy === "number" ? qcObj.time_spy : null,
          max_temp_c:
            typeof qcObj.max_temp_c === "number" ? qcObj.max_temp_c : null,
          burn_in_hours:
            typeof qcObj.burn_in_hours === "number"
              ? qcObj.burn_in_hours
              : null,
          passed: typeof qcObj.passed === "boolean" ? qcObj.passed : undefined,
        }),
      };

      const rawImages = Array.isArray(detail.images) ? detail.images : [];
      const seenImgUrls = new Set<string>();
      const sanitizedImages = rawImages
        .filter((img) => {
          if (!img || typeof img !== "object") return false;
          const url = (img as Record<string, unknown>).url;
          if (typeof url !== "string") return false;
          const trimmed = url.trim();
          if (!trimmed || seenImgUrls.has(trimmed)) return false;
          seenImgUrls.add(trimmed);
          return true;
        })
        .map((img) => {
          const rec = img as Record<string, unknown>;
          return { ...rec, url: String(rec.url).trim() };
        });

      return jsonResponse({
        ...detail,
        images: sanitizedImages,
        product: normalizedProduct,
        reviews: [...extraReviews, ...baseReviews],
      });
    }

    // 5. Wishlist
    if (apiPath === "/api/wishlist" && method === "POST") {
      const body = await parseRequestBody(init);
      const productId = String(body.productId || "");
      const current = getStorageJson<string[]>(DEMO_WISHLIST_STORAGE_KEY, []);
      const exists = current.includes(productId);
      const next = exists ? current.filter((id) => id !== productId) : [...current, productId];
      setStorageJson(DEMO_WISHLIST_STORAGE_KEY, next);
      return jsonResponse({ wishlisted: !exists });
    }

    // 6. Coupons validate
    if (apiPath === "/api/coupons/validate") {
      if (method === "GET") {
        return jsonResponse({ coupons: data.coupons });
      }
      const body = await parseRequestBody(init);
      const cleanCode = String(body.code || "").trim().toUpperCase();
      if (!cleanCode) {
        return jsonResponse({ error: "กรุณากรอกรหัสคูปอง" }, 400);
      }
      const coupon = data.coupons.find((c) => c.code.toUpperCase() === cleanCode);
      const reqItems = Array.isArray(body.items)
        ? (body.items as Array<{ productId: string; quantity: number }>)
        : [];
      const resolvedItems: CouponCartItem[] = [];
      for (const item of reqItems) {
        const prod = data.products.find((p) => p.id === item.productId);
        if (prod) {
          resolvedItems.push({
            productId: String(prod.id),
            conditionType: String(prod.condition_type),
            categorySlug: String(prod.category_slug || ""),
            lineTotal: Number(prod.sale_price || 0) * Math.max(1, Number(item.quantity || 1)),
          });
        }
      }
      const checkoutPolicy = (data.storeConfig.checkoutPolicy || {}) as Record<string, unknown>;
      const evaluation = evaluateCouponEligibility({
        coupon,
        items: resolvedItems,
        fallbackSubtotal: Number(body.subtotal || 0),
        customerOrderCount: 0,
        isGuest: !getActiveDemoUser(data),
        paymentMethod: (body.paymentMethod as string | null) ?? null,
        allowCouponWithInstallment0: Boolean(checkoutPolicy.allow_coupon_with_installment_0),
      });
      if (!evaluation.valid) {
        return jsonResponse({ error: evaluation.error }, 400);
      }
      return jsonResponse(evaluation);
    }

    // 7. PC Builds
    if (apiPath === "/api/pc-builds") {
      const localBuilds = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_BUILDS_STORAGE_KEY,
        []
      );
      if (method === "GET") {
        const shareCode = (parsedUrl.searchParams.get("shareCode") || "").trim();
        const allBuilds = [...localBuilds, ...data.pcBuilds.savedBuilds];
        const sharedBuild = shareCode
          ? allBuilds.find((b) => b.share_code === shareCode) ?? null
          : null;
        return jsonResponse({
          parts: data.pcBuilds.parts,
          savedBuilds: allBuilds,
          sharedBuild,
        });
      }
      if (method === "POST") {
        const body = await parseRequestBody(init);
        const shareCode = `LCB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
        const build = {
          id: `demo-build-${Date.now()}`,
          share_code: shareCode,
          build_name: String(body.buildName || "My Custom LoopCore PC"),
          budget: body.budget ?? null,
          selected_parts: body.selectedParts || {},
          total_price: Number(body.totalPrice || 0),
          estimated_wattage: Number(body.estimatedWattage || 0),
          compatibility_warnings: body.compatibilityWarnings || [],
          addons: body.addons || {},
          status:
            body.action === "review" || body.status === "submitted_for_review"
              ? "submitted_for_review"
              : "saved",
          customer_notes: String(body.customerNotes || ""),
          created_at: new Date().toISOString(),
        };
        setStorageJson(DEMO_BUILDS_STORAGE_KEY, [build, ...localBuilds]);
        return jsonResponse({
          build,
          shareCode,
          message:
            body.action === "share"
              ? "สร้างลิงก์แชร์ชุดสเปกสำเร็จ (โหมด Demo)"
              : "บันทึกชุดสเปกสำเร็จ (โหมด Demo)",
        });
      }
    }

    // 8. Trade-ins
    if (apiPath === "/api/trade-ins") {
      const localTradeIns = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_TRADEINS_STORAGE_KEY,
        []
      );
      if (method === "GET") {
        const user = getActiveDemoUser(data);
        return jsonResponse({
          bonusPercent: data.tradeIn.bonusPercent,
          bonusPromoName: data.tradeIn.bonusPromoName,
          campaign: data.tradeIn.campaign,
          catalog: data.tradeIn.catalog,
          items: user ? [...localTradeIns, ...data.tradeIn.sampleItems] : [],
        });
      }
      if (method === "POST") {
        const body = await parseRequestBody(init);
        const reqNum = `TI-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
        const created = {
          id: `demo-ti-${Date.now()}`,
          request_number: reqNum,
          status: "submitted",
          work_status: "received_request",
          estimated_min_value: Number(body.estimatedMinValue || 5000),
          estimated_max_value: Number(body.estimatedMaxValue || 7500),
          bonus_percent: data.tradeIn.bonusPercent,
          payout_type: String(body.payoutType || "store_credit"),
          dropoff_method: String(body.dropoffMethod || "store_dropoff"),
          created_at: new Date().toISOString(),
          items: Array.isArray(body.items) ? body.items : [],
        };
        setStorageJson(DEMO_TRADEINS_STORAGE_KEY, [created, ...localTradeIns]);
        return jsonResponse({
          tradeIn: created,
          requestNumber: reqNum,
          message: `ส่งคำขอ Trade-in ${reqNum} สำเร็จ (โหมด Demo)`,
        });
      }
    }

    // 9. Repairs
    if (apiPath === "/api/repairs") {
      const localRepairs = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_REPAIRS_STORAGE_KEY,
        []
      );
      if (method === "GET") {
        const code = (parsedUrl.searchParams.get("code") || "").trim().toUpperCase();
        const all = [...localRepairs, ...data.accountOverview.repairs];
        if (code) {
          const found = all.find((r) => String(r.repair_code || "").toUpperCase() === code);
          if (!found) {
            return jsonResponse({ error: "ไม่พบรหัสงานซ่อมนี้ในระบบ" }, 404);
          }
          return jsonResponse({ repair: found, history: found.history || [] });
        }
        const user = getActiveDemoUser(data);
        return jsonResponse({ repairs: user ? all : [] });
      }
      if (method === "POST") {
        const body = await parseRequestBody(init);
        const repairCode = `REP-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
        const created = {
          id: `demo-rep-${Date.now()}`,
          repair_code: repairCode,
          service_type: String(body.serviceType || "repair"),
          device_description: String(body.deviceDescription || "PC Hardware"),
          symptom_description: String(body.symptomDescription || ""),
          status: "received",
          work_status: "received_request",
          quoted_total: 0,
          appointment_date: String(body.appointmentDate || ""),
          appointment_slot: String(body.appointmentSlot || "10:00-12:00"),
          created_at: new Date().toISOString(),
          history: [
            {
              new_status: "received",
              note: "รับแจ้งคิวซ่อม (โหมด Demo)",
              created_at: new Date().toISOString(),
            },
          ],
        };
        setStorageJson(DEMO_REPAIRS_STORAGE_KEY, [created, ...localRepairs]);
        return jsonResponse({
          repair: created,
          repairCode,
          message: `จองคิวบริการ ${repairCode} สำเร็จ (โหมด Demo)`,
        });
      }
    }

    // 10. Tracking & Claims
    if (apiPath === "/api/tracking" && method === "GET") {
      const q = (parsedUrl.searchParams.get("q") || "").trim().toUpperCase();
      if (!q) return jsonResponse({ records: [] });

      const localClaims = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_CLAIMS_STORAGE_KEY,
        []
      );
      const localOrders = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_ORDERS_STORAGE_KEY,
        []
      );
      const localRepairs = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_REPAIRS_STORAGE_KEY,
        []
      );
      const localTradeIns = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_TRADEINS_STORAGE_KEY,
        []
      );

      const allTracking: Array<Record<string, unknown>> = [];
      const seenKeys = new Set<string>();
      const pushUnique = (rec: Record<string, unknown>) => {
        const typeKey = String(rec.entityType || "").trim().toLowerCase();
        const codeKey = String(rec.code || "").trim().toUpperCase();
        if (!codeKey) return;
        const key = `${typeKey}:${codeKey}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        allTracking.push(rec);
      };

      for (const rec of data.trackingRecords) {
        pushUnique(rec);
      }

      // Claims from local demo + member overview + adminData
      const mergedClaims = [
        ...localClaims,
        ...(Array.isArray(data.accountOverview.claims) ? data.accountOverview.claims : []),
        ...(Array.isArray(data.adminData.claims) ? data.adminData.claims : []),
      ];
      for (const c of mergedClaims) {
        const routeStr = String(c.warranty_route || "");
        const routing = resolveWarrantyRoute({
          warrantyType:
            String(c.warranty_type || "") ||
            (routeStr === "manufacturer_center"
              ? "official"
              : routeStr === "shop_lab"
                ? "shop"
                : "none"),
          warrantyDays: Number(c.warranty_days ?? (routeStr === "paid_repair" ? 0 : 90)),
          expiresAt: (c.expires_at as string | null) ?? null,
          conditionType: (c.condition_type as string | null) ?? null,
        });
        pushUnique({
          entityType: "claim",
          code: c.claim_code,
          title: String(c.product_name || "รายการแจ้งเคลมประกัน"),
          subtitle: String(c.issue_description || ""),
          serialNumber: c.serial_number ?? null,
          orderNumber: c.order_number ?? null,
          workStatus: String(c.work_status || "received_request"),
          timelineMode: "full",
          warrantyRouting: routing,
          technicianNotes: String(c.technician_notes || ""),
          history: Array.isArray(c.history) ? c.history : [],
          updatedAt: c.updated_at || c.created_at || new Date().toISOString(),
        });
      }

      // Repairs from local demo + member overview + adminData
      const mergedRepairs = [
        ...localRepairs,
        ...(Array.isArray(data.accountOverview.repairs) ? data.accountOverview.repairs : []),
        ...(Array.isArray(data.adminData.repairs) ? data.adminData.repairs : []),
      ];
      for (const r of mergedRepairs) {
        pushUnique({
          entityType: "repair",
          code: r.repair_code,
          title: String(r.device_description || "งานซ่อม"),
          subtitle: String(r.symptom_description || ""),
          serialNumber: r.serial_number ?? null,
          workStatus: String(r.work_status || "received_request"),
          timelineMode: "full",
          quotedTotal: r.quoted_total,
          technicianName: r.technician_name || null,
          technicianNotes: String(r.technician_notes || ""),
          history: Array.isArray(r.history)
            ? r.history
            : [{ new_work_status: "received_request", note: "รับแจ้งคิวซ่อม (Demo)", created_at: r.created_at }],
          updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
        });
      }

      // Trade-ins from local demo + sampleItems + overview + adminData
      const mergedTradeIns = [
        ...localTradeIns,
        ...(Array.isArray(data.tradeIn.sampleItems) ? data.tradeIn.sampleItems : []),
        ...(Array.isArray(data.accountOverview.tradeIns) ? data.accountOverview.tradeIns : []),
        ...(Array.isArray(data.adminData.tradeIns) ? data.adminData.tradeIns : []),
      ];
      for (const ti of mergedTradeIns) {
        const items = Array.isArray(ti.items) ? (ti.items as Array<Record<string, unknown>>) : [];
        const firstItem = items[0] || {};
        const brand = String(ti.brand || firstItem.brand || "");
        const model = String(ti.model || firstItem.model || "อุปกรณ์ Trade-in");
        const serialNumber = (ti.serial_number ?? firstItem.serial_number ?? null) as string | null;
        pushUnique({
          entityType: "trade_in",
          code: ti.request_number,
          title: `${brand} ${model}`.trim(),
          subtitle: ti.offered_credit_price
            ? `ราคาเสนอซื้อ ฿${Number(ti.offered_cash_price ?? 0).toLocaleString()} / เครดิตร้าน ฿${Number(ti.offered_credit_price).toLocaleString()}`
            : `ประเมินเบื้องต้น ฿${Number(ti.estimated_min_value ?? 0).toLocaleString()}–฿${Number(ti.estimated_max_value ?? 0).toLocaleString()}`,
          serialNumber,
          workStatus: String(ti.work_status || "received_request"),
          timelineMode: "trade_in",
          history: Array.isArray(ti.history) ? ti.history : [],
          updatedAt: ti.updated_at || ti.created_at || new Date().toISOString(),
        });
      }

      // Orders from local demo + overview + adminData
      const mergedOrders = [
        ...localOrders,
        ...(Array.isArray(data.accountOverview.orders) ? data.accountOverview.orders : []),
        ...(Array.isArray(data.adminData.orders) ? data.adminData.orders : []),
      ];
      for (const o of mergedOrders) {
        const orderStatus = String(o.order_status || "confirmed");
        pushUnique({
          entityType: "order",
          code: o.order_number,
          title: `คำสั่งซื้อ ${o.order_number}`,
          subtitle: `สถานะออเดอร์: ${orderStatus} • ยอดรวม ฿${Number(o.total_amount || 0).toLocaleString()}`,
          orderNumber: o.order_number,
          workStatus:
            orderStatus === "delivered"
              ? "closed"
              : orderStatus === "shipped"
                ? "shipping_return"
                : "received_request",
          timelineMode: "full",
          history: [
            {
              new_work_status: "received_request",
              note: `สร้างคำสั่งซื้อ ${o.order_number} เรียบร้อย`,
              created_at: o.created_at,
            },
          ],
          updatedAt: o.updated_at || o.created_at || new Date().toISOString(),
        });
      }

      // Warranties (deduplicated against claims sharing same serialNumber)
      const claimedSerials = new Set(
        allTracking
          .filter((rec) => rec.entityType === "claim" && rec.serialNumber)
          .map((rec) => String(rec.serialNumber).trim().toUpperCase())
      );
      const warranties = Array.isArray(data.accountOverview.warranties)
        ? data.accountOverview.warranties
        : [];
      for (const w of warranties) {
        const normSn = w.serial_number ? String(w.serial_number).trim().toUpperCase() : "";
        if (normSn && claimedSerials.has(normSn)) continue;
        const routing = resolveWarrantyRoute({
          warrantyType: String(w.warranty_type || "shop"),
          warrantyDays: Number(w.warranty_days || 90),
          expiresAt: (w.expires_at as string | null) ?? null,
          conditionType: String(w.condition_type || "used_certified"),
        });
        pushUnique({
          entityType: "warranty",
          code: w.warranty_code,
          title: String(w.product_name_th || w.product_name || "ใบรับประกันสินค้า"),
          subtitle: `ใบรับประกัน ${w.warranty_code}`,
          serialNumber: w.serial_number ?? null,
          orderNumber: w.order_number ?? null,
          workStatus: "received_request",
          timelineMode: "full",
          warrantyRouting: routing,
          history: [],
          updatedAt: w.expires_at || new Date().toISOString(),
        });
      }

      const normFields = (rec: Record<string, unknown>) =>
        [rec.code, rec.serialNumber, rec.orderNumber]
          .filter(Boolean)
          .map((v) => String(v).trim().toUpperCase());

      const exactMatches = allTracking.filter((rec) => normFields(rec).includes(q));
      const records =
        exactMatches.length > 0
          ? exactMatches
          : allTracking.filter((rec) => normFields(rec).some((v) => v.includes(q)));

      return jsonResponse({ records });
    }

    if (apiPath === "/api/claims") {
      const localClaims = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_CLAIMS_STORAGE_KEY,
        []
      );
      if (method === "GET") {
        const lookup = (parsedUrl.searchParams.get("lookup") || "").trim().toUpperCase();
        if (lookup) {
          const w = data.accountOverview.warranties.find((item) =>
            [item.serial_number, item.warranty_code, item.order_number]
              .filter(Boolean)
              .some((v) => String(v).trim().toUpperCase() === lookup)
          );
          if (!w) {
            return jsonResponse({
              found: false,
              warranty: null,
              routing: resolveWarrantyRoute({ warrantyType: "none", warrantyDays: 0 }),
            });
          }
          const routing = resolveWarrantyRoute({
            warrantyType: String(w.warranty_type || "shop"),
            warrantyDays: Number(w.warranty_days || 90),
            expiresAt: String(w.expires_at || ""),
            conditionType: String(w.condition_type || "used_certified"),
          });
          return jsonResponse({
            found: true,
            warranty: {
              id: w.id,
              warrantyCode: w.warranty_code,
              serialNumber: w.serial_number,
              orderNumber: w.order_number,
              productName: w.product_name_th,
              warrantyType: w.warranty_type,
              warrantyDays: w.warranty_days,
              expiresAt: w.expires_at,
            },
            routing,
          });
        }
        return jsonResponse({
          claims: [...localClaims, ...data.accountOverview.claims],
          warranties: data.accountOverview.warranties,
        });
      }
      if (method === "POST") {
        const body = await parseRequestBody(init);
        const claimCode = `LC-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
        const created = {
          id: `demo-claim-${Date.now()}`,
          claim_code: claimCode,
          serial_number: String(body.serialNumber || "").trim() || null,
          order_number: String(body.orderNumber || "").trim() || null,
          product_name: String(body.productName || "อุปกรณ์ที่แจ้งเคลม").trim(),
          issue_description: String(body.issueDescription || "").trim(),
          work_status: "received_request",
          warranty_route: "shop_lab",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          history: [
            {
              new_work_status: "received_request",
              note: "รับเรื่องแจ้งเคลม (โหมด Demo)",
              created_at: new Date().toISOString(),
            },
          ],
        };
        setStorageJson(DEMO_CLAIMS_STORAGE_KEY, [created, ...localClaims]);
        return jsonResponse({
          claim: created,
          claimCode,
          message: `เปิดใบเคลม ${claimCode} สำเร็จ (โหมด Demo)`,
        });
      }
    }

    // 11. Orders & Checkout
    if (apiPath === "/api/orders" && method === "POST") {
      const body = await parseRequestBody(init);
      const reqItems = Array.isArray(body.items)
        ? (body.items as Array<{ productId: string; quantity: number }>)
        : [];
      let subtotal = 0;
      const orderItems: Array<Record<string, unknown>> = [];
      for (const reqItem of reqItems) {
        const prod = data.products.find((p) => p.id === reqItem.productId);
        if (prod) {
          const qty = Math.max(1, Number(reqItem.quantity || 1));
          const price = Number(prod.sale_price || 0);
          subtotal += price * qty;
          orderItems.push({
            id: `demo-oi-${Date.now()}-${orderItems.length}`,
            product_name_snapshot: prod.name_th,
            sku_snapshot: prod.sku,
            condition_type: prod.condition_type,
            quantity: qty,
            unit_price: price,
            line_total: price * qty,
            warranty_days: prod.warranty_days || 0,
          });
        }
      }
      const shippingFee = subtotal >= 3000 ? 0 : 120;
      const orderNumber = `LC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
      const order = {
        id: `demo-order-${Date.now()}`,
        order_number: orderNumber,
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: 0,
        trade_in_credit_used: 0,
        total_amount: subtotal + shippingFee,
        order_status: "confirmed",
        payment_status: body.paymentMethod === "cod" ? "pending" : "paid",
        shipping_address_snapshot: body.shippingAddress || {},
        created_at: new Date().toISOString(),
        items: orderItems,
        payments: [
          {
            payment_method: String(body.paymentMethod || "promptpay_qr"),
            slip_image_url: body.slipImageUrl || null,
            transfer_reference: body.transferReference || "",
            status: "verified",
          },
        ],
      };
      const existingOrders = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_ORDERS_STORAGE_KEY,
        []
      );
      setStorageJson(DEMO_ORDERS_STORAGE_KEY, [order, ...existingOrders]);
      return jsonResponse({
        order,
        earnedPoints: Math.floor((subtotal + shippingFee) / 100),
        guestAccessToken: "demo-guest-token",
        message: "สร้างคำสั่งซื้อสำเร็จ (โหมด Demo)!",
      });
    }

    if (apiPath.startsWith("/api/orders/") && method === "GET") {
      const orderNumber = decodeURIComponent(
        apiPath.replace("/api/orders/", "").replace(/\/$/, "")
      );
      const localOrders = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_ORDERS_STORAGE_KEY,
        []
      );
      const allOrders = [...localOrders, ...data.accountOverview.orders];
      const order = allOrders.find(
        (o) => o.order_number === orderNumber || o.id === orderNumber
      );
      if (!order) return jsonResponse({ error: "ไม่พบคำสั่งซื้อ" }, 404);
      return jsonResponse({
        order,
        items: order.items || [],
        payments: order.payments || [],
        shipment: null,
        warranties: [],
      });
    }

    // 12. Account overview & profile
    if (apiPath === "/api/account/overview" && method === "GET") {
      const user = getActiveDemoUser(data);
      if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
      const localOrders = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_ORDERS_STORAGE_KEY,
        []
      );
      const localRepairs = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_REPAIRS_STORAGE_KEY,
        []
      );
      const localTradeIns = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_TRADEINS_STORAGE_KEY,
        []
      );
      const localBuilds = getStorageJson<Array<Record<string, unknown>>>(
        DEMO_BUILDS_STORAGE_KEY,
        []
      );
      const wishlistIds = getStorageJson<string[]>(DEMO_WISHLIST_STORAGE_KEY, []);
      const wishlist = data.products.filter((p) => wishlistIds.includes(String(p.id)));
      return jsonResponse({
        ...data.accountOverview,
        orders: [...localOrders, ...data.accountOverview.orders],
        repairs: [...localRepairs, ...data.accountOverview.repairs],
        tradeIns: [...localTradeIns, ...data.accountOverview.tradeIns],
        pcBuilds: [...localBuilds, ...data.accountOverview.pcBuilds],
        wishlist,
      });
    }

    if (apiPath === "/api/account/profile") {
      return jsonResponse({
        addresses: data.accountOverview.addresses,
        message: "อัปเดตข้อมูลเรียบร้อย (โหมด Demo)",
      });
    }

    // 13. Upload simulation
    if (apiPath === "/api/upload" && method === "POST") {
      return jsonResponse({
        url: `${basePath}/images/hero-pc.jpg`,
        filename: "demo-upload.jpg",
        bucket: "general",
      });
    }

    // 14. Admin APIs
    if (apiPath === "/api/admin/dashboard") {
      return jsonResponse(data.adminDashboard);
    }
    if (apiPath === "/api/admin/products") {
      if (method === "GET") {
        return jsonResponse({
          products: data.adminData.products,
          categories: data.adminData.categories,
        });
      }
      return jsonResponse({ message: "บันทึกข้อมูลสินค้าเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/orders") {
      if (method === "GET") {
        return jsonResponse({ orders: data.adminData.orders });
      }
      return jsonResponse({ message: "อัปเดตคำสั่งซื้อเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/repairs") {
      if (method === "GET") {
        return jsonResponse({
          repairs: data.adminData.repairs,
          technicians: data.adminData.technicians,
          submittedBuilds: data.adminData.submittedBuilds,
          claims: data.adminData.claims,
        });
      }
      return jsonResponse({ message: "อัปเดตงานซ่อมเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/trade-ins") {
      if (method === "GET") {
        return jsonResponse({
          tradeIns: data.adminData.tradeIns,
          categories: data.adminData.categories,
          catalog: data.tradeIn.catalog,
        });
      }
      return jsonResponse({ message: "อัปเดต Trade-in เรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/customers") {
      if (method === "GET") {
        return jsonResponse({ customers: data.adminData.customers });
      }
      return jsonResponse({ message: "อัปเดตข้อมูลสมาชิกเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/inventory") {
      if (method === "GET") {
        return jsonResponse({
          stockItems: data.adminData.stockItems,
          transactions: data.adminData.transactions,
          serials: data.adminData.serials,
          claimIntakeQueue: data.adminData.claimIntakeQueue,
        });
      }
      return jsonResponse({ message: "อัปเดตคลังสินค้าเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/promotions") {
      if (method === "GET") {
        return jsonResponse({
          promotions: data.adminData.promotions,
          coupons: data.adminData.coupons,
          categories: data.adminData.categories,
        });
      }
      return jsonResponse({ message: "อัปเดตโปรโมชั่นเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/cms") {
      if (method === "GET") {
        return jsonResponse({
          banners: data.adminData.banners,
          articles: data.adminData.articles,
          faqs: data.adminData.faqs,
          reviews: data.adminData.reviews,
          settings: data.adminData.cmsSettings,
        });
      }
      return jsonResponse({ message: "บันทึก CMS เรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/reports") {
      return jsonResponse(data.adminData.reports);
    }
    if (apiPath === "/api/admin/settings") {
      if (method === "GET") {
        return jsonResponse({
          settings: data.adminData.settings,
          roles: data.adminData.roles,
          users: data.adminData.users,
          auditLogs: data.adminData.auditLogs,
        });
      }
      return jsonResponse({ message: "บันทึกการตั้งค่าเรียบร้อย (โหมด Demo)" });
    }
    if (apiPath === "/api/admin/qc") {
      if (method === "GET") {
        return jsonResponse({ qcQueue: data.adminData.qcQueue });
      }
      return jsonResponse({ message: "บันทึกผล QC เรียบร้อย (โหมด Demo)" });
    }

    // Fallback for any other /api/* route
    return jsonResponse({ ok: true, demo: true });
  };
}

# สรุปผลการดำเนินการ LOOPCORE: Phase 1 ถึง Phase 4

เอกสารฉบับนี้สรุปรายละเอียดการดำเนินงานทั้งหมดตั้งแต่การตั้งค่าสกิลหลักของโปรเจกต์ (`loopcore-guardrails`) จนถึง **Phase 1 – Phase 4** บนคลังโค้ด `LOOPCORE` เพื่อใช้เป็นหลักฐานอ้างอิงสำหรับการตรวจสอบ การเปิดทดสอบจริง และการส่งต่องานในรอบถัดไป

---

## 1. บทสรุปผู้บริหาร (Executive Summary)

- **โปรเจกต์:** LOOPCORE (`d:\Users\tum\Desktop\loopcore\loopcore2`)
- **Branch / Base Commit:** `main` (ฐานข้อมูลโค้ดต่อจาก commit `3dba736`)
- **สถานะไฟล์ทั้งหมด (Working Tree):** ยังไม่ได้ commit/push ขึ้น `origin/main` เพื่อให้ตรวจสอบก่อนนำขึ้นระบบ
- **ปริมาณงานรวม:**
  - **24 ไฟล์ที่แก้ไข** (`+4,333 / -1,150` บรรทัด)
  - **7 ไฟล์ที่สร้างใหม่** (1 Workspace Skill, 1 SQL Migration, 5 Modular TypeScript/React Modules & Components)
- **หลักความถูกต้องกลาง (Single Source of Truth):**
  - `src/lib/standards.ts` — **ไม่ถูกแก้ไข** คงกฎนโยบายประกันและกฎธุรกิจเดิมครบ 100%
  - `src/app/globals.css` — **ไม่ถูกแก้ไข** คง Design Tokens ชุด **Obsidian Monochrome + QC Green** เป็นแหล่งอ้างอิงหลักเดียว

### ภาพรวมสถานะทุกระยะ

| ระยะ | หัวข้องานหลัก | รูปแบบการดำเนินงาน | Guardrail Audit | `tsc` / `eslint` / `build` |
| --- | --- | --- | --- | --- |
| **Skill Setup** | ตั้งค่า `loopcore-guardrails` และเชื่อมใน `README.md` | Single-agent | บังคับใช้ทุก Phase | — |
| **Phase 1** | Foundation, Data Integrity & Trust (`docs`, `MASTER.md`, Footer/Navbar RBAC, `/services` Tracking) | Direct implementation | PASS (Static audits + Smoke checks) | PASS / PASS / PASS (62/62) |
| **Phase 2** | PC Builder (`/pc-builder`) Layout & UX Overhaul (3-column, `฿0` empty state, Qty Stepper, Filter Pills, Guide Accordion) | `/swarm` (`engine-dev`, `chrome-dev`, `ui-builder` + `@verifier`) | PASS (`55/55` checks) | PASS / PASS / PASS (62/62) |
| **Phase 3** | Product Detail Page (`/product/[slug]`) Conversion & Spec Upgrade (Rich Overview, 8-part table, Benchmark FPS, Buy Now, Sticky Bar) | `/swarm` (`pdp-data`, `pdp-modules`, `pdp-page` + `@verifier`) | PASS (`48/48` checks หลังแก้ `var(--accent)` 1 จุด) | PASS / PASS / PASS (62/62) |
| **Phase 4** | Cart, Home, Shop/Certified & Trade-in UX & Visual Polish (Coupon Disabled State, Checkout Stepper, Partner Strip, Card Telemetry, Sticky Filter, Empty State Preview) | `/swarm` (`cart-dev`, `home-dev`, `catalog-dev`, `tradein-dev` + `@verifier`) | PASS (`89/89` checks รอบแรก) | PASS / PASS / PASS (62/62) |

---

## 2. การตั้งค่าสกิลหลักของโปรเจกต์ (Project Guardrails Skill)

- **สร้างใหม่:** `.agents/skills/loopcore-guardrails/SKILL.md` (`4,130` bytes / `38` บรรทัด)
- **แก้ไข:** `README.md` (`+25 / -24` บรรทัด) — เชื่อมโยง `.agents/skills/loopcore-guardrails/SKILL.md` เป็นเอกสารสำคัญอันดับ **#1** ใน Tier 1

### กฎหลัก 6 ด้านที่บังคับใช้ตลอด Phase 1–4

1. **Design Tokens (Obsidian Monochrome + QC Green):** อ้างอิง CSS Custom Properties จาก `src/app/globals.css` เท่านั้น ห้ามฮาร์ดโค้ดสี hex ในไฟล์ TSX และห้ามใช้ `var(--accent)` รั่วไหล
2. **Pure CSS Motion Only:** ห้ามใช้ `transition-all`, `backdrop-blur`, `blur()`, `animate-pulse` และ `scale(0)` ในอนิเมชั่น/แถบสถานะ
3. **WCAG 2.2 AA Accessibility & Hydration Safety:** ใช้ semantic HTML (`<button>`, `<nav>`, `<ol>`, `<details>`), `aria-*` ครบถ้วน, `focus-visible` ring ชัดเจน, ใช้ไอคอน **Lucide SVG** เท่านั้น (ไม่ใช้ emoji), และป้องกัน SSR/CSR hydration mismatch
4. **Dual-Mode Parity:** รักษาความสอดคล้องของข้อมูลและพฤติกรรมระหว่าง **Dynamic Full-Stack Mode** (`src/app/api/**` + PostgreSQL) และ **Static Export Demo Mode** (`STATIC_EXPORT=true` ผ่าน `scripts/prepare-static-export.mjs` และ `src/lib/static-demo-shim.ts`)
5. **Business & Security Guardrails:** คงนโยบายประกันตาม `src/lib/standards.ts`, จำกัดสิทธิ์ RBAC เฉพาะ role ที่กำหนด, บังคับยินยอมรายการตำหนิสำหรับสินค้า Clearance, และคงข้อความ `"ลูกค้ามี License เอง"` สำหรับบริการติดตั้ง OS
6. **Quality Gates:** ตรวจผ่าน `npx tsc --noEmit`, `npx eslint src`, `npm run build`, `node --check`, static UI audits (`scripts/verify-ui-phase1..5b.mjs`), และ behavioral tests ในทุกระยะ

---

## 3. รายละเอียดการดำเนินงานรายระยะ (Phase-by-Phase Breakdown)

### Phase 1 — Foundation, Data Integrity & Trust

#### Task 1: Sync Clearance Warranty Policy Documentation
- **ไฟล์:** `docs/LOOPCORE_AGENT_HANDOVER.md` (`+7 / -8` บรรทัด)
- ปรับแก้ Section 1.1 และข้อความที่คลาดเคลื่อนให้ตรงกับ `src/lib/standards.ts` และหน้าเว็บจริงแบบตัวอักษรต่อตัวอักษร:
  - **Grade A:** ประกันร้าน **90 วัน**
  - **Grade B:** ประกันร้าน **60 วัน**
  - **Grade C:** ประกันร้าน **30 วัน**
  - **Clearance:** ประกันร้าน **0 วัน** (ไม่มีประกันร้าน; รับคืนสินค้าได้ภายใน **7 วัน**)
- ไม่มีการแก้ไขค่าคงที่ประกันใน `src/lib/standards.ts` หรือคอมโพเนนต์หน้าร้าน

#### Task 2: Sync Design System Color Tokens Documentation
- **ไฟล์:** `design-system/MASTER.md` (`+36 / -31` บรรทัด)
- ลบตารางและรหัสสี Navy/Orange รุ่นเก่าทั้งหมด (`0` ค่าคงเหลือ)
- แทนที่ด้วยเอกสาร Token ชุด **Obsidian Monochrome + QC Green** ที่ตรงกับ `src/app/globals.css`: `#07080A`, `#111318`, `#181B22`, `#232732`, `#6B7280`, `#F4F6F8`, `#9CA3AF`, `#22C55E`

#### Task 3: Footer Cleanup & Role-Gated Navbar Shortcut
- **`src/components/layout/StoreFooter.tsx` (`+0 / -7` บรรทัด):** ลบลิงก์ `"ระบบจัดการหลังบ้าน (Admin)"` ออกจาก Footer สาธารณะถาวร พร้อมลบ `import Cpu` ที่ไม่ใช้งาน
- **`src/components/layout/StoreNavbar.tsx` (`+151 / -31` บรรทัด):**
  - ใช้ `useSyncExternalStore` ร่วมกับ `!authLoading` เพื่อป้องกัน SSR/CSR hydration mismatch
  - เพิ่ม **Profile Dropdown Menu** (`id="store-profile-menu"`, `role="menu"`, รองรับคลิกนอกเมนูและปุ่ม `Escape`)
  - ใช้ conditional rendering แสดงทางลัด `/admin/dashboard` **เฉพาะ 5 Staff RBAC roles** (`super_admin`, `admin`, `sales`, `technician`, `warehouse`) และไม่ render ใน DOM เลยสำหรับ guest และบัญชี `customer`

#### Task 4: แก้บั๊ก `/services` Tracking Lookup & เพิ่ม Click-to-Inspect Claim Cards
- **สาเหตุปัญหา (Root Cause):**
  1. `scripts/prepare-static-export.mjs` สร้างดัชนี `trackingRecords` เฉพาะจาก `repairs` และ `orders` โดย **ขาด `warranty_claims`** (เช่น `LC-20261209-4001`), `trade_ins`, และ `warranties` และไม่ได้ส่ง `history` ใน `memberClaims`
  2. `src/lib/static-demo-shim.ts` ไม่รวมข้อมูลครบทั้ง 5 แหล่งในการค้นหา และไม่ persist รายการเคลมใหม่จาก `POST /api/claims` ลง `localStorage`
- **การแก้ไข:**
  - **`src/app/api/tracking/route.ts` (`+12 / -12` บรรทัด):** ปรับ query Normalization ด้วย `UPPER(BTRIM(...)) = UPPER($1)` ครอบคลุมครบ 5 ตาราง
  - **`scripts/prepare-static-export.mjs` (`+471 / -21` บรรทัด):** index ครบทั้ง 5 ประเภทพร้อม `history` ของรายการเคลม (และขยายรองรับฟิลด์ Phase 3 ในรอบถัดมา)
  - **`src/lib/static-demo-shim.ts` (`+259 / -22` บรรทัด):** เพิ่ม `DEMO_CLAIMS_STORAGE_KEY`, รวมและตัดซ้ำรายการทั้ง 5 ประเภท, ให้ความสำคัญกับการตรงเป๊ะ (exact-match priority) และ normalize ด้วย `.trim().toUpperCase()`
  - **`src/components/services/ServicesClient.tsx` (`+82 / -31` บรรทัด):** อัปเกรดการ์ดเคลมใต้ `"รายการเคลมของคุณ"` ให้เป็น `<button type="button">` เต็มใบ พร้อม `aria-label`, `aria-pressed`, ป้าย `"ดูไทม์ไลน์ 7 ขั้น"` + `<ChevronRight />`; เมื่อคลิกจะเติมรหัสลงช่องค้นหา เรียกค้นหาทันที และเลื่อนหน้าจอไปยัง `#track` แบบเคารพ `prefers-reduced-motion`

---

### Phase 2 — PC Builder (`/pc-builder`) Layout & UX Overhaul

> ดำเนินการด้วย `/swarm`: `engine-dev`, `chrome-dev`, `ui-builder` (Gemini Helium High) และ `@verifier` (Orchestrator Carbon)

- **3-Column Desktop Layout (`src/components/pc-builder/PcBuilderClient.tsx`, `+1,015 / -576` บรรทัด):**
  - จัดกริด `max-w-[1440px]` แบบ `lg:grid-cols-12`:
    - **คอลัมน์ซ้าย:** แถบช่องอุปกรณ์ 9 หมวด (กระชับพอดีสายตา) พร้อมปุ่มลบและ stepper เฉพาะหมวดที่รองรับหลายชิ้น
    - **คอลัมน์กลาง:** แถบ **Filter Pills** แบบไดนามิกตามหมวด (`ทั้งหมด` / `มือหนึ่ง` / `LOOP Certified`, `Brand`, `Socket`, ฯลฯ) และการ์ดสเปคแบบ **2-column `Label + Value`** (`tabular-nums`) ไม่โดนตัดข้อความ
    - **คอลัมน์ขวา:** แผงสรุปแบบ `lg:sticky lg:top-24` แสดงราคารวม จำนวนชิ้น (`X/9`), ปุ่ม **"ใส่ตะกร้าทั้งชุด"**, การ์ดแนะนำ **LOOP Certified swap-to-save**, **7-point compatibility checklist**, ตัวเลือกบริการประกอบ/ติดตั้ง OS และแถบงบประมาณแบบ `scaleX` / `origin-left`
  - **Mobile/Tablet (`< lg`):** แถบ jump tabs + `StickyCtaBar` ด้านล่าง
- **Zero-State Initial Price & Transparent Assembly Fee (`src/lib/pc-builder-advisor.ts`, `+73 / -19` บรรทัด):**
  - เริ่มต้นที่ `0/9` ชิ้นแสดงราคารวม **`฿0`** (`assemblyFee = 0`, `windowsFee = 0`, `totalAddonFee = 0`, `hasSelectedParts`)
  - เมื่อเลือก `>= 1` ชิ้น คิดค่าประกอบ **`฿1,200`** พร้อม `assemblyMicroLabelTh` อธิบายชัดเจน; และฟรีค่าประกอบ **`฿0`** เมื่อเลือกครบ 6 ชิ้นหลัก
  - คงข้อความ compliance **`"ค่าบริการติดตั้ง (ลูกค้ามี License เอง)"`**, Stress Test 24 ชม. และเวลาตัดรอบ **15:00 ICT**
- **Category-Restricted Quantity Stepper (`src/lib/pc-compatibility.ts`, `+167 / -12` บรรทัด):**
  - เปิดใช้ stepper (`- 1 +`) **เฉพาะหมวด `ram` และ `storage`** (`MULTI_QTY_SLOTS`, `isMultiQtySlot`, `getSlotMaxQuantity`)
  - เพิ่มการตรวจสอบ `RAM_SLOTS_EXCEEDED`, `INSUFFICIENT_STOCK_QTY`, ปรับสูตรคำนวณวัตต์/ราคารวม, `totalUnitCount`, และ share codec รูปแบบ `SKU*QTY`
- **Shared Sticky CTA Bar (`src/components/shared/StickyCtaBar.tsx`, `+128 / -21` บรรทัด):** เพิ่ม props แบบ backward-compatible (`badgeText`, `badgeVariant`, `secondaryLabel`, `onSecondaryClick`, `tabular-nums`)
- **โมดูลใหม่:**
  - `src/components/pc-builder/PcBuilderPartSpecs.ts` (`24,789` bytes / `612` บรรทัด): `getPartSpecPairs` (4–6 คู่ `Label + Value` ต่อหมวด), `extractCategoryFilterGroups`, `matchesCategoryFilters`
  - `src/components/pc-builder/PcBuilderGuideAccordion.tsx` (`7,673` bytes / `123` บรรทัด): ส่วน `"คู่มือจัดสเปคคอมเบื้องต้น"` 5 หัวข้อ แบบ Pure CSS Accordion (พับเก็บเป็นค่าเริ่มต้น)

---

### Phase 3 — Product Detail Page (`/product/[slug]`) Conversion & Spec Upgrade

> ดำเนินการด้วย `/swarm`: `pdp-data`, `pdp-modules`, `pdp-page` (Gemini Helium High) และ `@verifier` (Gemini Carbon High)

- **Rich Overview Section (`src/components/product/ProductRichOverview.tsx`, `12,365` bytes / `297` บรรทัด):**
  - การ์ด **Dark Lab Feature Highlight Grid** + **Spec Visual Blocks** พร้อมปุ่มลิงก์ **`"สเปกทางการจากผู้ผลิต"`** (`target="_blank" rel="noopener noreferrer"` + Lucide `ExternalLink`) เมื่อสินค้ามี `official_url`
- **8-Component Specification Table (`src/components/product/ProductPrebuiltSpecs.tsx`, `8,951` bytes / `209` บรรทัด):**
  - สำหรับคอมประกอบสำเร็จรูป แสดงตารางครบทั้ง 8 ชิ้นหลัก (CPU, Mainboard, GPU, RAM, Storage, PSU, Case, Cooling) พร้อมไอคอน Lucide, `StatusBadge` และประกันรายชิ้นตรงตาม `src/lib/standards.ts`
- **Game Benchmark & Thermal Telemetry (`src/components/product/ProductBenchmarkPanel.tsx`, `12,783` bytes / `246` บรรทัด):**
  - แถบ Telemetry สรุป **3DMark Time Spy Score**, **Peak Load Temp (°C)**, และ **24h Burn-in Status**
  - ปุ่มสลับความละเอียด **`1080p High` / `1440p Ultra`** พร้อมแถบ FPS แบบ Pure CSS `transform: scaleX(...)` + `origin-left` (ค่าต่ำสุด `>= 0.08`, ไม่ใช้ `scale(0)`) และหมายเหตุห้องแล็บ
- **Buy Now CTA & Sticky Bottom Bar (`src/components/product/ProductDetailClient.tsx`, `+269 / -193` บรรทัด & `src/components/shared/StickyCtaBar.tsx`):**
  - เพิ่มปุ่ม **"ซื้อเลย"** (`-> /cart`) คู่กับ **"เพิ่มลงตะกร้า"**
  - คงการบังคับติ๊กยินยอมตำหนิสินค้า Clearance (`#clearance-ack-checkbox`) ก่อนสั่งซื้อ
  - เพิ่ม SSR-safe `IntersectionObserver` ให้ `StickyCtaBar` แสดงได้ทั้ง Desktop และ Mobile (`showOnDesktop`, `visible`, `title`, `secondaryDisabled`, `secondaryVariant`, พร้อม `lg:pr-24` หลบปุ่ม FAB ด้านขวาล่าง)
  - กรอง non-primitive objects ออกจากรายงาน **32-Point QC Lab Report** ป้องกันการแสดง `[object Object]`
- **Schema, Seed, Migration & Static Demo Parity:**
  - `src/lib/product-schema.ts` (`+224 / -4` บรรทัด): เพิ่ม type และ parser สำหรับ `RichOverviewItem`, `PrebuiltComponentSpec`, `GameFpsEntry`, `ProductBenchmarkData`, `parsePrebuiltComponents`, `parseProductBenchmarks` และส่งออกใน `serializeV3Product`
  - `database/migrations/014_v3_pdp_rich_content_benchmarks.sql` (`27,583` bytes / `274` บรรทัด) และ `database/seed.mjs` (`+349 / -17` บรรทัด): แบบ idempotent เติม `rich_overview` + `official_url` **7 รุ่น**, `test_results.benchmarks` **6 รุ่น** (GPU & Pre-built), และสเปคครบ 8 ชิ้นสำหรับ `LC-PC-APEX-LOOP` กับ `LC-PC-CERT-3070`
  - `scripts/prepare-static-export.mjs` และ `src/lib/static-demo-shim.ts`: ส่งออก `official_url`, `rich_overview`, `prebuilt_components`, `benchmarks` ครบใน Static Demo Mode
- **การแก้ไขจากการตรวจสอบของ `@verifier`:** พบ `var(--accent)` leak ที่ `ProductRichOverview.tsx:148` และแก้ไขเป็น `hover:bg-[var(--surface-elevated)]` จนผ่าน audit ครบ `48/48` checks

---

### Phase 4 (Final Phase) — Cart, Home, Shop/Certified & Trade-in UX & Visual Polish

> ดำเนินการด้วย `/swarm`: `cart-dev`, `home-dev`, `catalog-dev`, `tradein-dev` (Gemini Helium High) และ `@verifier` (Gemini Carbon High)

- **Cart (`/cart`):**
  - `src/lib/coupon-rules.ts` (`+131 / -0` บรรทัด): เพิ่ม `evaluateCartCouponPreview` พร้อม `shortReasonTh` ตรวจสอบเงื่อนไขคูปองแบบเรียลไทม์ตามสินค้าในตะกร้าและโหมดการชำระเงิน
  - `src/app/cart/page.tsx` (`+372 / -63` บรรทัด): เพิ่ม **3-Step Visual Checkout Stepper** (`aria-current="step"` ที่ขั้น 1 `ตะกร้าสินค้า`), ปุ่มสลับพรีวิว **`"ชำระปกติ"` / `"วางแผนผ่อน 0%"`**, แสดงคูปองที่ใช้ไม่ได้ในสถานะ `disabled` + `aria-disabled="true"` พร้อมข้อความเหตุผลสั้นใต้คูปอง, ใช้ `useMemo`-derived guard แทน effect-based state reset, และคงแถบ `scaleX`/`origin-left` กับเงื่อนไข Clearance
- **Home (`/`):**
  - `src/components/home/HomeClient.tsx` (`+232 / -10` บรรทัด):
    - เพิ่ม **Monochrome Brand Partner Strip** (`data-section="brand-partners"`: AMD, Intel, NVIDIA, ASUS, MSI, Corsair, Samsung) ใต้ Trust Strip 4 ช่อง
    - เพิ่ม interactive cue **`"ดูสเปคเต็ม"`** + `<ArrowRight />` บน Hero Card (`LOOPCORE APEX X1`)
    - ปรับส่วน **`"คอมเซ็ตพร้อมส่ง"`** จากกริด 4 คอลัมน์ที่ไม่สมดุลเป็น **2-Column Horizontal Featured Cards** (`grid-cols-1 lg:grid-cols-2`)
- **Shop (`/shop`), LOOP Certified (`/certified`) & ProductCard:**
  - `src/components/product/ProductCard.tsx` (`+105 / -31` บรรทัด): แก้ปัญหา QC Telemetry ตัดคำว่า `"ผ่าน"` ด้วย wrapping `tabular-nums` micro-pills (`TS 17.9K`, `67°C`, `24h ผ่าน` + `CheckCircle2`) และยกพื้นหลังภาพสินค้ามือหนึ่ง (`object-contain`) ด้วย `color-mix` radial gradient จาก CSS variables เท่านั้น (คง `object-cover` สำหรับภาพ ESD Lab ของสินค้ามือสอง)
  - `src/components/shared/FilterPanel.tsx` (`+3 / -1` บรรทัด), `src/components/shop/ShopClient.tsx` (`+1 / -1` บรรทัด), `src/components/certified/CertifiedClient.tsx` (`+10 / -7` บรรทัด):
    - ทำให้ Filter Sidebar บน `/shop` เป็น `lg:sticky lg:top-24` (คง `prevSearchRef`)
    - เพิ่ม prop `hideGradeFilter` ลบตัวกรองเกรดซ้ำซ้อนด้านซ้ายบน `/certified` ให้ Banner ด้านบน (`"ทั้งหมด"` + ขอบ/วงแหวน QC Green `var(--ring)` + `aria-pressed`) เป็นตัวกรองเกรดหลักเพียงจุดเดียว
- **Trade-in (`/trade-in`):**
  - `src/components/trade-in/TradeInClient.tsx` (`+211 / -8` บรรทัด): เพิ่ม **Preview ไทม์ไลน์ 6 ขั้นตอน** (`<ol>` + vertical connectors) และ **ข้อแนะนำก่อนส่งของ 4 ข้อ** (สำรองข้อมูลส่วนตัว, แพ็กกันไฟฟ้าสถิต, แนบกล่อง/อุปกรณ์เสริมถ้ามี, เตรียมบัตรประชาชนยืนยัน KYC ตาม พ.ร.บ. ค้าของเก่า) ใต้ Empty State ในคอลัมน์ขวา (และพับเก็บเป็น `<details>` เมื่อมีคำขอแล้ว)

---

## 4. ตารางสรุปไฟล์ทั้งหมด (Complete File Inventory)

### 4.1 ไฟล์ที่แก้ไขทั้งหมด (24 ไฟล์ — รวม `+4,333 / -1,150` บรรทัด)

| # | Path | Diff (`+ / -`) | Phase | สรุปการแก้ไข |
| --- | --- | --- | --- | --- |
| 1 | `README.md` | `+25 / -24` | Skill | เชื่อม `loopcore-guardrails` เป็นเอกสารอันดับ #1 ใน Tier 1 |
| 2 | `docs/LOOPCORE_AGENT_HANDOVER.md` | `+7 / -8` | Phase 1 | ซิงก์นโยบายประกัน Clearance ให้ตรง `standards.ts` (0 วัน / คืนใน 7 วัน) |
| 3 | `design-system/MASTER.md` | `+36 / -31` | Phase 1 | แทนที่สี Navy/Orange ด้วย Obsidian Monochrome + QC Green |
| 4 | `src/components/layout/StoreFooter.tsx` | `+0 / -7` | Phase 1 | ลบลิงก์ Admin ออกจาก Footer สาธารณะถาวร |
| 5 | `src/components/layout/StoreNavbar.tsx` | `+151 / -31` | Phase 1 | เพิ่ม Profile Dropdown แสดง `/admin/dashboard` เฉพาะ 5 Staff roles + hydration guard |
| 6 | `src/app/api/tracking/route.ts` | `+12 / -12` | Phase 1 | Normalize query (`UPPER(BTRIM(...))`) ครอบคลุม 5 ตาราง |
| 7 | `src/components/services/ServicesClient.tsx` | `+82 / -31` | Phase 1 | อัปเกรดการ์ดเคลมเป็นปุ่มคลิกค้นหา + เลื่อนลงไทม์ไลน์ 7 ขั้น |
| 8 | `src/lib/pc-compatibility.ts` | `+167 / -12` | Phase 2 | Multi-qty เฉพาะ RAM/Storage, slot/stock checks, wattage scaling |
| 9 | `src/lib/pc-builder-advisor.ts` | `+73 / -19` | Phase 2 | Empty state `฿0`, ค่าประกอบ `฿1,200` / ฟรี 6 ชิ้น, `SKU*QTY` share codec |
| 10 | `src/components/pc-builder/PcBuilderClient.tsx` | `+1,015 / -576` | Phase 2 | 3-column desktop grid, Filter Pills, 2-col specs, Qty Stepper, Guide Accordion |
| 11 | `src/components/shared/StickyCtaBar.tsx` | `+128 / -21` | Phase 2 & 3 | รองรับทั้ง PC Builder (mobile) และ PDP (desktop+mobile หลบ FAB) |
| 12 | `src/lib/product-schema.ts` | `+224 / -4` | Phase 3 | Types & parsers สำหรับ `rich_overview`, `prebuilt_components`, `benchmarks` |
| 13 | `database/seed.mjs` | `+349 / -17` | Phase 3 | Seed ข้อมูล Rich Overview, Benchmarks และ 8-component specs แบบ idempotent |
| 14 | `scripts/prepare-static-export.mjs` | `+471 / -21` | Phase 1 & 3 | Index tracking ครบ 5 ประเภท + export ฟิลด์ PDP ใหม่ลง static demo JSON |
| 15 | `src/lib/static-demo-shim.ts` | `+259 / -22` | Phase 1 & 3 | `DEMO_CLAIMS_STORAGE_KEY`, 5-entity lookup + serialize ฟิลด์ PDP ใหม่ |
| 16 | `src/components/product/ProductDetailClient.tsx` | `+269 / -193` | Phase 3 | ปุ่ม "ซื้อเลย", Sticky Bar Observer, Clearance guard, กรอง QC object |
| 17 | `src/lib/coupon-rules.ts` | `+131 / -0` | Phase 4 | `evaluateCartCouponPreview` + เหตุผลภาษาไทยแบบกระชับ |
| 18 | `src/app/cart/page.tsx` | `+372 / -63` | Phase 4 | 3-Step Checkout Stepper, Disabled coupon state + reason, payment mode toggle |
| 19 | `src/components/home/HomeClient.tsx` | `+232 / -10` | Phase 4 | Monochrome Partner Strip, Hero cue "ดูสเปคเต็ม", คอมเซ็ต 2-col horizontal |
| 20 | `src/components/product/ProductCard.tsx` | `+105 / -31` | Phase 4 | Telemetry micro-pills ไม่ตัดคำ "ผ่าน" + ยกพื้นหลังสินค้ามือหนึ่ง |
| 21 | `src/components/shared/FilterPanel.tsx` | `+3 / -1` | Phase 4 | เพิ่ม `hideGradeFilter` ป้องกันตัวกรองเกรดซ้ำซ้อน |
| 22 | `src/components/shop/ShopClient.tsx` | `+1 / -1` | Phase 4 | เปิด Desktop Sticky Filter Sidebar (`lg:sticky lg:top-24`) |
| 23 | `src/components/certified/CertifiedClient.tsx` | `+10 / -7` | Phase 4 | ใช้ Banner ด้านบนเป็นตัวกรองเกรดหลักเดียว + `aria-pressed` / `var(--ring)` |
| 24 | `src/components/trade-in/TradeInClient.tsx` | `+211 / -8` | Phase 4 | เพิ่ม Preview ไทม์ไลน์ 6 ขั้นตอน + ข้อแนะนำก่อนส่งของ 4 ข้อ |

### 4.2 ไฟล์ที่สร้างใหม่ทั้งหมด (7 ไฟล์)

| # | Path | ขนาด | บรรทัด | Phase | หน้าที่ |
| --- | --- | --- | --- | --- | --- |
| 1 | `.agents/skills/loopcore-guardrails/SKILL.md` | `4,130` bytes | `38` | Skill | สกิลกฎเหล็กของโปรเจกต์ LOOPCORE |
| 2 | `src/components/pc-builder/PcBuilderPartSpecs.ts` | `24,789` bytes | `612` | Phase 2 | แปลงสเปค 2 คอลัมน์ และสร้างกลุ่ม Filter Pills ต่อหมวด |
| 3 | `src/components/pc-builder/PcBuilderGuideAccordion.tsx` | `7,673` bytes | `123` | Phase 2 | Pure CSS Accordion คู่มือจัดสเปคคอมเบื้องต้น 5 หัวข้อ |
| 4 | `database/migrations/014_v3_pdp_rich_content_benchmarks.sql` | `27,583` bytes | `274` | Phase 3 | Migration idempotent เพิ่ม rich overview, benchmarks, 8-part specs |
| 5 | `src/components/product/ProductRichOverview.tsx` | `12,365` bytes | `297` | Phase 3 | การ์ด Dark Lab Feature Highlight + Spec Visual Blocks + ลิงก์ผู้ผลิต |
| 6 | `src/components/product/ProductPrebuiltSpecs.tsx` | `8,951` bytes | `209` | Phase 3 | ตารางสเปคคอมเซ็ตครบ 8 ชิ้นหลัก พร้อมป้ายสภาพและประกันรายชิ้น |
| 7 | `src/components/product/ProductBenchmarkPanel.tsx` | `12,783` bytes | `246` | Phase 3 | Telemetry + สลับ `1080p/1440p` + แถบ FPS แบบ Pure CSS `scaleX` |

---

## 5. สรุปการปฏิบัติตามมาตรฐาน `loopcore-guardrails` (Compliance Matrix)

| หมวดกฎ | เกณฑ์ตรวจสอบ | ผลการตรวจ |
| --- | --- | --- |
| **Design Tokens** | ไม่มีสี hex ฮาร์ดโค้ดใน TSX และไม่มี `var(--accent)` รั่วไหล | PASS (`0` violations หลังแก้ `ProductRichOverview.tsx:148` ใน Phase 3) |
| **Pure CSS Motion** | ไม่มี `transition-all`, `backdrop-blur`, `blur()`, `animate-pulse`, `scale(0)` | PASS (ใช้เฉพาะ property-specific transitions และ `scaleX >= 0.08`) |
| **WCAG 2.2 AA & A11y** | Semantic elements, `aria-label`/`aria-pressed`/`aria-current`, `focus-visible` ring, Lucide SVG เท่านั้น | PASS |
| **Hydration Safety** | ใช้ `useSyncExternalStore` / `useMemo` และ SSR-safe `IntersectionObserver` | PASS (0 hydration risks) |
| **Dual-Mode Parity** | รองรับทั้ง Dynamic Full-Stack (`api/**` + PG) และ Static Demo (`prepare-static-export.mjs` + `static-demo-shim.ts`) | PASS |
| **Warranty & Business Rules** | `src/lib/standards.ts` ไม่ถูกแก้ไข, RBAC 5 staff roles, Clearance defect consent, OS `"ลูกค้ามี License เอง"` | PASS |

---

## 6. สรุปผลการตรวจสอบคุณภาพ (Verification & QA Results)

| การตรวจสอบ | ผลลัพธ์ | หมายเหตุ |
| --- | --- | --- |
| `npx tsc --noEmit` | **PASS** | `0` TypeScript errors |
| `npx eslint src` | **PASS** | `0` errors, `0` new warnings (เหลือ 4 pre-existing warnings ใน `account/page.tsx`, `admin/dashboard/page.tsx`, `admin/settings/page.tsx`) |
| `npm run build` | **PASS** | สร้างครบ **62/62 routes** |
| `node --check` (`.mjs` scripts) | **PASS** | ไวยากรณ์สคริปต์ถูกต้อง |
| `scripts/verify-ui-phase1..5b.mjs` (Static Audits) | **PASS** | ตรวจผ่านครบ **156 ไฟล์** ใน `src/` |
| Phase 1 Behavioral Smoke Check | **PASS** | ค้นหา `LC-20261209-4001`, Footer ไร้ลิงก์ Admin, Navbar role-gate, sync เอกสาร |
| Phase 2 Guardrail + Behavioral Tests | **PASS** | `55/55` guardrail checks + `8/8` Node behavioral tests |
| Phase 3 Guardrail + Behavioral Tests | **PASS** | `48/48` guardrail checks + `5/5` Node behavioral tests |
| Phase 4 Guardrail + Behavioral Tests | **PASS** | `89/89` guardrail checks + `6/6` Node coupon behavioral tests |

> **หมายเหตุความโปร่งใส (Live HTTP/DB Verification Scope):** ระหว่างการรันตรวจสอบรอบ Phase 1–4 ฐานข้อมูล **Local PostgreSQL 19 (port `5433`)** และเซิร์ฟเวอร์ **Next.js (port `3000`)** ไม่ได้เปิดทำงานอยู่ (`ECONNREFUSED`) ดังนั้นผลตรวจข้างต้นครอบคลุม Static Analysis, Type/Lint/Build, Guardrail Audits และ Node Behavioral Tests ครบ 100% ส่วนการทดสอบแบบ Live HTTP/DB E2E และการ apply Migration `014` ลงฐานข้อมูลจริงยังต้องดำเนินการเมื่อเปิดเซิร์ฟเวอร์

---

## 7. ขั้นตอนถัดไปที่แนะนำ (Recommended Next Steps)

1. **Apply Migration `014` & ทดสอบ Live HTTP/DB E2E:**
   - เปิด Local PostgreSQL 19 (`port 5433`)
   - รัน `database/migrations/014_v3_pdp_rich_content_benchmarks.sql` (หรือรัน `node database/seed.mjs`)
   - เปิดเซิร์ฟเวอร์ Next.js (`port 3000`) แล้วรัน `scripts/verify-phase*.mjs` และ `scripts/verify-ui-phase1..5b.mjs` แบบ Live ครบชุด พร้อมตรวจภาพหน้าจอจริงทั้ง Desktop และ Mobile
2. **Commit & Push ชุดงาน Phase 1–4 ขึ้น GitHub (`origin/main`):**
   - ตรวจ `git status` และ stage เฉพาะไฟล์งาน Phase 1–4 (24 ไฟล์แก้ไข + 7 ไฟล์ใหม่ + รายงานฉบับนี้ถ้าต้องการเก็บใน repo)
   - **กันไว้ไม่ commit:** `used-photos/`, `แนวทางโลเก้/`, `docs/LOOPCORE_PRICING_WARRANTY_INSTALLMENT_LEGAL.*`, `docs/LOOPCORE_UPGRADE_FINAL_REPORT.*`, `.env*`, `storage/`
3. **Regenerate Static Demo Snapshot:**
   - รันโหมด `STATIC_EXPORT=true` ผ่าน `scripts/prepare-static-export.mjs` เพื่อสร้าง `public/demo-api.json` ล่าสุดสำหรับทดสอบหรือเผยแพร่ Static Demo

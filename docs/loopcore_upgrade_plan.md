# แผนพัฒนาและยกระดับเว็บไซต์ LOOPCORE (`C:\loopcore-dev`)

> **แหล่งข้อมูลหลักมีที่เดียว:** กฎ สี ฟอนต์ และระยะห่างทั้งหมดยึดตาม [`design-system/MASTER.md`](../design-system/MASTER.md) และลำดับหน้าแรกยึดตาม [`design-system/pages/home.md`](../design-system/pages/home.md) เสมอ
> **เกณฑ์ประสิทธิภาพบังคับ:** `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms` บนทุกขนาดจอทดสอบ (`375 / 390 / 768 / 1024 / 1280 / 1440`)

---

## 1. โครงสร้าง 2 สายงาน (Track A & Track B)

| สายงาน | ขอบเขต | สกิลหลัก & เอกสารอ้างอิง | สถานะ |
| :--- | :--- | :--- | :--- |
| **สาย A: UI/UX, Motion, A11y, SSR & SEO Upgrade** | ยกระดับภาพลักษณ์, Token System, Gridlines, Motion, Accessibility, ภาพฮาร์ดแวร์จริง, SSR + SEO | `ui-ux-pro-max`, `design-taste-frontend`, `design-motion-principles` + `impeccable`, `unslop`, `gridlines`, `make-interfaces-feel-better`, `a11y-debugging`, `seo` | **เสร็จสมบูรณ์ครบ Phase 1–6 (ผ่าน Full QA & Core Web Vitals Gate)** |
| **สาย B: ระบบใช้งานจริงจากแผน v3** | ฐานข้อมูล, APIs, Auth & RBAC 6 ระดับ, PC Builder 7 กฎ, Hybrid Trade-in, Checkout 3 ขั้น, Repairs/QC Lab, Legal Compliance | แผน v3 Phases 0–10 (`scripts/verify-phase0-2.mjs` ถึง `verify-phase10.mjs`) | **พัฒนาและผ่าน Verify แล้ว (ต้องคง 100% ห้ามถอยหลัง)** |

---

## 2. ลำดับการพัฒนาสาย A (UI & Frontend Architecture)

> **ลำดับจริงตามการพึ่งพา:** `Phase 1 → Phase 5A → Phase 2 → Phase 3 → Phase 4 → Phase 5B → Phase 6`

### Phase 1 — Token Unification, Cursor Base & Brand/Copy Hygiene
*เจ้าของงาน: **`ui-ux-pro-max`** | ตัวตรวจอัตโนมัติ: **`gate.mjs`** (`design-taste-frontend`) + **`verify-ui-phase1.mjs`***

- **ไฟล์ที่แก้ไข:**
  - `src/app/globals.css` (ตั้ง Token แบบ shadcn: `--primary: #FF6A1A`, `--ring: #FF6A1A`, `--primary-foreground: #0B1220`, `--accent: #1F2A40`, `--accent-foreground: #E6EAF2`, `--border: #1F2A40`, `--border-strong: #64748B`, และเพิ่ม `cursor-pointer` สำหรับทุกองค์ประกอบที่กดได้ใน `@layer base`)
  - `src/components/ui/*` (อัปเดตการใช้ Token ให้ตรงกับ `MASTER.md` และตัด `transition-all` / `backdrop-blur` / `infinite pulse`)
  - `src/components/brand/LoopcoreLogo.tsx`, `src/lib/format.ts`
  - `src/components/admin/AdminShell.tsx` และทั้ง 13 ไฟล์ใน `src/app/admin/**/page.tsx` (รวม `PIE_COLORS` ใน `admin/dashboard/page.tsx`)
  - คอมโพเนนต์หน้าร้านที่ใช้ `--accent` เดิมสำหรับสีส้ม (`StoreNavbar.tsx`, `ProductCard.tsx`, `CompareBar.tsx`, `AlertBox.tsx`, `FloatingLineChat.tsx`, `src/app/page.tsx`, `src/app/pc-builder/page.tsx`, `src/app/shop/page.tsx`, `src/app/cart/page.tsx`, `src/app/checkout/page.tsx`, `src/app/trade-in/page.tsx`, `src/app/services/page.tsx`, `src/app/account/page.tsx`) → แยกจุดที่ตั้งใจให้เป็นสีส้มไปใช้ `primary` และจุดที่เป็น hover surface ใช้ `accent`
  - `src/components/layout/StoreFooter.tsx` (แก้ dead anchors `#facebook`, `#youtube`, `#instagram`) และ `src/lib/standards.ts` (ทำความสะอาดข้อมูลตัวอย่าง)
  - แทนที่อีโมจิ/สัญลักษณ์ `✓` `✗` ที่ใช้แทนไอคอนด้วย SVG จาก `lucide-react`
- **เกณฑ์ผ่าน:** 0 legacy/hardcoded hex นอก `globals.css`, ป้ายเกรด/สถานะมีตัวหนังสือครบ (สีเขียวใช้เฉพาะป้ายเกรด A), ตรวจผ่าน `gate.mjs` และ `scripts/verify-ui-phase1.mjs`

---

### Phase 5A — SSR Migration & แยกหน้าสินค้า/Client Islands *(ทำต่อจาก Phase 1 ทันที)*
*เจ้าของงาน: `frontend-patterns` + `react-patterns` | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase5a.mjs`***

- **เหตุผลที่แยกมาทำหลัง Phase 1:** วางโครง Server Component + Client Islands ให้เรียบร้อยก่อนลงรายละเอียด Layout (Phase 2), Motion (Phase 3) และ A11y (Phase 4) จะได้ไม่ต้องแก้ซ้ำสองรอบ
- **ไฟล์ที่ปรับโครงสร้าง:**
  - `src/app/page.tsx` (Server Component) → `[NEW]` `src/components/home/HomeClient.tsx` (ล็อกลำดับ 9 Section ตาม `design-system/pages/home.md`)
  - `src/app/shop/page.tsx` (Server Component) → `[NEW]` `src/components/shop/ShopClient.tsx`
  - `src/app/certified/page.tsx` (Server Component) → `[NEW]` `src/components/certified/CertifiedClient.tsx`
  - แยก Wrapper ฝั่ง Server สำหรับ `/pc-builder`, `/trade-in`, `/services` (`[NEW]` `PcBuilderClient.tsx`, `TradeInClient.tsx`, `ServicesClient.tsx`) ให้สอดคล้องกับ `src/app/product/[slug]/page.tsx` + `ProductDetailClient.tsx`
- **เกณฑ์ผ่าน:** `/`, `/shop`, `/certified` เรนเดอร์ข้อมูลเริ่มต้นจาก PostgreSQL (`@/lib/db`) ฝั่ง Server พร้อม `<Suspense>` โดยไม่เห็น pulse skeleton ว่างตอนโหลดครั้งแรก

---

### Phase 2 — Typography, Gridlines, Border-Strong & Touch Target Alignment
*เจ้าของงาน: `gridlines` + `impeccable` + `ui-ux-pro-max` | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase2.mjs`***

- **ไฟล์ที่แก้ไข / เพิ่ม:**
  - `[NEW]` `src/components/shared/SectionHeader.tsx`
  - `src/app/globals.css`, `src/components/home/HomeClient.tsx`, `src/app/admin/dashboard/page.tsx`
  - `src/components/layout/StoreNavbar.tsx`, `src/components/product/ProductDetailClient.tsx`
  - `src/components/admin/AdminShell.tsx`, `src/components/shared/FilterPanel.tsx`, `src/components/ui/{button,input,select,textarea}.tsx`
- **รายการงาน:**
  1. บังคับใช้สเกลตัวอักษร `IBM Plex Sans Thai` (400/600) + `JetBrains Mono` (`tabular-nums`) และ `.type-display`/`.type-h1`/`.type-h2`
  2. ใช้ `--border-strong: #64748B` กับช่องกรอก ช่องติ๊ก และตัวเลือกทุกจุด (WCAG 1.4.11 ≥ 3:1) และใช้ `--border: #1F2A40` กับการ์ดเท่านั้น
  3. รวมแนวขอบ `px-4 sm:px-6` ให้ตรงกันใน `StoreNavbar.tsx` และ `ProductDetailClient.tsx` + จัด 2 leading lines ใน Sidebar ของ `AdminShell.tsx` และ `FilterPanel.tsx`
  4. ขยายปุ่ม/ตัวเลือกหน้าร้านและมือถือให้ ≥ `44×44px`
- **เกณฑ์ผ่าน:** `gridlines` และ `verify-ui-phase2.mjs` ผ่านทั้ง 6 ขนาดจอ (`375 / 390 / 768 / 1024 / 1280 / 1440`)

---

### Phase 3 — Principled Motion & Reduced-Motion Hardening
*เจ้าของงาน: `design-motion-principles` + `make-interfaces-feel-better` | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase3.mjs`***

- **ขั้นตอนแรกบังคับ:** รัน **`design-motion-principles` Audit mode (`--terminal`)** ก่อนแก้โค้ด Motion เพื่อจับจุดที่ละเมิดกฎทั้งหมด
- **รายการงาน (Pure CSS + `tw-animate-css` เท่านั้น — ห้ามติดตั้ง Framer Motion):**
  1. ลบ `loopPulseSoft`, ตัด `filter: blur()` ใน `loop-blur-in` (เปลี่ยนเป็น `opacity` + `scale(0.985)→1`), ตัด `infinite pulse` (`animate-ping` ใน `FloatingLineChat.tsx` และ `loop-beacon` ใน `StatusTimeline.tsx`), และตัด `scale(0)` / `ease` เปล่า
  2. ใช้แนวคิด **Jakub ≤ 280ms** กับหน้าร้าน (`/`, `/shop`, `/certified`, `/product/[slug]`) และ **Emil ≤ 180ms** กับ Checkout, PC Builder, และหลังบ้าน (ไม่ใช้แนวคิด Jhey)
  3. อนุญาต Hero Entrance **1 ครั้งเฉพาะหน้าแรก (`/`)** หน้าอื่นห้ามมีแอนิเมชันตอนโหลด
  4. เปลี่ยน progress bar จาก `width` เป็น `transform: scaleX()` (`origin-left`), กำจัด `transition-all` ทุกไฟล์รวมถึง `src/components/ui/*`, และให้ `@starting-style` / View Transitions fallback แสดงผลทันทีถ้าเบราว์เซอร์ไม่รองรับ
  5. Skeleton shimmer อนุญาตเฉพาะตอนกำลังโหลดและหยุดเมื่อโหลดเสร็จ + ปิดทุกแอนิเมชันเมื่อ `prefers-reduced-motion: reduce`
- **เกณฑ์ผ่าน:** รัน Motion Audit `--terminal` + `scripts/verify-ui-phase3.mjs` ผ่าน `0` violations

---

### Phase 4 — Accessibility (WCAG 2.2 AA) & Responsive Bottom-Bar Collision Fixes
*เจ้าของงาน: `ui-ux-pro-max` + `a11y-debugging` | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase4.mjs`***

- **รายการงาน:**
  1. เพิ่ม `aria-expanded`, `aria-controls`, `role="dialog"`, `aria-modal="true"`, ปิดด้วย `Escape`, คืนโฟกัส และ Focus Trap ให้ลิ้นชักมือถือของ `StoreNavbar.tsx` และ `AdminShell.tsx` พร้อม `aria-label` บนปุ่มไอคอนทุกปุ่ม
  2. ผูก `htmlFor`/`id` ให้ `<label>` ทุกจุดใน `FilterPanel.tsx` และ `HomeClient.tsx` + แปลงกลุ่มปุ่มเลือกเป็น `<fieldset>` / `<legend>` / `aria-pressed`
  3. แก้การซ้อนทับขอบล่างบนหน้าจอ `375 / 390` ระหว่าง `StickyCtaBar.tsx`, `CompareBar.tsx`, `FloatingLineChat.tsx` และเว้น `pb-24 lg:pb-0`
  4. ตรวจ contrast ในธีม Dark (`--bg` และ `--surface`) ให้ผ่าน WCAG 2.2 AA (≥ `4.5:1` สำหรับข้อความปกติ, ≥ `3:1` สำหรับข้อความใหญ่/ขอบ input `--border-strong`)
- **เกณฑ์ผ่าน:** `a11y-debugging` + `scripts/verify-ui-phase4.mjs` รายงาน 0 keyboard trap, 0 orphaned input, 0 contrast failure ใน Dark mode

---

### Phase 5B — Real Hardware Photos, Defect Captions, `next/image` & Full SEO *(ทำช่วงท้าย)*
*เจ้าของงาน: `design-taste-frontend` + `seo` | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase5b.mjs`***

- **รายการงาน:**
  1. เปิด Image Optimization ใน `next.config.ts` (`formats: ["image/avif", "image/webp"]`), เปลี่ยน `<img>` ทั้ง 15 จุดเป็น `next/image` (`priority` บน Hero), ลดขนาด JPEG ให้เบาลง
  2. แทนที่ `public/images/hardware/*.svg` placeholder ด้วยภาพฮาร์ดแวร์จริง — **ห้ามใช้รูปคลังภาพกับสินค้า LOOP Certified** (ใช้ได้เฉพาะ Hero/Banner), และ **บังคับให้รูปตำหนิของสินค้ามือสองมีป้ายบอกตำแหน่ง** (ข้อยกเว้นกฎ no captions)
  3. ตัด `Noto_Sans_Thai` ที่ซ้ำซ้อนใน `src/app/layout.tsx`
  4. เพิ่ม Metadata + OpenGraph + JSON-LD (`Organization`, `WebSite`, `CollectionPage`, `BreadcrumbList`, `WebApplication`, `Service`) และตั้ง `robots: noindex` บน `/cart`, `/checkout`, `/account`, `/admin/*`
- **เกณฑ์ผ่าน:** `scripts/verify-ui-phase5b.mjs` ผ่าน, ไม่เหลือ `.svg` placeholder บนสินค้า LOOP Certified, `LCP < 2.5s`, `CLS < 0.1`

---

### Phase 6 — Full QA, Core Web Vitals (LCP/CLS/INP) & Regression Gate
*เจ้าของงาน: `ui-ux-pro-max` + `design-taste-frontend` (`gate.mjs`) | ตัวตรวจอัตโนมัติ: **`scripts/verify-ui-phase6.mjs`** + Track B Scripts*

- **เกณฑ์ผ่านทั้งหมดก่อนส่งมอบ:**
  - `npx tsc --noEmit`, `npx eslint src`, `npm run build`
  - ครบทั้ง 6 ขนาดจอ: `375 / 390 / 768 / 1024 / 1280 / 1440`
  - **Core Web Vitals:** `LCP < 2.5s`, `CLS < 0.1`, **`INP < 200ms`**
  - ไม่มี regression ในสาย B (`verify-phase0-2` ถึง `verify-phase10`) และผ่าน `gate.mjs`

---

## 3. ตารางจับคู่สคริปต์ Verify ตาม Phase (ทั้งสาย A และสาย B)

> สคริปต์สาย B (`verify-phase0-2` ถึง `verify-phase10`) คงชื่อเดิมไว้ไม่แก้ไขเพื่อรักษา backward compatibility ส่วนสาย A ตั้งชื่อสคริปต์ให้ตรงกับเลข Phase ของแผนนี้ (`verify-ui-phase*`)

| สาย | Phase | ขอบเขตที่ตรวจ | สคริปต์ / คำสั่ง Verify |
| :--- | :--- | :--- | :--- |
| **สาย A (UI)** | **Phase 1** | Token (`--primary`/`--accent`/`--border-strong`), Cursor `@layer base`, Zero legacy hex, ไม่มี emoji/✓✗ | `[NEW] node scripts/verify-ui-phase1.mjs` + `node .../design-taste-frontend/scripts/gate.mjs` |
| **สาย A (UI)** | **Phase 5A** | SSR `/`, `/shop`, `/certified`, Client Islands, ลำดับ 9 Section ใน `pages/home.md` | `[NEW] node scripts/verify-ui-phase5a.mjs` |
| **สาย A (UI)** | **Phase 2** | Typography 6 ระดับ, `tabular-nums`, Gridlines `px-4 sm:px-6`, Touch ≥44px | `[NEW] node scripts/verify-ui-phase2.mjs` + `gridlines` audit |
| **สาย A (UI)** | **Phase 3** | Pure CSS Motion, 0 `transition-all`/`blur()`/`infinite pulse`/`scale(0)`, `prefers-reduced-motion` | `design-motion-principles` Audit `--terminal` + `[NEW] node scripts/verify-ui-phase3.mjs` |
| **สาย A (UI)** | **Phase 4** | WCAG 2.2 AA (Dark contrast ≥4.5:1, `--border-strong` ≥3:1, focus-trap, `htmlFor`), Bottom-bar mobile | `[NEW] node scripts/verify-ui-phase4.mjs` + `a11y-debugging` |
| **สาย A (UI)** | **Phase 5B** | ภาพสินค้าจริง (ไม่มี stock photo ใน Certified + ป้ายบอกตำหนิ), `next/image`, JSON-LD SEO | `[NEW] node scripts/verify-ui-phase5b.mjs` |
| **สาย A (UI)** | **Phase 6** | Full Gate 6 viewports (`375/390/768/1024/1280/1440`), `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms` | `[NEW] node scripts/verify-ui-phase6.mjs` + `npx tsc --noEmit` + `npx eslint src` + `npm run build` |
| **สาย B (ระบบ)** | **Phase 0–2** | มาตรฐานข้อมูล, Schema, Design Tokens พื้นฐาน | `node scripts/verify-phase0-2.mjs` |
| **สาย B (ระบบ)** | **Phase 3–4** | คอมโพเนนต์กลาง, คำต้องห้าม Table 7.5, API filters, Route smoke | `node scripts/verify-phase3-4.mjs` |
| **สาย B (ระบบ)** | **Phase 5** | ล็อกอิน, ตะกร้า, Checkout 3 ขั้น, คูปอง | `npx tsx scripts/verify-phase5.mjs` |
| **สาย B (ระบบ)** | **Phase 6** | PC Builder (7 กฎความเข้ากันได้, วัตต์, Share Codec) | `npx tsx scripts/verify-phase6.mjs` |
| **สาย B (ระบบ)** | **Phase 7–8** | Hybrid Trade-in, ศูนย์ติดตามสถานะ 6–7 ขั้น | `npx tsx scripts/verify-phase7-8.mjs` |
| **สาย B (ระบบ)** | **Phase 9** | RBAC 6 ระดับ & ระบบหลังบ้าน | `npx tsx scripts/verify-phase9.mjs` |
| **สาย B (ระบบ)** | **Phase 10** | 7 Core E2E Flows, Legal pages, SSR Latency, Storefront hex audit | `npx tsx scripts/verify-phase10.mjs` |

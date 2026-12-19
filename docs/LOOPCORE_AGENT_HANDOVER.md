# LOOPCORE — คู่มือส่งต่องานและแนวทางพัฒนาสำหรับ AI Agents (Agent Handover & Continuation Guide)

> **วัตถุประสงค์ของเอกสารนี้:** ใช้เป็นจุดตั้งต้น (Single Entrypoint) สำหรับ AI Agent ทุกตัวที่เข้ามารับช่วงต่อโปรเจค **LOOPCORE** เพื่อให้เข้าใจภาพรวมธุรกิจ สถาปัตยกรรมโค้ด กฎที่ห้ามละเมิด บทบาทหน้าที่ของแต่ละสายงาน และแผนงานพัฒนาต่อได้ทันทีโดยไม่ต้องเดาหรือรื้อของเดิมที่ผ่านการทดสอบแล้ว

---

## บทที่ 1: ภาพรวมโปรเจคและสถานะปัจจุบัน (Project Overview & Current State)

### 1.1 ตัวตนธุรกิจและจุดขายหลักของ LOOPCORE
**LOOPCORE** คือแพลตฟอร์ม E-Commerce และศูนย์บริการฮาร์ดแวร์คอมพิวเตอร์ครบวงจร (สินค้ามือหนึ่ง + มือสองคัดเกรด + จัดสเปค + เทิร์น/รับซื้อ + ซ่อม/เคลม) ภายใต้แนวคิด **"Dark, Restrained, Lab-Precision Data-First"** ที่เน้นความโปร่งใสของผลการทดสอบและสภาพสินค้า:

1. **สินค้ามือหนึ่ง (Brand-New Retail):** อุปกรณ์ DIY (CPU, GPU, Mainboard, RAM, SSD, PSU, Case, Cooling) และ Gaming Gear / Monitor พร้อมสเปคทางการจากแบรนด์และรูปภาพพื้นหลังโปร่งใส
2. **LOOP Certified (สินค้ามือสองคัดเกรด):** สินค้ามือสองที่ผ่านการทดสอบ **QC Lab 32 จุด** และ **Stress Test 24 ชม.** แบ่งเกรดโปร่งใส:
   - **เกรด A:** ประกันร้าน **90 วัน**
   - **เกรด B:** ประกันร้าน **60 วัน**
   - **เกรด C / Clearance:** ประกันร้าน **30 วัน** (Clearance บังคับแสดงตำหนิรายชิ้นพร้อมรูปและให้ลูกค้ากดยอมรับก่อนสั่งซื้อ)
3. **Smart PC Builder (`/pc-builder`):** ระบบจัดสเปคคอมพิวเตอร์ที่ตรวจความเข้ากันได้อัตโนมัติ (Socket, RAM DDR4/DDR5, กำลังวัตต์ PSU, ความยาว GPU, ความสูง Cooler, ขนาดเคส) + คำนวณค่าประกอบฟรีและวันจัดส่งจริง
4. **Trade-in & Repair Center (`/trade-in`, `/services`):** ระบบประเมินราคารับซื้อ/เทิร์นแบบเห็นช่วงราคาก่อนแล้วยืนยันราคาหลังตรวจจริง พร้อมการยืนยันตัวตน KYC ตามกฎหมายค้าของเก่า และศูนย์แจ้งซ่อม/เคลม/ติดตามสถานะครบวงจร
5. **Backoffice & RBAC 6 ระดับ (`/admin/*`):** ระบบหลังบ้านสำหรับจัดการสินค้า, คิว QC 32 จุด, คลัง & Serial Number, คำสั่งซื้อ & ตรวจสลิป, Trade-in & KYC, งานซ่อม/เคลม, ลูกค้า, โปรโมชั่น, CMS, รายงาน และตั้งค่าระบบ

### 1.2 สถานะ Git และสภาพแวดล้อมปัจจุบัน
- **Workspace หลัก:** `d:\Users\tum\Desktop\loopcore\loopcore2`
- **Branch หลัก:** `main` (Commit ล่าสุด: `b3eb3ac` — *feat(catalog): official brand media, transparent cutouts, PDP overview & used lab photos*, Tag ล่าสุด: `v0.10.0-prelaunch`)
- **Remote Repository:** `https://github.com/phumanatschai00/loopcore.git`
- **Static Demo URL:** `https://phumanatschai00.github.io/loopcore` (Deploy อัตโนมัติผ่าน GitHub Actions เมื่อ push ขึ้น `main`)
- **Local PostgreSQL 19:** Port `5433`, Data Directory `D:\Antigravity-Projects\loopcore-pgdata` (ใช้สคริปต์ `start-loopcore.bat` สำหรับเปิด Local PostgreSQL + Next.js Dev Server)

---

## บทที่ 2: สถาปัตยกรรมระบบ, Tech Stack และ Context Pointers

### 2.1 Tech Stack หลัก
- **Framework:** Next.js `16.4.6` (App Router + Turbopack) + React `19.3.0` + TypeScript `5`
  - **คำเตือนสำคัญ (`AGENTS.md`):** Next.js เวอร์ชันนี้มี API/Convention ที่ต่างจากข้อมูลฝึกสอนเดิม ให้ตรวจสอบเอกสารใน `node_modules/next/dist/docs/` ก่อนเขียนโค้ดที่ใช้ Next.js API ใหม่ๆ เสมอ
- **Styling & UI:** Tailwind CSS `v4` (`@tailwindcss/turbopack`), `shadcn/ui`, `radix-ui`, `lucide-react`, `tw-animate-css`, `recharts`
- **Database & Validation:** PostgreSQL (`pg` เชื่อมต่อตรงแบบ parameterized query, ไม่ได้ใช้ ORM) + `zod`
- **Media & Utilities:** `sharp` (บีบอัดรูปอัตโนมัติเป็น WebP), `qrcode` (สร้าง PromptPay QR)

### 2.2 Dual Deployment Architecture (Full-Stack vs Static Export)
โปรเจคถูกออกแบบให้รันได้ 2 โหมดโดยใช้โค้ดชุดเดียวกัน (`next.config.ts`):
1. **Dynamic Full-Stack Mode (Production / Local Dev):** เชื่อมต่อ PostgreSQL จริง, API Routes `/api/*` ทำงานเต็มรูปแบบ, ใช้ `next/image` optimization สำหรับ `/images/**` และ `/api/uploads/**`
2. **Static Export Demo Mode (`STATIC_EXPORT=true`):** ใช้สำหรับ GitHub Pages:
   - `.github/workflows/deploy-pages.yml` สตาร์ท PostgreSQL 16 -> รัน `schema.sql`, `seed.mjs`, และ migrations `001`..`013` -> รัน `scripts/prepare-static-export.mjs` -> build ด้วย `STATIC_EXPORT=true`
   - ฝั่ง Client ใช้ `src/lib/static-demo-shim.ts` (จำลอง API calls จากข้อมูลที่ export ไว้) และ `src/lib/static-image-loader.ts`
   - **ข้อควรระวัง:** เมื่อเพิ่มหน้าใหม่หรือเปลี่ยน API/Schema ต้องคำนึงถึงทั้ง Dynamic Mode และ Static Export Build (`prepare-static-export.mjs`) ด้วย

### 2.3 Context Pointers (ตารางชี้เป้าไฟล์สำคัญสำหรับ Agent)
| ต้องการงานด้าน... | ให้เข้าไปอ่านไฟล์ / โฟลเดอร์นี้เป็นอันดับแรก |
|---|---|
| กฎ Next.js ประจำเวอร์ชัน | `AGENTS.md` และ `node_modules/next/dist/docs/` |
| Design Tokens & CSS Variables (ปัจจุบัน) | `src/app/globals.css` (`:root` และ `@theme inline`) |
| กฎ Motion, WCAG, Layout & Ban List | `design-system/MASTER.md` และ `design-system/pages/home.md` |
| กฎสิ่งแวดล้อม & ตัวแปร Env | `.env.example` และ `next.config.ts` |
| App Pages & API Endpoints | `src/app/**/page.tsx` และ `src/app/api/**/route.ts` |
| Business Logic & Security Helpers | `src/lib/` (`rbac.ts`, `kyc-crypto.ts`, `checkout-rules.ts`, `pc-compatibility.ts`, `pdpa.ts`, `product-schema.ts`) |
| Startup Guard (KYC Fail-Closed) | `src/instrumentation.ts` |
| Database Schema & Migrations | `database/schema.sql`, `database/seed.mjs`, `database/migrations/*.sql`, `database/supabase_rls.sql` |
| Verification & Ops Scripts | `scripts/verify-*.mjs`, `scripts/purge-test-data.mjs`, `scripts/purge-expired-pdpa-files.mjs`, `scripts/measure-cwv-prod.mjs` |
| Compliance & Key Custody Docs | `docs/LAUNCH_COMPLIANCE_CHECKLIST.md`, `docs/SECURITY_KEYS.md` |

---

## บทที่ 3: โครงสร้างฐานข้อมูลและลำดับ Migrations (`database/`)

### 3.1 ไฟล์ฐานข้อมูลหลัก
- `database/schema.sql`: โครงสร้างตารางตั้งต้น
- `database/seed.mjs`: ข้อมูลเริ่มต้นและข้อมูลตัวอย่าง
- `database/supabase_rls.sql`: นโยบาย Row-Level Security (RLS) และสิทธิ์ `REVOKE SELECT ON trade_ins` + `GRANT SELECT` เฉพาะคอลัมน์ที่ไม่ใช่ข้อมูล KYC ลับสำหรับ role `anon` และ `authenticated`

### 3.2 ลำดับ Migrations ที่รันแล้ว (`001`–`013`)
| Migration | สาระสำคัญที่เพิ่ม/แก้ไข |
|---|---|
| `001_v3_phase2_schema.sql` | ปรับโครงสร้างฐานข้อมูลหลักรองรับ LOOPCORE v3 |
| `002_v3_phase2_data_cleanup.sql` | ล้างข้อมูลตัวอย่างเก่าและจัดระเบียบข้อมูลสินค้า |
| `003_v3_phase5_auth_checkout.sql` | ตาราง/คอลัมน์รองรับ Auth, Checkout 3 ขั้น, คูปอง |
| `004_v3_phase6_pc_builder.sql` | ข้อมูลสเปคสำหรับ Smart PC Builder (Socket, Wattage, Dimensions) |
| `005_v3_phase7_8_tradein_tracking.sql` | ระบบ Trade-in และ Tracking Center (ซ่อม/เคลม/คำสั่งซื้อ) |
| `006_v3_phase9_rbac_qc.sql` | ระบบสิทธิ์ RBAC 6 ระดับ และคิว QC 32 จุด |
| `007_v3_phase5b_real_photos.sql` | รองรับรูปภาพสินค้าจริงและคำอธิบายตำแหน่งตำหนิ |
| `008_v3_pricing_compliance_orders_policy.sql` | นโยบายราคา การผ่อนชำระ และบันทึกการยอมรับตำหนิ Clearance |
| `009_v3_kyc_aes_gcm_hmac.sql` (+ `.down.sql`) | ยกเลิก `kyc_national_id_hash`, เพิ่ม `kyc_national_id_encrypted`, `kyc_national_id_hmac`, `kyc_crypto_status` |
| `010_v3_rbac_kyc_payments_permissions.sql` | แยกสิทธิ์ละเอียด `kyc.view`, `kyc.reveal`, `payments.verify` |
| `011_v3_serial_photos_and_pdpa_retention.sql` | ผูกรูปถ่ายราย Serial และตั้งค่า PDPA Retention Hold |
| `012_v3_official_product_content.sql` | เพิ่ม `official_url`, `rich_overview` และอัปเดตสินค้ามือหนึ่ง 19 SKUs |
| `013_v3_used_lab_photos.sql` | อัปเดตรูป Lab สำหรับสินค้ามือสอง & Clearance 11 SKUs (`is_actual_photo = FALSE`) |

### 3.3 กฎการสร้าง Migration ใหม่
1. ตั้งชื่อเรียงต่อจาก `013` เป็น `database/migrations/014_<meaningful_name>.sql` เสมอ
2. เขียนให้ **Idempotent** (`IF NOT EXISTS` / `ON CONFLICT`) เพื่อให้รันซ้ำได้อย่างปลอดภัย
3. CI `.github/workflows/deploy-pages.yml` จะรันไฟล์ `.sql` ทุกไฟล์ใน `database/migrations/` (ยกเว้น `*.down.sql`) ด้วย `psql -v ON_ERROR_STOP=1` เรียงตามตัวอักษร หาก SQL พัง CI จะล้มทันที

---

## บทที่ 4: แบรนด์, Design System และกฎ UI/UX ที่ล็อกไว้ (Design Invariants & Gotchas)

### 4.1 อัตลักษณ์แบรนด์และธีมปัจจุบัน
- **โลโก้:** **Option A3 — Monolith LC** (`src/components/brand/LoopcoreLogo.tsx`, `public/images/brand/*`)
- **Gotcha สำคัญ (Source of Truth Conflict):**
  - ในการพัฒนาล่าสุด มีการเปลี่ยนธีมหลักเป็น **Obsidian Monochrome + QC Green** ใน `src/app/globals.css` แล้ว:
    - `--bg: #07080A`, `--surface: #111318`, `--surface-elevated: #181B22`
    - `--border: #232732`, `--border-strong: #6B7280`
    - `--text: #F4F6F8`, `--text-muted: #9CA3AF`
    - `--primary: #F4F6F8`, `--primary-hover: #DDE2E9`, `--primary-foreground: #07080A`
    - `--ring: #22C55E`
    - 3-Tier Status Tokens: `--grade-a: #22C55E` (เขียว QC), `--grade-b: #3B82F6`, `--grade-c: #D4A12A`, `--clearance: #6B7280`, `--danger: #EF4444`
  - **ข้อควรระวัง:** ไฟล์ `design-system/MASTER.md` ยังมีตารางสี Navy/Orange รุ่นเก่า (`#0B1220` / `#FF6A1A`) ค้างอยู่ **ห้ามย้อนกลับไปใช้สี Navy/Orange** ให้ยึดค่าสีจาก `src/app/globals.css` เป็นหลัก และอัปเดต `MASTER.md` ให้ตรงกันใน Phase ถัดไป

### 4.2 กฎ Typography, WCAG 2.2 AA, Motion และข้อห้ามเด็ดขาด
กฎเชิงโครงสร้างใน `design-system/MASTER.md` ยังมีผลบังคับใช้ทุกประการ:
1. **Typography:** `IBM Plex Sans Thai` (ผ่าน `next/font`) สำหรับเนื้อหา + `JetBrains Mono` สำหรับราคา สเปกตัวเลข และผลเทสต์
2. **WCAG 2.2 AA:**
   - ขอบองค์ประกอบโต้ตอบ (`input`, `textarea`, `select`, `checkbox`, `radio`) ใช้ `--border-strong` (contrast >= 3:1)
   - ป้ายเกรดและสถานะต้องมี **ตัวหนังสือกำกับเสมอ** (เช่น `"เกรด A"`) ห้ามสื่อความหมายด้วยสีอย่างเดียว
   - ไอคอนใช้ **Lucide SVG** เท่านั้น ห้ามใช้อีโมจิหรือ `✓` / `✗` แทนไอคอน
   - องค์ประกอบกดได้ทุกตัวใน `@layer base` ต้องเป็น `cursor-pointer` (และ `:disabled` เป็น `cursor-not-allowed`)
3. **Motion & Performance:**
   - ใช้ **Pure CSS** เท่านั้น — **ห้ามติดตั้ง Framer Motion**
   - **ห้ามใช้ WebGL, Three.js, Canvas 3D, Shader หรือ Scroll Scene**
   - **ห้ามใช้:** `transition-all`, `backdrop-blur` / `blur()`, `infinite pulse`, `scale(0)` (ต่ำสุดที่อนุญาตคือ `scale(0.94)`), และ `ease` เปล่า
   - ระยะเวลาแอนิเมชัน: หน้าร้าน <= `280ms`, Checkout / PC Builder / Admin <= `180ms` และต้องรองรับ `prefers-reduced-motion`

### 4.3 มาตรฐานรูปภาพสินค้า (Media Policy)
- **สินค้ามือหนึ่ง (19 SKUs / 138 ไฟล์):** อยู่ที่ `public/images/products/<slug>/gallery-*.webp` และ `overview-*.webp` (พื้นหลังโปร่งใส) ให้แสดงผลด้วย `object-contain`
- **สินค้ามือสอง & Clearance (11 SKUs / 38 ไฟล์):** อยู่ที่ `public/images/hardware/used/<slug>/angle-*.webp` (4:3 ESD Lab full-bleed) ให้แสดงผลด้วย `object-cover` และตั้ง `is_actual_photo = FALSE` จนกว่าจะอัปโหลดรูปถ่ายจริงราย Serial ผ่าน `/admin/products`
- **ห้ามลบไฟล์ `.jpg` เดิม** ใน `public/images/hardware/` เพราะสคริปต์ `scripts/verify-ui-phase5b.mjs` ตรวจสอบการมีอยู่ของไฟล์เหล่านี้อยู่

---

## บทที่ 5: สรุปฟีเจอร์หลักและ Business Logic (Core Domains)

1. **Catalog & Product Detail Page (`src/lib/product-schema.ts`, `ProductCard.tsx`, `ProductDetailClient.tsx`):**
   - รองรับ `official_url` และ `rich_overview` JSONB สำหรับการ์ดอธิบายจุดเด่นจากแบรนด์
   - PDP มีปุ่มเลื่อนแกลเลอรีซ้าย/ขวา, Anchor Navigation (`ภาพรวม` / `คุณสมบัติสินค้า` / `รายละเอียดสินค้า` / `รีวิว`), `short_description` เหนือกล่องราคา และส่วน `#details` แสดงสเปค + ที่มาทางการ
2. **Smart PC Builder (`src/lib/pc-compatibility.ts`, `src/lib/pc-builder-advisor.ts`):**
   - ตรวจ Socket, ชนิด RAM, กำลังวัตต์ PSU แนะนำ, ขนาดเคส/ความยาว GPU/ความสูง Cooler
   - ค่าประกอบฟรีนับเฉพาะการเลือกครบ 6 ชิ้นหลัก (CPU, MB, RAM, Storage, PSU, Case)
   - คำนวณวันที่คาดว่าจะจัดส่งโดยรวม **เวลา Stress Test 24 ชม.**, ข้ามวันหยุดร้าน, และตัดรอบเวลา **15:00 น. (`Asia/Bangkok`)**
3. **Pricing, Checkout 3 ขั้น & Compliance (`src/lib/checkout-rules.ts`, `src/lib/coupon-rules.ts`, `src/lib/promptpay.ts`):**
   - **การผ่อนชำระ:** คำนวณเป็น **สตางค์** เสมอ งวด `1..n-1` ปัดลง งวดสุดท้ายรวมเศษเพื่อให้ผลรวมทุกงวดเท่ากับ `grandTotal` พอดี พร้อมแสดงข้อความ *"งวดละ ฿X (งวดสุดท้าย ฿Y)"* เมื่อยอดไม่เท่ากัน และหมายเหตุ *"ยอดผ่อนจริงเป็นไปตามที่ธนาคารผู้ออกบัตรคำนวณ"*
   - **คูปอง vs ผ่อน 0%:** ห้ามใช้คูปองร่วมกับการผ่อน 0% (ตั้งค่าเปิด-ปิดได้ผ่าน config)
   - **ค่าจัดส่ง:** Fragile คิดตามน้ำหนักเหมือน Standard (ฐาน ฿180 + ส่วนเกินต่อ กก.) และบังคับเลือก Fragile สำหรับหมวด GPU, Monitor, และคอมประกอบ; BKK Express จำกัดน้ำหนัก <= `15 กก.` (เกิน 15 กก. ให้แสดงตัวเลือกสีจางพร้อมเหตุผล ไม่ซ่อน); เกณฑ์ส่งฟรีคิดจาก **ยอดหลังหักคูปอง**; COD จำกัด <= `฿10,000`
   - **บริการติดตั้ง OS:** ต้องใช้ชื่อ `"ค่าบริการติดตั้ง (ลูกค้ามี License เอง)"` เสมอ (ห้ามใช้ชื่อที่สื่อว่าแถม/ขาย Windows เถื่อน)
   - **Clearance:** หน้ายืนยันต้องแสดงรายการตำหนิรายชิ้นพร้อมรูป และบันทึกการยอมรับ + timestamp ลงในคำสั่งซื้อ
4. **Trade-in, Repairs & Tracking (`src/lib/trade-in-pricing.ts`, `src/lib/warranty-routing.ts`, `src/lib/work-status.ts`):**
   - ลูกค้าเห็นช่วงราคาก่อน ส่งตรวจสภาพเพื่อยืนยันราคาจริง พร้อมติดตามสถานะงานซ่อม/เคลม/Trade-in ในหน้าเดียว
5. **Backoffice & RBAC 6 ระดับ (`src/lib/rbac.ts`):**
   - `super_admin`: สิทธิ์เต็ม + ตั้งค่าระบบ/สิทธิ์/Audit Log/Backup
   - `admin`: จัดการหน้าร้าน/คลัง/คำสั่งซื้อ/Trade-in/QC/รายงาน และ `kyc.reveal`
   - `sales`: คำสั่งซื้อ, `payments.verify`, ลูกค้า, Trade-in (`kyc.view`), โปรโมชั่น
   - `technician`: คิว QC 32 จุด (`qc.manage`) และคิวซ่อม/เคลม (`repairs.manage`)
   - `warehouse`: คลัง/Serial (`inventory.manage`) และจัดส่งคำสั่งซื้อ (`orders.manage`)
   - `customer`: ผู้ใช้งานหน้าร้านทั่วไป

---

## บทที่ 6: ความปลอดภัย, KYC Cryptography, PDPA และ Git Hygiene (Hard Guardrails)

> กฎในบทนี้เป็น **Hard Guardrails** ห้ามปรับลดหรือข้ามการตรวจสอบโดยเด็ดขาด

1. **KYC National ID Encryption (`src/lib/kyc-crypto.ts`, `src/lib/kyc-photo-url.ts`, `docs/SECURITY_KEYS.md`):**
   - ตรวจสอบเลขบัตร 13 หลัก + checksum (mod-11) ก่อนเข้ารหัส
   - เข้ารหัสด้วย **AES-256-GCM** (IV 12 bytes สุ่มใหม่ทุกครั้ง, AAD ผูกกับ `trade_in.id`, รูปแบบ `v1:<iv>:<tag>:<ciphertext>`)
   - Blind Index ใช้ `HMAC-SHA256(KYC_HMAC_PEPPER, SHA256(normalized_13_digits))` — **ห้ามเปลี่ยน `KYC_HMAC_PEPPER` หลังขึ้น Production**
   - `src/instrumentation.ts`: หากไม่มี `KYC_AES_KEY` หรือ `KYC_HMAC_PEPPER` ที่ถูกต้อง ให้ log `[KYC_CRYPTO_STARTUP_ERROR]` และ **Fail-Closed (HTTP `503`) เฉพาะ Endpoint ที่เกี่ยวกับ KYC** โดยหน้าร้านและ `npm run build` ต้องยังทำงานได้
   - **Reveal & Photo URL:** `POST /api/admin/trade-ins/[id]/reveal-kyc` และ `POST /api/admin/trade-ins/[id]/kyc-photo-url` อนุญาตเฉพาะ role ที่มีสิทธิ์ (`super_admin` / `admin`), บังคับระบุ `reason` (`police_request | dispute | onsite_verification`), บันทึก `audit_logs` ทุกครั้ง (ทั้งสำเร็จ, `403`, `429`) **โดยห้ามบันทึกเลขบัตรหรือ ciphertext ลงใน log**, Rate limit นับจาก `audit_logs` ย้อนหลัง 1 ชม. สูงสุด **20 ครั้ง/ชม./ผู้ใช้** (นับเฉพาะครั้งที่สำเร็จ), Signed URL รูปบัตรมีอายุ **60 วินาที**
2. **Upload Bucket Scopes (`/api/uploads/[...path]` & `src/lib/slip-access.ts`):**
   - `products`, `banners`: Public
   - `slips`: เฉพาะเจ้าของคำสั่งซื้อ (signed cookie หรือ token อายุ 15 นาที + `Referrer-Policy: no-referrer`) และ staff ที่มีสิทธิ์ `payments.verify`
   - `kyc`: **ห้ามเปิดไฟล์ตรง** ผ่าน `/api/uploads/kyc/*` ต้องขอผ่าน `kyc-photo-url` เท่านั้น
   - `trade-ins`, `repairs`: เฉพาะเจ้าของคำขอและ staff ที่ดูแล
   - ห้ามเปิด `storage/uploads/` เป็น static folder ใน `public/` หรือ `next.config.ts`
3. **PDPA & Runtime Hardening (`src/lib/pdpa.ts`, `src/lib/feature-flags.ts`):**
   - เปิด **PDPA Temporary Retention Hold** (`auto_delete_enabled: false`, `legal_retention_verified: false`); รูป KYC เก็บ 365 วัน, สลิปโอนเงินเก็บ 5 ปี (1,825 วัน); `scripts/purge-expired-pdpa-files.mjs` ต้องปฏิเสธการลบจนกว่าจะปลดล็อก
   - GA4 โหลดได้เฉพาะเมื่อผู้ใช้กดยินยอม `analytics: true`
   - `GET /api/health` (`Cache-Control: no-store`) คืนค่าเฉพาะ `{ "status": "ok" }` (`200`) หรือ `{ "status": "fail" }` (`503`) ห้ามเปิดเผยข้อมูล DB, version, หรือ env
   - `ENABLE_OAUTH_LOGIN` และ `NEXT_PUBLIC_ENABLE_OAUTH_LOGIN` ต้องเป็น `false` จนกว่าจะทดสอบ OAuth callback จริงสำเร็จ
4. **Git Hygiene:**
   - **ห้าม commit เด็ดขาด:** `.env*` (ยกเว้น `.env.example`), `storage/`, `used-photos/`, `แนวทางโลเก้/`, `pg.log`, `.pgdata.log`, และเอกสารสรุปภายใน `docs/LOOPCORE_*.pdf`

---

## บทที่ 7: คู่มือบทบาทหน้าที่ของ AI Agent และ Quality Gates

### 7.1 การแบ่งหน้าที่ตามสายงาน (Agent Roles)
| บทบาท Agent | ขอบเขตความรับผิดชอบหลัก | ไฟล์ / เครื่องมือที่ต้องยึด |
|---|---|---|
| **Frontend / UI Agent** | พัฒนาหน้าเว็บ Storefront, PC Builder, Checkout, Admin UI, ปรับ Responsive & WCAG 2.2 AA | `src/app/`, `src/components/`, `src/app/globals.css`, `design-system/MASTER.md` |
| **Backend / DB / API Agent** | พัฒนา REST API Routes, SQL Queries (`pg`), Migrations `014+`, Business Logic | `src/app/api/`, `src/lib/`, `database/migrations/` |
| **Security & Compliance Agent** | ตรวจ RBAC, KYC Crypto, Upload Access Scope, Audit Logs, PDPA, Rate Limit, Health Check | `src/lib/rbac.ts`, `kyc-crypto.ts`, `slip-access.ts`, `pdpa.ts`, `database/supabase_rls.sql` |
| **Catalog & Media Agent** | จัดการข้อมูลสินค้า, รูป `.webp` (`sharp`), Static Export Bundle | `public/images/`, `scripts/prepare-static-export.mjs`, `database/migrations/` |
| **QA & Verification Agent** | รัน Automated Tests, Visual QA, Core Web Vitals, ตรวจ Regressions | `scripts/verify-*.mjs`, `scripts/measure-cwv-prod.mjs` |
| **DevOps / Release Agent** | ตรวจ `.env.example`, Git Hygiene, GitHub Actions CI/CD, Tagging & Backup | `.github/workflows/deploy-pages.yml`, `docs/SECURITY_KEYS.md` |

### 7.2 Standard Execution Loop & Quality Gates
ทุก Agent ต้องผ่านด่านตรวจต่อไปนี้หลังแก้ไขโค้ดเสร็จ (และก่อน commit):
1. **Typecheck & Lint & Build:**
   ```powershell
   npx tsc --noEmit
   npx eslint src
   npm run build
   ```
2. **Verification Suites (`scripts/`):** รันชุดทดสอบที่เกี่ยวข้องกับส่วนที่แก้ (หรือทั้งหมดก่อน merge):
   - Functional & Security: `verify-phase0-2.mjs`, `verify-phase3-4.mjs`, `verify-phase5.mjs`, `verify-phase6.mjs`, `verify-phase7-8.mjs`, `verify-phase9.mjs`, `verify-phase10.mjs`, `verify-pricing-compliance.mjs`, `verify-kyc-crypto.mjs`, `verify-prelaunch-readiness.mjs`
   - UI & Visual: `verify-ui-phase1.mjs` .. `verify-ui-phase6.mjs` (รวม `verify-ui-phase5a.mjs`, `verify-ui-phase5b.mjs`)
3. **Pre-Commit Safety Check:** ตรวจ `git diff --cached --name-only` ว่าไม่มี `.env*`, `storage/`, `used-photos/`, หรือ key ลับหลุดเข้าไป

---

## บทที่ 8: แนวทางการพัฒนาต่อและแผนงานคงค้าง (Continuation Roadmap)

### ระยะ A — งานวิศวกรรมและเชื่อมต่อระบบ (AI Agent ดำเนินการต่อได้ทันที)
1. **Sync `design-system/MASTER.md`:** อัปเดตตาราง Design Tokens ใน `design-system/MASTER.md` จากชุดสี Navy/Orange เก่า ให้ตรงกับ **Obsidian Monochrome + QC Green** ใน `src/app/globals.css` เพื่อขจัดความสับสนระหว่างไฟล์
2. **เชื่อมต่อ Payment Gateway จริง:** รองรับการชำระผ่านบัตรเครดิต/เดบิต (3DS/OTP) และผ่อนชำระ 0% ผ่าน Gateway จริง พร้อม Webhook verification (ตรวจ signature + idempotency + บันทึก `audit_logs` โดยไม่เก็บเลขบัตรเต็ม)
3. **เชื่อมต่อ SMS OTP Provider จริง:** เชื่อม `SMS_PROVIDER_URL` และ `SMS_PROVIDER_API_KEY` สำหรับ `/api/auth/otp/request` และ `/api/auth/otp/verify` เพื่อเลิกใช้โหมด localhost sandbox บน Production
4. **ทดสอบ LINE / Google OAuth จริง:** ตั้งค่า Callback URL กับ Provider จริง ทดสอบการล็อกอินบน Staging/Production ให้ผ่านก่อนเปิด `ENABLE_OAUTH_LOGIN=true` และ `NEXT_PUBLIC_ENABLE_OAUTH_LOGIN=true`
5. **ตารางวันหยุดประจำปีและ Scheduled Backup:** เพิ่มข้อมูลวันหยุดปีถัดไปในระบบ (ให้ Admin แจ้งเตือนเมื่อปีถัดไปว่าง) และตั้งสคริปต์/Cron `pg_dump` อัตโนมัติแยกเก็บนอกเซิร์ฟเวอร์แอป

### ระยะ B — เตรียมเปิดขายจริงและรับรองทางกฎหมาย (ทำงานร่วมกับเจ้าของร้าน อ้างอิง `docs/LAUNCH_COMPLIANCE_CHECKLIST.md`)
1. **ล้างข้อมูลทดสอบก่อนเปิดร้าน:** รัน `node scripts/purge-test-data.mjs` (โหมด dry-run ก่อน แล้วค่อยใส่ `--confirm`) — สคริปต์จะบล็อกตัวเองอัตโนมัติถ้า `NODE_ENV=production` หรือ DB ไม่ใช่ localhost
2. **ตั้งค่าข้อมูลร้านจริง:** ใส่เบอร์โทร ที่อยู่ร้าน บัญชี PromptPay LINE OA และข้อมูลติดต่อ DPO ใน `/admin/settings`
3. **อัปโหลดรูปสินค้าจริงราย Serial:** ถ่ายรูปสินค้ามือสองจริงตาม Serial แล้วอัปโหลดผ่าน `/admin/products` เพื่อเปิดสถานะ `is_actual_photo = TRUE` (แสดงป้าย "รูปถ่ายสินค้าจริงจาก Lab" อย่างถูกต้อง)
4. **Live Small-Amount Payment Test:** ทดสอบโอน/จ่ายเงินจริงยอดเล็ก (฿10–฿20) ครบทั้ง PromptPay QR, บัตรเครดิต/เดบิต และผ่อน 0% แล้วทำ Void/Refund พร้อมเก็บหลักฐานบัญชี
5. **วัด Core Web Vitals บน Production จริง:** รัน `scripts/measure-cwv-prod.mjs` บนเซิร์ฟเวอร์จริงโดยจำลองมือถือสเปกกลาง + เน็ต 4G (`LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`)
6. **เอกสารกฎหมาย & PDPA:** ยื่นจดทะเบียนพาณิชย์อิเล็กทรอนิกส์ (DBD), ขอใบอนุญาตค้าของเก่า, ปรึกษาการจด VAT (เมื่อรายได้ถึงเกณฑ์ 1.8 ล้านบาท/ปี) และรอผลยืนยันระยะเวลาเก็บข้อมูลจากนักบัญชี/สำนักงานเขตก่อนเปิด `auto_delete_enabled`

### ระยะ C — หลังเปิดให้บริการ (Post-Launch SEO & Observability)
1. ยืนยันโดเมนใน Google Search Console และส่ง `https://<domain>/sitemap.xml`
2. ตั้งค่า `NEXT_PUBLIC_GA_MEASUREMENT_ID` ใน Production (ทำงานเฉพาะเมื่อผู้ใช้กดยินยอม PDPA `analytics: true`)
3. ผูก Uptime Monitor (เช่น Better Stack / UptimeRobot) ยิง `GET /api/health` ทุก 1–5 นาทีเพื่อแจ้งเตือนทันทีเมื่อระบบหรือฐานข้อมูลขัดข้อง

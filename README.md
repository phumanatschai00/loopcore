# LOOPCORE — E-Commerce, Smart PC Builder & Certified Hardware Lab

แพลตฟอร์มจำหน่ายอุปกรณ์คอมพิวเตอร์ครบวงจร (**มือหนึ่งจากแบรนด์** + **LOOP Certified มือสองคัดเกรด ผ่าน QC Lab 32 จุด & Stress Test 24 ชม.** + **Clearance ตำหนิโปร่งใส**) พร้อมระบบ **Smart PC Builder**, **Trade-in เทิร์น/รับซื้อพร้อม KYC**, **ศูนย์ซ่อม & ติดตามสถานะ 7 ขั้น**, และ **ระบบหลังบ้าน RBAC 6 ระดับ**

- **Live Static Demo (GitHub Pages):** https://phumanatschai00.github.io/loopcore
- **Repository:** https://github.com/phumanatschai00/loopcore
- **Tech Stack:** Next.js `16.4.6` (App Router + Turbopack) · React `19.3.0` · TypeScript `5` · Tailwind CSS `v4` · shadcn/ui + Radix UI · PostgreSQL (`pg`) · `sharp` · `zod` · `qrcode` · `recharts`

---

## แผนผังไฟล์ใน Git Repository (เรียงตามความสำคัญมากที่สุด → น้อยที่สุด)

> ตารางนี้จัดลำดับเพื่อให้ทั้งนักพัฒนาและ AI Agent อ่านเข้าใจระบบได้เร็วที่สุด โดยเริ่มจากจุดตั้งต้น กฎเหล็ก และ Core Logic ก่อนลงไปถึงหน้าเว็บและสคริปต์ทดสอบ

### ระดับ 1 — หัวใจระบบ, กฎเริ่มต้น และ Config หลัก (อ่านก่อนเสมอ)
| ลำดับ | ไฟล์ / โฟลเดอร์ | หน้าที่และความสำคัญ |
|---:|---|---|
| 1 | [`.agents/skills/loopcore-guardrails/SKILL.md`](.agents/skills/loopcore-guardrails/SKILL.md) | **สกิลหลักของโปรเจค (`loopcore-guardrails`):** กฎสถาปัตยกรรม, Obsidian Monochrome + QC Green, WCAG 2.2 AA, Dual-Mode, ความปลอดภัย และ Quality Gates |
| 2 | [`AGENTS.md`](AGENTS.md) | กฎเฉพาะของ Next.js `16.4.6` (เตือนให้ตรวจสอบ `node_modules/next/dist/docs/` ก่อนเขียน API ใหม่) |
| 3 | [`docs/LOOPCORE_AGENT_HANDOVER.md`](docs/LOOPCORE_AGENT_HANDOVER.md) | **คู่มือส่งต่องานฉบับสมบูรณ์สำหรับ AI Agents:** สรุปธุรกิจ, Design Invariants, Guardrails และแผนงานพัฒนาต่อ |
| 4 | [`package.json`](package.json) | รายการ Dependencies และ Scripts หลัก (`dev`, `build`, `lint`, `db:schema`, `db:seed`) |
| 5 | [`next.config.ts`](next.config.ts) | ตั้งค่า Next.js แบบ Dual Mode: Dynamic Server ปกติ vs Static Export (`STATIC_EXPORT=true`) |
| 6 | [`.env.example`](.env.example) | แม่แบบตัวแปรแวดล้อมทั้งหมด (`DATABASE_URL`, `AUTH_SECRET`, `KYC_AES_KEY`, `KYC_HMAC_PEPPER`, OAuth/SMS flags) |
| 7 | [`src/instrumentation.ts`](src/instrumentation.ts) | Startup Hook ตรวจคีย์เข้ารหัส KYC (Fail-Closed เฉพาะ KYC `503` หากคีย์หาย แต่หน้าร้านและ build ยังทำงานได้) |
| 8 | [`src/app/globals.css`](src/app/globals.css) | **Source of Truth ของ Design Tokens ปัจจุบัน** (ธีม Obsidian Monochrome + QC Green, Typography, Pure CSS Motion) |
| 9 | [`src/app/layout.tsx`](src/app/layout.tsx) | Root Layout, โหลดฟอนต์ `IBM Plex Sans Thai` + `JetBrains Mono`, Favicon, SEO Metadata และ `AppProvider` |

### ระดับ 2 — Business Logic, ความปลอดภัย และฐานข้อมูล (`src/lib/` & `database/`)
| ลำดับ | ไฟล์ / โฟลเดอร์ | หน้าที่และความสำคัญ |
|---:|---|---|
| 10 | [`src/lib/README.md`](src/lib/README.md) | คู่มือเจาะลึก 29 ไฟล์ Core Logic (DB, Auth, RBAC 6 ระดับ, KYC AES-256-GCM, Checkout, PC Compatibility, PDPA) |
| 11 | [`database/README.md`](database/README.md) | อธิบายโครงสร้าง PostgreSQL, `schema.sql`, `seed.mjs`, `supabase_rls.sql` และ Migrations `001`–`013` |
| 12 | [`database/schema.sql`](database/schema.sql) | โครงสร้างตารางฐานข้อมูลตั้งต้นทั้งหมดของ LOOPCORE |
| 13 | [`database/supabase_rls.sql`](database/supabase_rls.sql) | นโยบาย Row-Level Security (RLS) และ `REVOKE/GRANT` ป้องกัน `anon`/`authenticated` อ่านข้อมูล KYC ลับ |

### ระดับ 3 — App Router Pages & REST API Routes (`src/app/`)
| ลำดับ | ไฟล์ / โฟลเดอร์ | หน้าที่และความสำคัญ |
|---:|---|---|
| 14 | [`src/README.md`](src/README.md) | ภาพรวมสถาปัตยกรรมซอร์สโค้ดใน `src/` และ Data Flow ระหว่าง UI ↔ API ↔ DB |
| 15 | [`src/app/README.md`](src/app/README.md) | คู่มือหน้าเว็บทั้งหมด: Storefront, PC Builder, Checkout, Trade-in, Services และ Admin Backoffice 12 โมดูล |
| 16 | [`src/app/api/README.md`](src/app/api/README.md) | คู่มือ REST API Routes ทั้งหมด (Auth/OTP/OAuth, Orders, Coupons, Trade-in, Uploads & KYC Signed URL, Admin APIs) |

### ระดับ 4 — UI Components, Design System และ Media Assets
| ลำดับ | ไฟล์ / โฟลเดอร์ | หน้าที่และความสำคัญ |
|---:|---|---|
| 17 | [`src/components/README.md`](src/components/README.md) | คู่มือ UI Components ทั้ง 13 โฟลเดอร์ + กฎการแสดงรูปสินค้า, Pure CSS Motion และ shadcn/ui |
| 18 | [`design-system/MASTER.md`](design-system/MASTER.md) | กฎกลางด้าน WCAG 2.2 AA, Pure CSS Motion, WebGL Ban และการใช้งาน Skills *(หมายเหตุ: ชุดสีให้ยึด `src/app/globals.css`)* |
| 19 | [`design-system/pages/home.md`](design-system/pages/home.md) | ข้อกำหนดเฉพาะสำหรับเลย์เอาต์หน้าแรก (`/`) |
| 20 | `public/images/` | สื่อภาพทั้งหมด: `brand/` (โลโก้ Option A3), `products/` (มือหนึ่ง 19 SKUs / 138 `.webp`), `hardware/used/` (มือสอง & Clearance 11 SKUs / 38 `.webp`) *(ไม่ใส่ README ใน `public/` เพื่อไม่ให้ถูกเสิร์ฟเป็นไฟล์สาธารณะ)* |

### ระดับ 5 — QA Scripts, CI/CD, เอกสารกำกับดูแล และ Configs เสริม
| ลำดับ | ไฟล์ / โฟลเดอร์ | หน้าที่และความสำคัญ |
|---:|---|---|
| 21 | [`scripts/README.md`](scripts/README.md) | คู่มือสคริปต์ 22 ไฟล์: Ops/Purge, Static Export, Core Web Vitals และ `verify-*.mjs` ครบทุก Phase |
| 22 | [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) | CI/CD Pipeline: รัน Postgres 16 + Migrations `001`–`013` + Build Static Export ขึ้น GitHub Pages |
| 23 | [`docs/README.md`](docs/README.md) | สารบัญเอกสารกำกับดูแล (`LAUNCH_COMPLIANCE_CHECKLIST.md`, `SECURITY_KEYS.md`, `LOOPCORE_V3_STANDARDS.md`, `loopcore_upgrade_plan.md`) |
| 24 | [`SETUP.md`](SETUP.md) & [`start-loopcore.bat`](start-loopcore.bat) | คู่มือติดตั้งสภาพแวดล้อมและสคริปต์สตาร์ท PostgreSQL 19 (port `5433`) + Next.js Dev Server บน Windows |
| 25 | [`tsconfig.json`](tsconfig.json), [`eslint.config.mjs`](eslint.config.mjs), [`components.json`](components.json), [`.gitignore`](.gitignore) | คอนฟิก TypeScript (`@/* -> ./src/*`), ESLint, shadcn/ui และรายการกันไฟล์ลับ/ชั่วคราว |

---

## เริ่มต้นรันบนเครื่อง Local (Quickstart)

1. คัดลอก [`.env.example`](.env.example) เป็น `.env.local` และตั้งค่า `DATABASE_URL`, `AUTH_SECRET`, `KYC_AES_KEY`, `KYC_HMAC_PEPPER` (สร้างคีย์ด้วย `openssl rand -base64 32`)
2. ติดตั้งแพ็กเกจและเตรียมฐานข้อมูล:
   ```bash
   npm ci
   npm run db:schema
   npm run db:seed
   ```
   และรันไฟล์ใน `database/migrations/` ตามลำดับ (`001` → `013`, ยกเว้น `*.down.sql`)
3. รัน Dev Server:
   ```bash
   npm run dev
   ```
   *(บน Windows สามารถใช้ [`start-loopcore.bat`](start-loopcore.bat) เพื่อสตาร์ท PostgreSQL 19 port `5433` และเปิดเซิร์ฟเวอร์อัตโนมัติ)*
4. ตรวจคุณภาพโค้ดก่อนส่งงาน:
   ```bash
   npx tsc --noEmit
   npx eslint src
   npm run build
   ```

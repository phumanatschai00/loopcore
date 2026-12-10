# LOOPCORE — Upgrade the Loop (คู่มือการติดตั้งและตั้งค่าระบบ)

**LOOPCORE** เป็นแพลตฟอร์มธุรกิจคอมพิวเตอร์และเทคโนโลยี Circular Economy ครบวงจร (E-Commerce สินค้าใหม่ + มือสอง LOOP Certified + Interactive PC Builder + Trade-in + PC Service & Repair Lab + Dark Admin Dashboard + PostgreSQL 16 + RBAC 6 ระดับ)

---

## 1. Tech Stack & Architecture

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript
- **UI & Charts:** Tailwind CSS v4 + shadcn/ui + Lucide Icons + Recharts + Sonner Toasts
- **Backend:** Next.js Route Handlers (`/api/*`) พร้อม Zod Validation + Server-side Pricing + Atomic Transactions (`BEGIN ... COMMIT ... ROLLBACK`)
- **Database:** PostgreSQL 16 (34 ตาราง Relational Schema ครบทั้ง 25+ ตารางหลักและระบบขยาย) พร้อมไฟล์ `database/supabase_rls.sql` สำหรับ Row Level Security (RLS)
- **Authentication & Security:** `crypto.scrypt` Password Hashing + Signed HTTP-only HMAC Cookies (`AUTH_SECRET`) + RBAC 6 Roles + Audit Log

---

## 2. โครงสร้างหน้าเว็บ (Routes)

### หน้าบ้าน (Storefront)
- `/` — หน้าแรกพรีเมียม (Hero Showcase, Featured / New / Best Sellers / LOOP Certified, โปรโมชั่น, ขั้นตอนบริการ, รีวิว, บทความ/FAQ)
- `/shop` — ตลาดสินค้า (ค้นหา, กรองหมวดหมู่ 13 หมวด, กรองราคา, สินค้าใหม่/มือสอง, เปรียบเทียบสินค้า)
- `/product/[slug]` — รายละเอียดสินค้า (รูปหลายมุม, สเปก, ผลเทส Lab, รีวิว, คงเหลือ)
- `/certified` — ตลาดสินค้ามือสอง LOOP Certified (เกรด A / B / C, ผลเทส 32 จุด, ประกัน 7–90 วัน)
- `/pc-builder` — ระบบจัดสเปกคอม Interactive (ตรวจสอบ Compatibility แบบเรียลไทม์, คำนวณไฟ PSU, บันทึก/ส่งประเมิน, เพิ่มทั้งชุดลงตะกร้า)
- `/trade-in` — ระบบรับซื้อ/เทิร์นอุปกรณ์คอมพิวเตอร์ (+โบนัส Trade-in Credit 5–10%)
- `/services` — ระบบจองบริการประกอบ/ซ่อมคอม + ติดตามสถานะงานซ่อม 7 ขั้นตอนแบบ Real-time
- `/cart` และ `/checkout` — ตะกร้าสินค้า, คูปองส่วนลด, ใช้ Trade-in Credit, อัปโหลดสลิป, พิมพ์ใบเสร็จ/ใบสั่งซื้อ
- `/account` — ระบบสมาชิก, เข้าสู่ระบบ, สมัครสมาชิก, ลืมรหัสผ่าน, ประวัติซื้อ/ซ่อม/Trade-in, คะแนน, ที่อยู่, แจ้งเตือน

### ระบบหลังบ้าน (Admin Dashboard)
- `/admin/dashboard` — ภาพรวมยอดขาย, กำไรขั้นต้น, กราฟรายวัน/เดือน/ปี, สินค้าขายดี, แจ้งเตือนสต็อกใกล้หมด
- `/admin/products` — จัดการสินค้า, ต้นทุน/ราคาขาย, เกรด A/B/C, ประกัน, Serial Number
- `/admin/inventory` — คลังสินค้า, รับเข้า/ปรับยอดสต็อก, ประวัติเคลื่อนไหว, Serial Number
- `/admin/orders` — ตรวจสอบสลิปโอนเงิน, อัปเดตสถานะจัดส่ง, เลข Tracking, ยกเลิก/คืนเงิน (คืนสต็อกอัตโนมัติ)
- `/admin/trade-in` — ประเมินราคา Trade-in + โบนัส Credit, โอนเครดิต, นำสินค้าเข้าคลังมือสอง LOOP Certified ในคลิกเดียว
- `/admin/repairs` — จัดการงานซ่อม 7 สถานะ, มอบหมายช่าง, ค่าอะไหล่/ค่าแรง, พิมพ์ใบรับซ่อม
- `/admin/customers` — CRM สมาชิก, Tier, คะแนน, Credit, หมายเหตุ
- `/admin/promotions` — สร้างโปรโมชั่น, แคมเปญ Trade-in Bonus, คูปองส่วนลด
- `/admin/cms` — แก้ไขข้อความหน้าแรก, Banner, บทความ, FAQ, อนุมัติรีวิว
- `/admin/reports` — รายงานยอดขาย, กำไรขั้นต้น, สินค้าค้างสต็อก, Export CSV / Excel (`.xls`)
- `/admin/settings` — RBAC 6 ระดับ, เพิ่มพนักงาน, Audit Log, และ Download JSON Backup

---

## 3. คู่มือการติดตั้งและตั้งค่า (Local PostgreSQL)

1. **ติดตั้ง Dependencies**
   ```bash
   npm install
   ```

2. **ตั้งค่าไฟล์ `.env.local`**
   ```env
   DATABASE_URL=postgresql://loopcore:loopcore_dev_pass@localhost:5432/loopcore
   AUTH_SECRET=your_random_32_plus_char_secret
   UPLOAD_DIR=/home/antigravity/loopcore/storage/uploads
   BACKUP_DIR=/home/antigravity/loopcore/storage/backups
   ```

3. **สร้างฐานข้อมูลและ Seed ข้อมูลตัวอย่าง**
   ```bash
   psql "$DATABASE_URL" -f database/schema.sql
   node database/seed.mjs
   ```

4. **รันระบบ**
   ```bash
   npm run dev
   ```
   หรือ Build Production:
   ```bash
   npm run build && npm run start
   ```

---

## 4. บัญชีทดสอบระบบ (Demo Accounts — Password: `Loop@2026!`)

| Role | Email | Password | สิทธิ์การใช้งาน |
| :--- | :--- | :--- | :--- |
| **Customer (Gold)** | `member@loopcore.th` | `Loop@2026!` | หน้าร้าน, สั่งซื้อ, Trade-in, ซ่อม, PC Builder (มี Credit ฿3,500) |
| **Super Admin** | `superadmin@loopcore.th` | `Loop@2026!` | ควบคุมทุกระบบ + จัดการสิทธิ์ผู้ใช้ + Backup |
| **Admin** | `admin@loopcore.th` | `Loop@2026!` | จัดการร้านค้า, สินค้า, สต็อก, ออเดอร์, CMS, รายงาน |
| **Sales** | `sales@loopcore.th` | `Loop@2026!` | ตรวจสอบสลิป, จัดการคำสั่งซื้อ, ลูกค้า, Trade-in |
| **Technician** | `tech@loopcore.th` | `Loop@2026!` | จัดการงานซ่อม 7 สถานะ, ประเมินอุปกรณ์ Trade-in |
| **Warehouse** | `warehouse@loopcore.th` | `Loop@2026!` | จัดการสต็อก, Serial Number, สินค้าเข้า-ออก |

> ในหน้า `/account` มีปุ่ม **1-Click Role Demo Login** สำหรับสลับทดสอบทุก Role ได้ทันที

---

## 5. การปรับใช้กับ Supabase (Optional Cloud Migration)

1. นำไฟล์ `database/schema.sql` และ `database/supabase_rls.sql` ไปรันใน Supabase SQL Editor เพื่อเปิดใช้งาน **Row Level Security (RLS)**
2. สร้าง Storage Buckets ชื่อ `slips`, `trade-ins`, `repairs`, `products`, `banners`
3. ตั้งค่า `DATABASE_URL` เป็น Connection String ของ Supabase PostgreSQL และใส่คีย์ใน `.env.local` (ห้ามนำ `SUPABASE_SERVICE_ROLE_KEY` ไว้ในตัวแปร `NEXT_PUBLIC_*`)

# `src/app/` — App Router Pages, Theme & Metadata

โฟลเดอร์นี้ใช้สถาปัตยกรรม **Next.js 16 App Router** แบ่งเป็น Root Config/Theme, หน้าหน้าร้าน (Storefront), หน้าบริการ/กฎหมาย, และหน้าหลังบ้าน (Admin 12 โมดูล) เรียงตามความสำคัญดังนี้:

---

## 1. Root, ธีมหลัก และ SEO (สำคัญที่สุด)
| ไฟล์ | หน้าที่ |
|---|---|
| `globals.css` | **Source of Truth ของ Design Tokens:** กำหนดสี **Obsidian Monochrome + QC Green** (`--bg: #07080A`, `--surface: #111318`, `--primary: #F4F6F8`, `--ring: #22C55E`, `--grade-a/b/c`), Typography 6 ระดับ, Pure CSS Motion, `prefers-reduced-motion` และ `cursor-pointer` rule |
| `layout.tsx` | Root Layout โหลดฟอนต์ `IBM Plex Sans Thai` + `JetBrains Mono`, Favicon Option A3, SEO Metadata, `AppProvider`, `AnalyticsLoader` (โหลด GA4 หลังยินยอม PDPA), `PdpaConsentBanner` และ `FloatingLineChat` |
| `page.tsx` | หน้าแรก (`/`) ดึงข้อมูลสินค้าเด่น, สินค้ามือหนึ่ง, LOOP Certified และ Clearance |
| `robots.ts` & `sitemap.ts` | สร้าง `/robots.txt` และ `/sitemap.xml` แบบ Dynamic (หรือ Static เมื่อ `STATIC_EXPORT=true`) |
| `favicon.ico` | ไอคอนแท็บเบราว์เซอร์ของแบรนด์ LOOPCORE |

## 2. หน้าร้านและการสั่งซื้อ (Storefront & Commerce)
| เส้นทาง | หน้าที่ |
|---|---|
| `shop/page.tsx` | แคตตาล็อกสินค้าทั้งหมด พร้อมตัวกรองหมวดหมู่, สภาพ (ใหม่/มือสอง), เกรด, Socket, RAM และช่วงราคา |
| `certified/page.tsx` | ศูนย์รวมสินค้า **LOOP Certified** (เกรด A/B/C และ Clearance) พร้อมอธิบายมาตรฐาน Lab 32 จุด |
| `product/[slug]/page.tsx` | หน้ารายละเอียดสินค้า (PDP) แสดงแกลเลอรี, `rich_overview` จากแบรนด์, สเปค, ผลเทสต์ QC, รูปตำหนิ (ถ้ามี) และสถานะรับประกัน |
| `pc-builder/page.tsx` | **Smart PC Builder** เลือกชิ้นส่วน 8 หมวด พร้อมตรวจ Compatibility แบบเรียลไทม์, คำนวณวัตต์ PSU และวันจัดส่ง |
| `cart/page.tsx` & `cart/layout.tsx` | ตะกร้าสินค้า แสดงสรุปราคาและบังคับตรวจเงื่อนไขสินค้า Clearance |
| `checkout/page.tsx` & `checkout/layout.tsx` | Checkout 3 ขั้นตอน (ที่อยู่/วิธีส่ง → วิธีชำระเงิน PromptPay QR / บัตร / ผ่อน 0% / COD / Trade-in Credit → ยืนยัน + ติ๊กยอมรับตำหนิ Clearance & PDPA) |
| `account/page.tsx` & `account/layout.tsx` | บัญชีสมาชิก: ประวัติคำสั่งซื้อ, แต้ม LOOP Points, Tier, Wishlist, เชื่อมต่อ LINE และรายการ Trade-in/ซ่อม |

## 3. บริการหลังการขาย, รับซื้อของเก่า และเอกสารกฎหมาย
| เส้นทาง | หน้าที่ |
|---|---|
| `trade-in/page.tsx` | ประเมินราคาเทิร์น/รับซื้อของเก่าแบบเห็นช่วงราคาทันที และส่งคำขอพร้อมยืนยันตัวตน KYC 13 หลัก |
| `services/page.tsx` | ศูนย์ซ่อม, เคลม และติดตามสถานะงาน 7 ขั้นตอน (รวมติดตามคำสั่งซื้อ, งานซ่อม/เคลม และ Trade-in) |
| `warranty/page.tsx` | นโยบายการรับประกัน, ตารางเกรด A/B/C/Clearance และเส้นทางเคลม 3 รูปแบบ |
| `terms/page.tsx` | เงื่อนไขการซื้อขาย การชำระเงิน ค่าจัดส่ง และการคืนสินค้าใน 7 วัน |
| `privacy/page.tsx` | นโยบายความเป็นส่วนตัว (PDPA) และสิทธิ์ของเจ้าของข้อมูล |
| `components-library/page.tsx` | หน้าแสดงตัวอย่าง UI Components ภายในระบบ (อ้างอิง Design System) |

## 4. ระบบหลังบ้าน Admin Backoffice (`src/app/admin/`)
ทุกหน้าอยู่ภายใต้ `admin/layout.tsx` (ตรวจ session + `AdminShell`) และสิทธิ์ RBAC จาก `src/lib/rbac.ts`:

| เส้นทาง | สิทธิ์ที่ต้องใช้ (`permission`) | หน้าที่ |
|---|---|---|
| `admin/page.tsx` | — | Redirect ไปยัง `/admin/dashboard` |
| `admin/dashboard/page.tsx` | `dashboard.view` | ภาพรวมยอดขาย, คิวงาน QC/ซ่อม/Trade-in และแจ้งเตือนวันหยุดปีถัดไป |
| `admin/orders/page.tsx` | `orders.manage` | จัดการคำสั่งซื้อ, ตรวจสลิปโอนเงิน (`payments.verify`), อัปเดตเลขพัสดุ |
| `admin/products/page.tsx` | `products.manage` | เพิ่ม/แก้ไขสินค้า, อัปโหลดรูปต่อ Serial + คำอธิบายตำแหน่งตำหนิ (`sharp` WebP) |
| `admin/qc/page.tsx` | `qc.manage` | บันทึกผลตรวจ QC Lab 32 จุด และ Stress Test 24 ชม. |
| `admin/inventory/page.tsx` | `inventory.manage` | จัดการสต็อกและคลัง Serial Number |
| `admin/trade-in/page.tsx` | `trade_ins.manage` | ประเมินราคาหน้างาน, อนุมัติ/เสนอราคาใหม่ และเปิดดู KYC (เฉพาะสิทธิ์ `kyc.reveal` + บันทึก reason) |
| `admin/repairs/page.tsx` | `repairs.manage` | จัดการคิวงานซ่อม, งานเคลม และเสนอราคาซ่อม |
| `admin/customers/page.tsx` | `customers.manage` | ดูข้อมูลลูกค้า, Tier สมาชิก และประวัติการใช้งาน |
| `admin/promotions/page.tsx` | `promotions.manage` | จัดการคูปองส่วนลดและแคมเปญ |
| `admin/cms/page.tsx` | `cms.manage` | จัดการแบนเนอร์และเนื้อหาหน้าแรก |
| `admin/reports/page.tsx` | `reports.view` | รายงานยอดขาย, ต้นทุน, กำไร และ Export CSV/Excel |
| `admin/settings/page.tsx` | `settings.manage` | ตั้งค่าข้อมูลร้าน, บัญชีรับเงิน/PromptPay, เวลาตัดรอบ, วันหยุดร้าน, RBAC และ Backup |

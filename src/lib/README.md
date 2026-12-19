# `src/lib/` — Core Business Logic, Security & Utilities (29 ไฟล์)

โฟลเดอร์นี้รวมตรรกะหลักทั้งหมดที่ถูกเรียกใช้ร่วมกันระหว่าง API Routes และ UI Components โดยเรียงจาก **สำคัญที่สุด (โครงสร้างพื้นฐานและความปลอดภัย)** ไปยัง **ยูทิลิตี้ประกอบ** ดังนี้:

---

## 1. โครงสร้างพื้นฐาน, การยืนยันตัวตน และสิทธิ์ RBAC
| ไฟล์ | คำอธิบายการทำงานของโค้ด |
|---|---|
| `db.ts` | จัดการ `pg.Pool` เชื่อมต่อ PostgreSQL พร้อม helper `query()` / `withTransaction()` แบบ parameterized เพื่อป้องกัน SQL Injection |
| `auth.ts` | ระบบ Session/JWT cookie ฝั่ง Server, เข้ารหัส/ตรวจรหัสผ่าน, ดึง `getCurrentUser()` และตรวจสอบการหมดอายุเซสชัน |
| `auth-shared.ts` | Type definitions และ helper ที่แชร์ร่วมกันระหว่าง Client/Server สำหรับข้อมูลผู้ใช้และสถานะล็อกอิน |
| `rbac.ts` | **ศูนย์กลางสิทธิ์ 6 ระดับ** (`super_admin`, `admin`, `sales`, `technician`, `warehouse`, `customer`), permission map (`kyc.view`, `kyc.reveal`, `payments.verify`, `qc.manage`, ฯลฯ) และนโยบาย route `/admin/*` |
| `audit.ts` | บันทึก `audit_logs` ทุกเหตุการณ์สำคัญ (การเปิดดู/ถอดรหัส KYC, อนุมัติสลิป, แก้ไขสิทธิ์, ทั้งกรณีสำเร็จและถูกปฏิเสธ `403`/`429`) |
| `feature-flags.ts` | ควบคุม Feature Flags เช่น `ENABLE_OAUTH_LOGIN` (ปิด LINE/Google OAuth บน Production เป็นค่าเริ่มต้นจนกว่าจะทดสอบ callback จริง) |

## 2. ความปลอดภัยข้อมูลส่วนบุคคล, KYC และ PDPA
| ไฟล์ | คำอธิบายการทำงานของโค้ด |
|---|---|
| `kyc-crypto.ts` | ตรวจสอบเลขบัตรประชาชน 13 หลัก (Mod-11), เข้ารหัส **AES-256-GCM** (IV 12 bytes + AAD=`trade_in.id`), สร้าง Blind Index `HMAC-SHA256(KYC_HMAC_PEPPER, SHA256(id))` และฟังก์ชัน `assertKycCryptoConfig()` |
| `kyc-photo-url.ts` | สร้างและตรวจสอบ Signed URL อายุ **60 วินาที** สำหรับเปิดดูรูปบัตร KYC พร้อมตรวจโควตา **20 ครั้ง/ชม./ผู้ใช้** จาก `audit_logs` |
| `slip-access.ts` | ออกและตรวจ Signed Token (อายุ 15 นาที) สำหรับการเข้าถึงสลิปโอนเงินของ Guest และตรวจสอบสิทธิ์เจ้าของคำสั่งซื้อ |
| `pdpa.ts` | จัดการนโยบาย PDPA, หมวดความยินยอม (`essential`, `analytics`), และค่า Retention Hold (`auto_delete_enabled: false`, KYC 365 วัน, สลิป 1,825 วัน) |

## 3. การค้า, การคำนวณราคา, PC Builder และบริการหลังการขาย
| ไฟล์ | คำอธิบายการทำงานของโค้ด |
|---|---|
| `checkout-rules.ts` | คำนวณค่าจัดส่ง (Standard, Fragile บังคับสำหรับ GPU/Monitor/PC, BKK Express <= 15 กก.), เกณฑ์ส่งฟรีหลังหักคูปอง, เพดาน COD <= ฿10,000 และการผ่อน 0% แบบสตางค์ (งวด `1..n-1` ปัดลง งวดสุดท้ายรวมเศษ) |
| `coupon-rules.ts` | ตรวจสอบเงื่อนไขคูปองส่วนลด (`LOOP10`, `UPGRADE500`, `CERTIFIED7`), ยอดขั้นต่ำ, หมวดยกเว้น และกติกาห้ามใช้ร่วมกับการผ่อน 0% |
| `promptpay.ts` | สร้าง PromptPay EMVCo QR Payload ตามยอดสุทธิ (`grandTotal`) ที่ต้องชำระจริง |
| `pc-compatibility.ts` | ตรวจความเข้ากันได้ของสเปค PC (Socket CPU/Mainboard, ชนิด RAM DDR4/DDR5, ความยาว GPU vs Case, ความสูง Cooler vs Case, กำลังวัตต์ PSU) |
| `pc-builder-advisor.ts` | คำนวณค่าประกอบฟรี (เมื่อเลือกครบ 6 ชิ้นหลัก), ค่าบริการ OS (`"ค่าบริการติดตั้ง (ลูกค้ามี License เอง)"`), และวันจัดส่งรวม Stress Test 24 ชม. + ตัดรอบ 15:00 `Asia/Bangkok` ข้ามวันหยุด |
| `trade-in-pricing.ts` | คำนวณช่วงราคารับซื้อ/เทิร์นเบื้องต้นตามสภาพ (`excellent`, `good`, `fair`, `needs_repair`), กล่อง/ใบเสร็จ และโบนัส Trade-in Credit |
| `warranty-routing.ts` | คัดแยกเส้นทางเคลม 3 รูปแบบอัตโนมัติ: `manufacturer_center` (ประกันศูนย์), `shop_lab` (ประกันร้าน), `paid_repair` (หมดประกัน/Clearance) |
| `work-status.ts` | มาตรฐานสถานะงาน 7 ขั้นตอนและข้อความแสดงผลสำหรับคำสั่งซื้อ, Trade-in, ซ่อม และเคลม |
| `standards.ts` | ค่าคงที่มาตรฐานเกรด `A/B/C/Clearance` (90/60/30/0 วัน), คืนสินค้า 7 วัน, ฟังก์ชัน `maskSerialNumber()`, `formatGradeBadge()`, `formatWarrantyLabel()` และค่าเริ่มต้นข้อมูลร้าน |

## 4. แคตตาล็อก, รูปภาพ และการแจ้งเตือน
| ไฟล์ | คำอธิบายการทำงานของโค้ด |
|---|---|
| `product-schema.ts` | Type definitions และ Zod schemas สำหรับสินค้า, `official_url`, `rich_overview` และ spec ของสินค้า |
| `store-queries.ts` | Query กลางสำหรับดึงข้อมูลสินค้าหน้าแรก, แคตตาล็อก (`/shop`, `/certified`) และหน้าสินค้า (`/product/[slug]`) |
| `image-compress.ts` | บีบอัดและปรับขนาดรูปภาพที่อัปโหลดด้วย `sharp` เป็น `.webp` อัตโนมัติ (ใช้ในแอดมินอัปโหลดรูปสินค้าและสลิป) |
| `status-notify.ts` | ประสานการส่งแจ้งเตือนเมื่อสถานะคำสั่งซื้อ/ซ่อม/Trade-in เปลี่ยนแปลง |
| `line-notify.ts` | Helper สำหรับส่งแจ้งเตือนผ่าน LINE (รองรับโหมดปลอดภัยเมื่อยังไม่ได้ตั้งค่า token) |

## 5. Static Export & UI Utilities
| ไฟล์ | คำอธิบายการทำงานของโค้ด |
|---|---|
| `static-demo-shim.ts` | จำลองการตอบสนองของ `/api/*` บนเบราว์เซอร์เมื่อรันในโหมด Static Demo (`NEXT_PUBLIC_STATIC_DEMO=true`) |
| `static-image-loader.ts` | Custom Image Loader สำหรับ `output: "export"` เพื่อรองรับ `basePath` บน GitHub Pages |
| `format.ts` | ฟอร์แมตเงินบาท (`฿`), วันที่/เวลาโซนไทย (`Asia/Bangkok`) และตัวเลขสเปก |
| `use-focus-trap.ts` | React Hook จัดการ Focus Trap สำหรับ Modal/Drawer ตามมาตรฐาน WCAG 2.2 AA |
| `utils.ts` | Utility `cn()` (ผสาน `clsx` + `tailwind-merge`) สำหรับคลาส Tailwind CSS |

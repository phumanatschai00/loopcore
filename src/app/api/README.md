# `src/app/api/` — REST API Routes

API Routes ทั้งหมดทำงานบน Node.js Runtime เชื่อมต่อ PostgreSQL ผ่าน `src/lib/db.ts` และตรวจสิทธิ์ผ่าน `src/lib/auth.ts` + `src/lib/rbac.ts`

> **หมายเหตุสำหรับ Static Export (`deploy-pages.yml`):** ตอน build เวอร์ชันสาธิตบน GitHub Pages สคริปต์ `scripts/prepare-static-export.mjs` จะลบ `src/app/api/` ออกจาก working tree ของ CI ชั่วคราว แล้วใช้ `src/lib/static-demo-shim.ts` จำลองการตอบสนองฝั่ง Client แทน

---

## 1. สุขภาพระบบ, การตั้งค่าร้าน และ PDPA (สำคัญที่สุด)
| Endpoint | หน้าที่และความปลอดภัย |
|---|---|
| `GET /api/health` | ตรวจ PostgreSQL (`SELECT 1`) และ `assertKycCryptoConfig()` คืนเฉพาะ `{ "status": "ok" }` (`200`) หรือ `{ "status": "fail" }` (`503`) พร้อม `Cache-Control: no-store` (ไม่เปิดเผย env/DB info) |
| `GET /api/store-config` | คืนค่า config สาธารณะของร้าน (ข้อมูลติดต่อ, บัญชีรับเงิน, เวลาตัดรอบ, ฟีเจอร์ผ่อน 0%) |
| `POST /api/pdpa/consent` | บันทึกความยินยอมคุกกี้/PDPA (`pdpa_consents`) ของผู้เยี่ยมชมและสมาชิก |

## 2. ระบบสมาชิก, การยืนยันตัวตน (Auth / OTP / OAuth)
| Endpoint | หน้าที่และความปลอดภัย |
|---|---|
| `POST /api/auth/login` · `register` · `logout` · `me` · `forgot-password` | จัดการเซสชันล็อกอิน, สมัครสมาชิก (บังคับ PDPA consent), ออกจากระบบ และดึงข้อมูลผู้ใช้ปัจจุบัน |
| `POST /api/auth/guest-convert` | แปลงคำสั่งซื้อแบบ Guest ให้ผูกกับบัญชีสมาชิกที่สมัครภายหลัง |
| `POST /api/auth/otp/request` · `otp/verify` | ขอและยืนยันรหัส OTP ทางเบอร์โทรศัพท์ (ใช้ `SMS_PROVIDER_*` ใน Production) |
| `GET /api/auth/oauth/[provider]` · `[provider]/callback` | ล็อกอินผ่าน LINE / Google OAuth — **ปิดไว้ (`403`) หาก `ENABLE_OAUTH_LOGIN !== "true"`** |
| `/api/account/overview` · `profile` · `line-link` | ดึงภาพรวมบัญชี/คำสั่งซื้อ, แก้ไขโปรไฟล์ และเชื่อมบัญชี LINE OA |

## 3. แคตตาล็อกหน้าร้านและ PC Builder
| Endpoint | หน้าที่ |
|---|---|
| `GET /api/home` | ข้อมูลหน้าแรก (สินค้าเด่น, หมวดหมู่, สถิติ Lab) |
| `GET /api/products` · `GET /api/products/[slug]` | ค้นหา/กรองแคตตาล็อกสินค้า และดึงรายละเอียดสินค้าพร้อมแกลเลอรี, `rich_overview`, ผลเทสต์ QC |
| `GET/POST /api/pc-builds` | บันทึกและโหลดชุดสเปคจาก Smart PC Builder (แชร์ลิงก์สเปคได้) |
| `GET/POST/DELETE /api/wishlist` | จัดการรายการสินค้าที่ถูกใจของสมาชิก |

## 4. คำสั่งซื้อ, คูปอง และ Checkout
| Endpoint | หน้าที่และความปลอดภัย |
|---|---|
| `POST /api/coupons/validate` | ตรวจสอบคูปองส่วนลด, ยอดขั้นต่ำ, หมวดยกเว้น และกติกาห้ามใช้ร่วมกับการผ่อน 0% |
| `GET/POST /api/orders` | สร้างคำสั่งซื้อ (คำนวณราคา/ค่าส่ง/งวดผ่อน/COD limit/Clearance consent ซ้ำฝั่ง Server ทั้งหมด) และดูรายการสั่งซื้อของตน |
| `GET /api/orders/[orderNumber]` | ดูรายละเอียดคำสั่งซื้อ (รวม PromptPay QR และสิทธิ์ดูสลิปแบบจำกัดเวลาสำหรับ Guest) |

## 5. Trade-in, ซ่อม, เคลม และศูนย์ติดตามสถานะ
| Endpoint | หน้าที่ |
|---|---|
| `GET/POST /api/trade-ins` | สร้างคำขอ Trade-in พร้อมคำนวณช่วงราคาและเข้ารหัสเลขบัตรประชาชน 13 หลัก (AES-256-GCM + HMAC Blind Index) |
| `GET/POST /api/repairs` | แจ้งซ่อมและดึงประวัติงานซ่อม |
| `GET/POST /api/claims` | แจ้งเคลมประกัน (คัดแยกเส้นทางเคลม 3 รูปแบบอัตโนมัติผ่าน `warranty-routing.ts`) |
| `GET /api/tracking` | ค้นหาและติดตามสถานะคำสั่งซื้อ/ซ่อม/เคลม/Trade-in (ส่ง slip URL ให้เฉพาะผู้ที่ยืนยันตัวตนแล้วเท่านั้น) |

## 6. การอัปโหลดและเข้าถึงไฟล์อย่างปลอดภัย (Uploads & KYC)
| Endpoint | Bucket Scopes & กฎความปลอดภัย |
|---|---|
| `POST /api/upload` | อัปโหลดไฟล์เข้า `storage/uploads/` (แยก bucket: `slips`, `kyc`, `trade-ins`, `repairs`, `general`, จำกัดชนิดและขนาดไฟล์) |
| `GET /api/uploads/[...path]` | เสิร์ฟไฟล์ตามสิทธิ์: `products`/`banners` (Public), `slips` (เจ้าของคำสั่งซื้อ หรือ staff `payments.verify` + `Referrer-Policy: no-referrer`), `trade-ins`/`repairs` (เจ้าของหรือ staff ที่ดูแล), **`kyc` ห้ามเปิดตรงผ่าน route นี้เด็ดขาด** |
| `POST /api/admin/trade-ins/[id]/kyc-photo-url` | ออก Signed URL อายุ **60 วินาที** สำหรับดูรูปบัตร KYC (ต้องมีสิทธิ์ `kyc.reveal`, บังคับระบุ `reason`, นับโควตา 20 ครั้ง/ชม. รวมกับ reveal-kyc, บันทึก `audit_logs`) |
| `POST /api/admin/trade-ins/[id]/reveal-kyc` | ถอดรหัสเลขบัตรประชาชน 13 หลักจาก AES-256-GCM (เฉพาะ `super_admin`/`admin` + บังคับ `reason` + `Cache-Control: no-store` + Audit Log โดยไม่เก็บเลขบัตรลง log) |

## 7. Admin Backoffice APIs (`/api/admin/*`)
ทุก Route ตรวจสิทธิ์ตามตาราง RBAC ใน `src/lib/rbac.ts`:
- `dashboard` (`dashboard.view`) · `orders` (`orders.manage` / `payments.verify`) · `products` & `products/[id]/images` (`products.manage`, บีบอัดรูปด้วย `sharp`) · `qc` (`qc.manage`) · `inventory` (`inventory.manage`) · `trade-ins` (`trade_ins.manage`) · `repairs` (`repairs.manage`) · `customers` (`customers.manage`) · `promotions` (`promotions.manage`) · `cms` (`cms.manage`) · `reports` & `reports/export` (`reports.view`) · `settings` (`settings.manage`) · `backup` (Export เฉพาะ `super_admin` พร้อม Audit Log; ไม่ export `hmac`)

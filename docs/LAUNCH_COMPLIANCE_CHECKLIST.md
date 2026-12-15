# LOOPCORE v3 — Pre-Launch QA & Legal Compliance Checklist (Item #33 [P0])

| # | หัวข้อกฎหมาย / มาตรฐาน | สถานะในโค้ดและฐานข้อมูล | สิ่งที่เจ้าของร้านต้องยืนยันก่อนเปิดใช้งานจริง |
|---|---|---|---|
| 1 | **จดทะเบียนพาณิชย์อิเล็กทรอนิกส์ (DBD)** | ถอดป้าย `DBD Registered` และข้อมูลตัวอย่างออกครบแล้ว (`dbd_registered: false`, 0 hits ใน codebase); ตั้งค่า `site_identity` ผ่าน `/admin/settings` ได้ | ยื่นจดทะเบียนพาณิชย์อิเล็กทรอนิกส์กับกรมพัฒนาธุรกิจการค้า (DBD) และเปิดแสดงป้ายจริงเฉพาะเมื่อได้รับเลขทะเบียนแล้ว |
| 2 | **ใบอนุญาตค้าของเก่า (พ.ร.บ. ควบคุมการขายทอดตลาดและค้าของเก่า)** | บังคับกรอก Serial Number, ชื่อ-นามสกุล, เบอร์โทร, และเลขบัตรประชาชน 13 หลัก (ตรวจสอบ mod-11) ใน `/trade-in`; เข้ารหัสเลขบัตรด้วย **AES-256-GCM** (AAD bound to `trade_in.id`) + Blind Index **Peppered HMAC-SHA256** (`KYC_AES_KEY` / `KYC_HMAC_PEPPER`) พร้อม Masked Display และ Signed URL 60 วินาที (โควตารวม 20 ครั้ง/ชม.) | ยื่นขอใบอนุญาตประกอบอาชีพค้าของเก่ากับสำนักงานเขต / อำเภอในพื้นที่ตั้งร้านก่อนเปิดรับซื้อจริง และยืนยันระยะเวลาเก็บทะเบียนรับซื้อ (5 ปี) กับสำนักงานเขต |
| 3 | **นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) & Retention Hold** | มีหน้า `/privacy`, แบนเนอร์ `PdpaConsentBanner` + API `/api/pdpa/consent` (`pdpa_consents`), ช่องติ๊กยินยอม `ConsentCheckbox`; ตั้งค่า **PDPA Temporary Retention Hold** (`auto_delete_enabled: false`, `legal_retention_verified: false`): รูป KYC เก็บชั่วคราว **365 วัน**, สลิปโอนเงินเก็บชั่วคราว **5 ปี (1,825 วัน)** และสคริปต์ `scripts/purge-expired-pdpa-files.mjs` ปฏิเสธการลบอัตโนมัติ (`[PDPA_RETENTION_HOLD]`) จนกว่าจะปลดล็อก | ตรวจสอบข้อมูลติดต่อเจ้าหน้าที่คุ้มครองข้อมูล (DPO / LINE `@loopcore`) ใน Settings และรอผลลงนามยืนยันจาก **นักบัญชี** และ **สำนักงานเขต** ก่อนเปิดใช้งาน `auto_delete_enabled` |
| 4 | **เงื่อนไขการซื้อขาย การรับประกัน และสินค้า Clearance** | มีหน้า `/terms` และ `/warranty`, บังคับติ๊กยอมรับเงื่อนไข Clearance ในตะกร้าก่อน Checkout, จำกัด COD <= ฿10,000, PromptPay QR ตามยอดจริง, ตั้งค่าบัญชีรับเงินผ่าน `/admin/settings` (`payment_accounts`) | ยืนยันระยะเวลาประกันร้าน (เกรด A 90 วัน / B 60 วัน / C 30 วัน) และเพดานส่วนลดคูปองกับต้นทุนจริงของร้าน |
| 5 | **ภาษีมูลค่าเพิ่ม (VAT 7%) และใบกำกับภาษี** | ระบบคำนวณยอดขาย ต้นทุน และ Export CSV/Excel รายงานยอดขายเรียบร้อย | ปรึกษานักบัญชีเมื่อรายได้ถึงเกณฑ์ 1.8 ล้านบาท/ปี เพื่อจดทะเบียนภาษีมูลค่าเพิ่ม (ภ.พ.20) และปรับรูปแบบใบเสร็จ/ใบกำกับภาษี |
| 6 | **SEO & Search Console Sitemap** | รองรับ `NEXT_PUBLIC_SITE_URL` และ `sitemap.xml` / `robots.txt` สำหรับหน้าสินค้าและหน้าหลัก | ยืนยันโดเมนใน Google Search Console และส่ง `https://<domain>/sitemap.xml` หลัง Deploy ขึ้น Production |
| 7 | **GA4 & Cookie-Consent Gate** | `AnalyticsLoader` โหลด Google Analytics 4 (`NEXT_PUBLIC_GA_MEASUREMENT_ID`) **เฉพาะเมื่อผู้ใช้กดยินยอมหมวด `analytics: true`** เท่านั้น (ไม่ฉีดสคริปต์ก่อนได้รับความยินยอม) และมีปุ่ม `ตั้งค่าคุกกี้ PDPA` ใน Footer | ตั้งค่า `NEXT_PUBLIC_GA_MEASUREMENT_ID` ใน Environment Production และตรวจเช็ก Real-time Report หลังทดสอบกดยินยอมคุกกี้ |
| 8 | **Health Check & Uptime Alerting** | มี Endpoint `GET /api/health` (`Cache-Control: no-store`) ตรวจสอบ PostgreSQL (`SELECT 1 AS ok`) และความพร้อมของ `KYC_AES_KEY` / `KYC_HMAC_PEPPER` (`assertKycCryptoConfig()`) คืนค่า strictly `{ "status": "ok" }` (`200`) หรือ `{ "status": "fail" }` (`503`) โดยไม่เปิดเผยข้อมูล DB, version, uptime หรือ env | ผูก Uptime Monitor (เช่น Better Stack / UptimeRobot / Cloud Monitoring) ยิง `GET /api/health` ทุก 1–5 นาที และแจ้งเตือนเมื่อ HTTP != 200 |
| 9 | **LINE / Google OAuth Feature Flag** | ปิดการใช้งานปุ่มและ Endpoint OAuth ใน Production โดยตั้งค่าเริ่มต้น `ENABLE_OAUTH_LOGIN=false` และ `NEXT_PUBLIC_ENABLE_OAUTH_LOGIN=false` (คืน `403` ที่ `/api/auth/oauth/*` และซ่อนปุ่มบน `/account`) | เปิดใช้งานเป็น `true` เฉพาะเมื่อตั้งค่า Callback URL และทดสอบการเข้าสู่ระบบ LINE / Google OAuth จริงบน Production สำเร็จแล้ว |

---

## Live Small-Amount Payment Gateway Test Protocol (ก่อนเปิดขายจริง)

หลัง Deploy บนโดเมน Production ให้ทดสอบการชำระเงินจริงด้วยยอดเงินขนาดเล็ก (เช่น **฿10–฿20** หรือยอดขั้นต่ำที่ Gateway กำหนด) และยกเลิก/คืนเงิน (Void/Refund) หลังตรวจสอบครบ:

1. **PromptPay QR**
   - สร้างคำสั่งซื้อทดสอบและสแกน PromptPay QR จากบัญชีรับเงินจริงที่ตั้งค่าใน `/admin/settings`
   - ตรวจสอบยอดโอน, อัปโหลดสลิป (WebP compression), และทดสอบการอนุมัติสลิปโดยแอดมิน (`payments.verify`)
   - ตรวจสอบสถานะคำสั่งซื้อเปลี่ยนเป็น `paid` และบันทึก Audit Log ครบถ้วน
2. **บัตรเครดิต / เดบิต (Credit/Debit Card)**
   - ทดสอบชำระเงินผ่าน Payment Gateway จริง (3DS / OTP) ด้วยบัตรทดสอบหรือยอดจริงขนาดเล็ก
   - ตรวจสอบ Webhook / Callback ยืนยันสถานะสำเร็จและไม่มีการบันทึกเลขบัตรเต็มในระบบ
3. **ผ่อนชำระ 0% (0% Installment)**
   - ทดสอบรายการที่มีสิทธิ์ผ่อนชำระ 0% (ตามเงื่อนไขธนาคารและยอดขั้นต่ำของ Gateway)
   - ตรวจสอบการแสดงผลจำนวนงวด ยอดต่อเดือน และสถานะรายการหลังชำระเงินสำเร็จ
4. **ปิดรอบทดสอบ**
   - ดำเนินการ Refund / Void รายการทดสอบผ่าน Dashboard ของ Payment Gateway และบันทึกหลักฐานการทดสอบไว้ในแฟ้มบัญชี

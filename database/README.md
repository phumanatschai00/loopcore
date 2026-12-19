# `database/` — โครงสร้างฐานข้อมูล PostgreSQL และลำดับ Migrations

ระบบใช้ **PostgreSQL** เชื่อมต่อตรงผ่าน `pg` (ใน `src/lib/db.ts`) โดยไม่มี ORM เพื่อให้ควบคุม Transaction, Parameterized Queries และ Column-level Security ได้เต็มที่

---

## 1. ไฟล์หลักของฐานข้อมูล (เรียงตามลำดับการรัน)
| ลำดับ | ไฟล์ | หน้าที่ |
|---:|---|---|
| 1 | `database/schema.sql` | สร้างตารางหลักทั้งหมด (`users`, `products`, `product_images`, `orders`, `order_items`, `trade_ins`, `repairs`, `warranties`, `coupons`, `audit_logs`, `pdpa_consents`, `store_settings`, ฯลฯ) |
| 2 | `database/seed.mjs` | เติมข้อมูลเริ่มต้น (บัญชีพนักงานทดสอบ, หมวดหมู่, สินค้าตัวอย่าง, คูปอง, ราคากลาง Trade-in) |
| 3 | `database/migrations/001..013` | สคริปต์อัปเดตโครงสร้างและข้อมูลแบบเรียงลำดับ (ดูตารางด้านล่าง) |
| 4 | `database/supabase_rls.sql` | ตั้งค่า Row-Level Security (RLS) และ `REVOKE SELECT ON trade_ins` + `GRANT SELECT` เฉพาะคอลัมน์ที่ไม่ใช่ข้อมูล KYC ลับสำหรับ `anon`/`authenticated` (กรณี Deploy บน Supabase) |

## 2. ลำดับ Migrations ทั้งหมด (`database/migrations/`)
| ไฟล์ | สาระสำคัญ |
|---|---|
| `001_v3_phase2_schema.sql` | ขยาย schema รองรับมาตรฐาน LOOPCORE v3 |
| `002_v3_phase2_data_cleanup.sql` | ล้างข้อมูลตัวอย่างเก่าและจัดระเบียบสินค้า |
| `003_v3_phase5_auth_checkout.sql` | รองรับตาราง/คอลัมน์ Auth, Checkout 3 ขั้น และคูปอง |
| `004_v3_phase6_pc_builder.sql` | เพิ่มข้อมูลสเปคสำหรับ Smart PC Builder |
| `005_v3_phase7_8_tradein_tracking.sql` | เพิ่มตาราง/คอลัมน์สำหรับ Trade-in และ Tracking Center |
| `006_v3_phase9_rbac_qc.sql` | เพิ่มโครงสร้างสิทธิ์ RBAC 6 ระดับและคิว QC Lab 32 จุด |
| `007_v3_phase5b_real_photos.sql` | รองรับ `is_actual_photo` และคำอธิบายตำแหน่งตำหนิ |
| `008_v3_pricing_compliance_orders_policy.sql` | นโยบายราคา, ผ่อนชำระ และบันทึกการยอมรับตำหนิ Clearance ในคำสั่งซื้อ |
| `009_v3_kyc_aes_gcm_hmac.sql` (+ `.down.sql`) | ยกเลิก `kyc_national_id_hash`, เพิ่ม `kyc_national_id_encrypted`, `kyc_national_id_hmac`, `kyc_crypto_status` (มีสคริปต์ rollback `.down.sql`) |
| `010_v3_rbac_kyc_payments_permissions.sql` | เพิ่ม permission ละเอียด (`kyc.view`, `kyc.reveal`, `payments.verify`) |
| `011_v3_serial_photos_and_pdpa_retention.sql` | ผูกรูปถ่ายราย Serial และตั้งค่า PDPA Temporary Retention Hold |
| `012_v3_official_product_content.sql` | เพิ่ม `official_url`, `rich_overview` JSONB และอัปเดตสินค้ามือหนึ่ง 19 SKUs |
| `013_v3_used_lab_photos.sql` | อัปเดตรูป 4:3 ESD Lab สำหรับสินค้ามือสอง & Clearance 11 SKUs (`is_actual_photo = FALSE`) |

---

## 3. กฎการเขียน Migration ใหม่ (`014+`)
1. ตั้งชื่อไฟล์ต่อจาก `013` เช่น `database/migrations/014_<description>.sql`
2. เขียน SQL แบบ **Idempotent** (`IF NOT EXISTS`, `ON CONFLICT`) เพื่อให้รันซ้ำได้ปลอดภัย
3. CI ใน [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) จะรันไฟล์ `.sql` ทุกไฟล์ใน `database/migrations/` (ยกเว้น `*.down.sql`) ด้วย `psql -v ON_ERROR_STOP=1` เรียงตามชื่อไฟล์โดยอัตโนมัติ

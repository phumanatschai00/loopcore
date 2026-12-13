# คู่มือการจัดการคีย์ความปลอดภัย KYC และการสำรองข้อมูล (LOOPCORE)

เอกสารนี้กำหนดมาตรฐานการสร้าง เก็บรักษา สำรอง และหมุนเวียนคีย์เข้ารหัสสำหรับข้อมูลบัตรประชาชน (KYC) ในระบบ Trade-in ของ LOOPCORE รวมถึงนโยบายการสำรองฐานข้อมูลหลักสำหรับ Production

---

## 1. การสร้างคีย์ Production แยกจาก Dev / Staging

- **ห้ามใช้คีย์เดียวกับ Dev หรือ Staging ใน Production เด็ดขาด**
- `KYC_AES_KEY` และ `KYC_HMAC_PEPPER` ต้องเป็นคีย์ขนาด **32 bytes (256-bit)** เข้ารหัสแบบ Base64 และ **ต้องเป็นคนละค่ากัน**
- คำสั่งสร้างคีย์ที่ปลอดภัย:

```bash
# สร้าง KYC_AES_KEY สำหรับ Production
openssl rand -base64 32

# สร้าง KYC_HMAC_PEPPER สำหรับ Production (ต้องไม่ซ้ำกับ AES key)
openssl rand -base64 32
```

- ระบบตรวจสอบความถูกต้องของคีย์ตอนเริ่มต้น (`src/instrumentation.ts`) หากคีย์หายไปหรือความยาวไม่เท่ากับ 32 bytes:
  - ระบบจะบันทึก error ชัดเจนใน Server Log (`[KYC_CRYPTO_STARTUP_ERROR]`)
  - **ปิดเฉพาะ Endpoint ที่เกี่ยวข้องกับ KYC** (คืนค่า HTTP `503 Service Unavailable`)
  - หน้าร้านส่วนอื่นและการ `npm run build` ยังคงทำงานได้ตามปกติ (Fail-Closed เฉพาะส่วน KYC)

---

## 2. ที่เก็บสำรองคีย์ (Key Custody & Backup)

1. **Runtime Environment (Production):** เก็บใน Secret Manager ของผู้ให้บริการ Hosting (เช่น Vercel / Railway / AWS Secrets Manager / Doppler) โดยจำกัดสิทธิ์อ่านเฉพาะ Production Runtime
2. **ที่เก็บสำรองออฟไลน์:** สำรองสำเนาคีย์ไว้ใน Enterprise Password Vault แบบเข้ารหัส (เช่น 1Password / Bitwarden Vault ขององค์กร) พร้อมสิทธิ์เข้าถึงแบบ Dual-Control (Super Admin + เจ้าของกิจการ)
3. **ห้ามเก็บคีย์ไว้ใน Git, Docker Image หรือโฟลเดอร์เดียวกับไฟล์ Backup ฐานข้อมูล** หากผู้โจมตีได้ทั้งไฟล์ฐานข้อมูลและคีย์พร้อมกัน การเข้ารหัสจะไร้ผลทันที

---

## 3. ข้อห้ามเปลี่ยน `KYC_HMAC_PEPPER`

- **ห้ามเปลี่ยนค่า `KYC_HMAC_PEPPER` หลังจากเปิดใช้งานจริงแล้ว**
- เหตุผล: คอลัมน์ `trade_ins.kyc_national_id_hmac` ใช้เป็น Blind Index ด้วยสูตร:
  `HMAC-SHA256(KYC_HMAC_PEPPER, SHA256(normalized_13_digits))`
- หากเปลี่ยน `KYC_HMAC_PEPPER`:
  1. ระบบจะไม่สามารถตรวจจับเลขบัตรประชาชนซ้ำข้ามคำขอเดิมได้อีกต่อไป
  2. คำขอเก่าที่เป็น `legacy_hmac_only` จะไม่สามารถเทียบยืนยันตัวตนหน้างานเพื่ออัปเกรดเป็น `aes_gcm_v1` ได้

---

## 4. ขั้นตอนหมุนคีย์ AES-256-GCM (`v1 -> v2`)

การหมุนคีย์เข้ารหัสเลขบัตรประชาชน (`kyc_national_id_encrypted`) ทำได้โดยไม่กระทบผู้ใช้งาน (Zero-Downtime) ดังนี้:

1. **สร้างคีย์ใหม่ (`v2`):** รัน `openssl rand -base64 32` แล้วตั้งค่า `KYC_AES_KEY_V2` ใน Secret Manager โดย **ยังคง `KYC_AES_KEY` (`v1`) ไว้ชั่วคราว**
2. **เปิดโหมด Dual-Key Read / V2 Write:**
   - เมื่อถอดรหัส ให้อ่าน prefix ของ envelope (`v1:...` ใช้ `KYC_AES_KEY`, `v2:...` ใช้ `KYC_AES_KEY_V2`) พร้อมผูก `AAD = trade_in.id` เสมอ
   - เมื่อเข้ารหัสรายการใหม่ ให้ใช้ `KYC_AES_KEY_V2` และเขียน prefix `v2:<iv>:<tag>:<ciphertext>`
3. **รันสคริปต์ Re-encrypt แบบ Batch:**
   - ดึงแถวที่ `kyc_crypto_status = 'aes_gcm_v1'` และ `kyc_national_id_encrypted LIKE 'v1:%'`
   - ถอดรหัสด้วย `v1` (AAD = `id`) แล้วเข้ารหัสใหม่ด้วย `v2` (AAD = `id`) และบันทึกกลับใน Transaction พร้อมอัปเดตสถานะเป็น `aes_gcm_v2`
4. **ตรวจสอบและปลดคีย์ `v1`:**
   - ตรวจสอบใน PostgreSQL ว่า `SELECT COUNT(*) FROM trade_ins WHERE kyc_national_id_encrypted LIKE 'v1:%'` เท่ากับ `0`
   - ย้าย `KYC_AES_KEY` ให้ชี้ไปที่คีย์ `v2` และถอดคีย์ `v1` ออกจาก Runtime (เก็บไว้เฉพาะใน Vault ตามรอบ Retention)

---

## 5. นโยบายการสำรองฐานข้อมูล (`pg_dump` เป็นหลัก)

- **Backup หลักของระบบ Production คือ `pg_dump` (PostgreSQL Native Logical Backup)** เช่น:

```bash
pg_dump -Fc --no-owner --no-privileges "$DATABASE_URL" -f "loopcore-prod-$(date +%F).dump"
```

- ควรตั้งเวลา `pg_dump` อัตโนมัติรายวันและเข้ารหัสไฟล์ `.dump` ก่อนเก็บลง Object Storage นอกเครื่อง
- **สำหรับ `/api/admin/backup`:**
  - เป็นเครื่องมือส่งออก **JSON Snapshot เสริม** เฉพาะกรณีฉุกเฉินเท่านั้น
  - อนุญาตเฉพาะบทบาท **`super_admin`** เท่านั้น (บทบาทอื่นได้ HTTP `403`)
  - ส่งออก `kyc_national_id_encrypted` เพื่อการกู้คืนได้เฉพาะ `super_admin` และ **ไม่ส่งออก `kyc_national_id_hmac` เด็ดขาด**
  - บันทึกเหตุการณ์ลง `audit_logs` (`DATABASE_BACKUP_EXPORTED`) พร้อม IP และ User-Agent ทุกครั้ง

---

## 6. สถาปัตยกรรมการเชื่อมต่อฐานข้อมูล (Direct PostgreSQL + RLS Defense-in-Depth)

- **Production Runtime ใช้ Direct PostgreSQL Connection ผ่าน Server-Side `pg` Pool (`src/lib/db.ts`)** โดยแอปพลิเคชัน Next.js API Routes เป็นผู้บังคับใช้สิทธิ์ RBAC (`src/lib/rbac.ts`), Signed URL (`src/lib/kyc-photo-url.ts`), และการเข้ารหัส/ถอดรหัส KYC (`src/lib/kyc-crypto.ts`) ก่อนเข้าถึงข้อมูลทุกครั้ง
- ไฟล์ [`database/supabase_rls.sql`](../database/supabase_rls.sql) ทำหน้าที่เป็นชั้นป้องกันเชิงลึก (**Defense-in-Depth**) สำหรับกรณีที่ฐานข้อมูลเปิดใช้งานผ่าน Supabase PostgREST หรือบทบาท `anon` / `authenticated` โดยจำกัดสิทธิ์ `trade_ins` เฉพาะเจ้าของรายการหรือบทบาทที่ได้รับอนุญาต (`super_admin`, `admin`, `sales`) และจำกัดสิทธิ์ระดับคอลัมน์ (`GRANT SELECT` เฉพาะคอลัมน์ที่ไม่ใช่ข้อมูล KYC และไม่อนุญาต `INSERT`/`UPDATE` บนคอลัมน์ KYC)

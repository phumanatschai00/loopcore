# `scripts/` — สคริปต์ทดสอบ QA, Static Export และ Ops (22 ไฟล์)

โฟลเดอร์นี้รวมสคริปต์ Node.js (`.mjs`) สำหรับตรวจสอบความถูกต้องทั้งระบบ การเตรียม Static Export และการดูแลข้อมูลก่อนเปิดใช้งานจริง เรียงตามความสำคัญดังนี้:

---

## 1. สคริปต์ปฏิบัติการและจัดการข้อมูล (Ops, Migration & Hygiene)
| ไฟล์ | คำอธิบาย |
|---|---|
| `purge-test-data.mjs` | ล้างข้อมูลทดสอบ (`TI-TEST-` และแถวทดสอบ) ออกจากฐานข้อมูลและไฟล์กำพร้าใน `storage/uploads` — **ค่าเริ่มต้นเป็น dry-run** (ต้องใส่ `--confirm` เพื่อลบจริง และปฏิเสธการรันถ้า `NODE_ENV=production` หรือ DB ไม่ใช่ localhost) |
| `purge-expired-pdpa-files.mjs` | ตรวจและลบไฟล์ KYC/สลิปที่หมดอายุตามนโยบาย PDPA — ปัจจุบันติด **Retention Hold (`[PDPA_RETENTION_HOLD]`)** จนกว่าจะปลดล็อก `auto_delete_enabled` |
| `run-migration-009-kyc.mjs` | สคริปต์ช่วยรัน Migration 009 (สำรองตาราง `trade_ins`, เข้ารหัส/สร้าง HMAC Blind Index และรันใน transaction) |

## 2. Static Export & Performance (CI/CD & CWV)
| ไฟล์ | คำอธิบาย |
|---|---|
| `prepare-static-export.mjs` | ดึงข้อมูลจาก PostgreSQL มาสร้าง `public/demo-api.json` และแพตช์ซอร์สโค้ดชั่วคราวใน CI เพื่อให้ `STATIC_EXPORT=true npm run build` ขึ้น GitHub Pages ได้สมบูรณ์ |
| `measure-cwv-prod.mjs` | วัด Core Web Vitals (`LCP`, `CLS`, `INP`) บน Production Build (เป้าหมาย `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`) |

## 3. สคริปต์ตรวจความปลอดภัย, ราคา และความพร้อมก่อนเปิดร้าน (Critical Verifiers)
| ไฟล์ | ขอบเขตที่ตรวจสอบ |
|---|---|
| `verify-kyc-crypto.mjs` | ทดสอบ AES-256-GCM roundtrip, tamper tag/AAD fail, fail-closed เมื่อคีย์หาย, HMAC Blind Index, rate limit/audit ของ `reveal-kyc` และสิทธิ์เข้าถึงไฟล์ทุกช่องของตาราง Role x Bucket |
| `verify-pricing-compliance.mjs` | ทดสอบการคำนวณผ่อนชำระแบบสตางค์ (`10000/3`, `10001/6`, `3000/10`), ค่าส่ง Fragile/BKK Express, คูปอง vs ผ่อน 0%, วันจัดส่งตัดรอบ 15:00 น. ข้ามวันหยุด, และชื่อบริการ OS |
| `verify-prelaunch-readiness.mjs` | ตรวจความพร้อมก่อนเปิดขายจริง: ป้ายรูป Lab, `sharp` compression, PDPA Retention Hold, `/api/health`, OAuth feature flag และรูปสินค้า |

## 4. สคริปต์ตรวจการทำงานตามระยะพัฒนา (Functional Phase Verifiers)
| ไฟล์ | ขอบเขตที่ตรวจสอบ |
|---|---|
| `verify-phase0-2.mjs` | ตรวจโครงสร้างฐานข้อมูล, Design Tokens และข้อมูลเริ่มต้น |
| `verify-phase3-4.mjs` | ตรวจคอมโพเนนต์กลางและหน้าร้านหลัก |
| `verify-phase5.mjs` | ตรวจระบบ Auth, ตะกร้า, Checkout 3 ขั้น และคูปอง |
| `verify-phase6.mjs` | ตรวจตรรกะ Smart PC Builder (Compatibility, วัตต์, ขนาดเคส) |
| `verify-phase7-8.mjs` | ตรวจ Trade-in และศูนย์ติดตามสถานะ |
| `verify-phase9.mjs` | ตรวจ Admin Backoffice และสิทธิ์ RBAC 6 ระดับ |
| `verify-phase10.mjs` | ตรวจความครบถ้วนทางกฎหมาย, Checklist และ Overflow |

## 5. สคริปต์ตรวจ UI & Visual Gates (`verify-ui-phase*.mjs`)
| ไฟล์ | ขอบเขตที่ตรวจสอบ |
|---|---|
| `verify-ui-phase1.mjs` | ตรวจ Token Migration (หน้าร้าน & Admin) |
| `verify-ui-phase2.mjs` | ตรวจ Typography 6 ระดับ, Gridlines, `--border-strong` และ Touch Target |
| `verify-ui-phase3.mjs` | ตรวจ Pure CSS Motion, ระยะเวลา <= 180/280ms และ `prefers-reduced-motion` |
| `verify-ui-phase4.mjs` | ตรวจ Accessibility (WCAG 2.2 AA) และ Responsive Bottom-Bar |
| `verify-ui-phase5a.mjs` & `verify-ui-phase5b.mjs` | ตรวจรูปสินค้าฮาร์ดแวร์, คำอธิบายตำหนิ, `next/image` และ SEO Metadata |
| `verify-ui-phase6.mjs` | Full UI QA Gate และ Performance checks |

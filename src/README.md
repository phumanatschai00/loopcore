# `src/` — โครงสร้างซอร์สโค้ดหลักของ LOOPCORE

โฟลเดอร์ `src/` เก็บโค้ดฝั่ง Frontend (App Router + Client Components) และ Backend (API Routes + Business Logic + Cryptography) ทั้งหมดของโปรเจค โดยเรียงลำดับความสำคัญของการทำความเข้าใจจากล่างขึ้นบนดังนี้:

## ลำดับความสำคัญของไฟล์และโฟลเดอร์ใน `src/`

| ลำดับ | เส้นทาง | หน้าที่หลัก | เอกสารประกอบ |
|---:|---|---|---|
| 1 | `src/instrumentation.ts` | ตรวจความพร้อมของ `KYC_AES_KEY` และ `KYC_HMAC_PEPPER` ตอนบูตเซิร์ฟเวอร์ (Fail-Closed เฉพาะ KYC `503`) | — |
| 2 | `src/lib/` | **หัวใจ Business Logic & Security (29 ไฟล์):** DB pool, Auth, RBAC 6 ระดับ, KYC AES-256-GCM, Checkout, PC Compatibility, PDPA | [`src/lib/README.md`](lib/README.md) |
| 3 | `src/app/api/` | **REST API Routes:** Auth/OTP/OAuth, Catalog, Orders, Coupons, Trade-in, Uploads/KYC Signed URL, Admin Backoffice | [`src/app/api/README.md`](app/api/README.md) |
| 4 | `src/app/` | **App Router Pages & Theme:** หน้า Storefront, PC Builder, Checkout, Services, Legal และ Admin 12 โมดูล + `globals.css` | [`src/app/README.md`](app/README.md) |
| 5 | `src/components/` | **UI Components (13 โฟลเดอร์):** Providers, Layout, Brand, Product, PC Builder, Admin และ shadcn/ui | [`src/components/README.md`](components/README.md) |

---

## การไหลของข้อมูล (Request & Data Flow)

```text
Browser / UI (src/app/* + src/components/*)
   │
   ├── [Dynamic Mode] fetch("/api/...") ──▶ Next.js Route Handler (src/app/api/**/route.ts)
   │                                           │
   │                                           ├── Auth & RBAC Check (src/lib/auth.ts, src/lib/rbac.ts)
   │                                           ├── Business Rules & Crypto (src/lib/*)
   │                                           └── Parameterized SQL (src/lib/db.ts -> PostgreSQL)
   │
   └── [Static Demo Mode: STATIC_EXPORT=true]
          └── AppProvider ติดตั้ง src/lib/static-demo-shim.ts
              ดัก fetch("/api/...") แล้วอ่านข้อมูลจาก public/demo-api.json แทน
```

## กฎสำคัญสำหรับนักพัฒนาและ AI Agent
- **ห้ามเชื่อการคำนวณจากฝั่ง Client เพียงอย่างเดียว:** ราคาสุทธิ, คูปอง, ค่าจัดส่ง, ค่างวดผ่อน 0%, น้ำหนัก COD, และการตรวจสิทธิ์ RBAC/KYC ต้องคำนวณและตรวจสอบซ้ำฝั่ง Server (`src/app/api/` + `src/lib/`) ทุกครั้ง
- **รองรับทั้ง Dynamic และ Static Export:** หากเพิ่มหรือแก้ API ใหม่ที่กระทบหน้าสาธารณะ อย่าลืมตรวจสอบผลกระทบต่อ [`scripts/prepare-static-export.mjs`](../scripts/prepare-static-export.mjs) และ [`src/lib/static-demo-shim.ts`](lib/static-demo-shim.ts)

# LOOPCORE – กฎการใช้สกิล (อ่านก่อนเริ่มทุกงาน)

## แหล่งข้อมูลหลักมีที่เดียว
- สี ฟอนต์ และระยะห่าง อยู่ใน `design-system/MASTER.md` เท่านั้น ห้ามสกิลใดสร้างชุดใหม่ทับ
- หน้าที่ต้องต่างจาก MASTER ให้เขียนไว้ใน `design-system/pages/<ชื่อหน้า>.md`

## ค่าที่ล็อกไว้ ห้ามเปลี่ยน
- ธีม: ใช้ Dark เป็นหลัก (เป็นการตัดสินใจของแบรนด์สำหรับกลุ่มเกมเมอร์ ไม่ใช่ anti-pattern)
- สี: พื้นหลัง `#0B1220` / การ์ด `#121A2B` / เส้นขอบ `#1F2A40` / สีเน้น `#FF6A1A` (ใช้กับปุ่มหลักและราคาเท่านั้น)
- ตัวหนังสือบนปุ่มส้มใช้ `#0B1220` ห้ามใช้สีขาว (ขาวบนส้มได้ contrast ประมาณ 2.9:1 ไม่ผ่าน)
- ฟอนต์: `IBM Plex Sans Thai` (400/600) ผ่าน `next/font` + `JetBrains Mono` สำหรับตัวเลขสเปกและผลเทสต์
- Stack: Next.js (App Router) + Tailwind CSS v4 (`@theme inline` + `:root` ใน `src/app/globals.css`)
- ขนาดจอที่ใช้ทดสอบ: `375 / 390 / 768 / 1024 / 1280 / 1440`

## ถ้ากฎขัดกัน ให้ทำตามลำดับนี้
1. ความถูกต้องของข้อมูลและกฎหมาย (รูปจริง, เกรด, ข้อมูลติดต่อจริง, PDPA)
2. การเข้าถึงตามมาตรฐาน WCAG 2.2 AA
3. ประสิทธิภาพ: `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`
4. `ui-ux-pro-max`
5. `taste-skill` (`design-taste-frontend`)
6. `design-motion-principles`

## `taste-skill`
- ประเภทธุรกิจ: `product` ห้ามเลือก `gaming` หรือ `tech`
- ห้ามใช้ WebGL, Shader, 3D และ Scroll Scene
- ข้ามชุดสี ฟอนต์ และเลย์เอาต์ Hero ที่ `start.mjs` หรือ `deal.mjs` สุ่มให้
- จัดองค์ประกอบได้เฉพาะ: หน้าแรก (`/`), หน้ามาตรฐาน LOOP Certified (`/certified`), หน้าแนะนำ Trade-in (`/trade-in`)
- ไม่ใช้กฎ "1 Section ต่อ 1 หน้าจอ" กับหน้ารายการ (`/shop`), หน้าสินค้า (`/product/[slug]`), ตะกร้า (`/cart`, `/checkout`), `PC Builder` (`/pc-builder`) และหลังบ้าน (`/admin/*`)
- ใช้ `gate.mjs` ตรวจได้ทุกหน้า
- รูปจากคลังภาพใช้ได้เฉพาะ Hero และแบนเนอร์ ห้ามใช้กับสินค้า LOOP Certified
- ยกเว้นกฎ "no captions": รูปตำหนิของสินค้ามือสองต้องมีป้ายบอกตำแหน่ง

## `design-motion-principles`
- ใช้ Pure CSS เท่านั้น ห้ามติดตั้ง Framer Motion
- ถ้าสกิลแนะนำ `AnimatePresence` ให้ใช้ CSS (`@starting-style` / View Transitions) แทน และถ้าเบราว์เซอร์ไม่รองรับให้แสดงผลทันที
- หน้าร้านใช้แนวคิด Jakub ไม่เกิน `280ms` / Checkout, PC Builder และหลังบ้านใช้แนวคิด Emil ไม่เกิน `180ms` / ไม่ใช้แนวคิด Jhey
- Hero Entrance ได้ 1 ครั้งเฉพาะหน้าแรก (`/`) หน้าอื่นห้ามมีแอนิเมชันตอนโหลด
- ห้ามใช้: `transition-all`, `blur()`, `infinite pulse`, `scale(0)` และ `ease` เปล่า
- ข้อยกเว้น: Skeleton ตอนโหลดใช้ shimmer ได้ แต่ต้องหยุดเมื่อโหลดเสร็จ และต้องปิดเมื่อผู้ใช้เปิด `prefers-reduced-motion`

## `ui-ux-pro-max`
- เป็นเจ้าของ `MASTER.md` และเช็กลิสต์ก่อนส่งงาน
- ป้ายเกรดและสถานะต้องมีตัวหนังสือเสมอ (เช่น `"เกรด A"`) ห้ามสื่อความหมายด้วยสีอย่างเดียว
- ไอคอนใช้ SVG (Lucide) ห้ามใช้อีโมจิหรือสัญลักษณ์ `✓` `✗` แทนไอคอน
- ตรวจ contrast ในธีม Dark ด้วย ไม่ใช่แค่ธีมสว่าง

---

## กฎเพิ่มเติมที่ล็อกไว้สำหรับ LOOPCORE (Tokens, shadcn, Tailwind v4 & WebGL)

### 1. โครงสร้าง Token แบบ shadcn ใน `src/app/globals.css`
- **สีส้มหลัก (`#FF6A1A`)**: อยู่ใน `--primary: #FF6A1A` และ `--ring: #FF6A1A` เท่านั้น
- **ตัวหนังสือบนปุ่มหลัก**: `--primary-foreground: #0B1220` (ห้ามใช้ `#FFFFFF`)
- **สี Hover พื้นจาง (`--accent`)**: ใช้เป็นสีพื้นจางตอน hover เช่น `#1F2A40` (`--accent: #1F2A40`, `--accent-foreground: #E6EAF2`) — **ไม่ใช่สีส้ม** (ใน `src/` เดิมที่ใช้ `--accent` / `text-accent` / `bg-accent` สำหรับปุ่มส้มหรือราคาต้องย้ายไปใช้ `--primary` / `text-primary` / `bg-primary` ใน Phase 1)
- **ขอบองค์ประกอบโต้ตอบ (WCAG 1.4.11 ≥ 3:1)**:
  - `--border-strong: #64748B` ใช้กับช่องกรอก (`input`, `textarea`, `select`), ช่องติ๊ก (`checkbox`, `radio`), และตัวเลือก/สวิตช์โต้ตอบทุกจุด
  - `--border: #1F2A40` ใช้กับขอบการ์ด, เส้นแบ่ง และคอนเทนเนอร์ตกแต่งเท่านั้น
- **สีเขียว (`--grade-a: #3FA66B`)**: ใช้ได้ **เฉพาะป้ายเกรด A / QC Certified** เท่านั้น ห้ามใช้เป็นสีหลักของแบรนด์หรือสีปุ่ม CTA หลัก

### 2. ค่าที่ `ui-ux-pro-max` แนะนำแต่ **ห้ามใช้** ใน LOOPCORE
- **ห้ามใช้** Primary `#059669`
- **ห้ามใช้** ฟอนต์ `Rubik` / `Nunito Sans`
- **ห้ามใช้** สไตล์ `"Vibrant & Block-based"`
- **สไตล์ที่ล็อกของ LOOPCORE:** **"เข้ม เรียบ เน้นข้อมูลแบบห้องแล็บ" (Dark, Restrained, Lab-Precision Data-First)**

### 3. กฎสำหรับไฟล์ shadcn (`src/components/ui/`) และ `tw-animate-css`
- ทุกไฟล์ใน `src/components/ui/` ต้องปฏิบัติตามกฎเดียวกับทั้งระบบ: **ห้ามใช้ `transition-all`**, **ห้ามใช้ `backdrop-blur`**, **ห้ามใช้ `infinite pulse`**
- อนุญาตให้ใช้ `tw-animate-css` ได้ แต่ระยะเวลาต้องไม่เกิน **`180ms`** (Checkout, PC Builder, Admin) หรือ **`280ms`** (Storefront) และ **ห้าม zoom จาก `scale(0)`** (ต่ำสุดที่อนุญาตคือ `scale(0.94)`)

### 4. Tailwind v4 Cursor Rule & WebGL Ban
- **Tailwind v4 (`@layer base`)**: ทุกองค์ประกอบที่กดได้ (`button`, `[role="button"]`, `a[href]`, `select`, `summary`, `[type="checkbox"]`, `[type="radio"]`) ต้องเป็น `cursor-pointer` (เพิ่มใน `@layer base` ใน `src/app/globals.css` ตอนทำ Phase 1; ยกเว้น `:disabled` ใช้ `cursor-not-allowed`)
- **ห้ามใช้ WebGL ทุกกรณี**: ห้ามใช้ WebGL, Three.js, Canvas 3D, Shader หรือ Scroll Scene รวมถึงการ render สินค้า 3D ทุกประเภท

---

## ตารางอ้างอิง Design Tokens (Source of Truth)

| CSS Token | ค่าที่ล็อก (Hex) | การใช้งานที่อนุญาต |
|---|---|---|
| `--bg` / `--background` | `#0B1220` | พื้นหลังหลักทั้งหน้า (Storefront + Admin) |
| `--surface` / `--card` | `#121A2B` | พื้นหลังการ์ด / แผงข้อมูล |
| `--surface-elevated` / `--popover` | `#172238` | ดรอปดาวน์, โมดอล, การ์ดซ้อนชั้นบน |
| `--primary` / `--ring` | `#FF6A1A` | ปุ่ม CTA หลัก, ราคา, Focus ring (1 จุดเด่นต่อส่วน) |
| `--primary-foreground` | `#0B1220` | ตัวหนังสือบนปุ่ม `--primary` เท่านั้น |
| `--accent` | `#1F2A40` | สีพื้นจางตอน hover / active state ของเมนูและรายการ |
| `--accent-foreground` | `#E6EAF2` | ตัวหนังสือบนพื้น `--accent` |
| `--border` | `#1F2A40` | ขอบการ์ดและเส้นแบ่งตกแต่ง |
| `--border-strong` | `#64748B` | ขอบช่องกรอก, checkbox, select, ตัวเลือก (WCAG 1.4.11 ≥ 3:1) |
| `--text` / `--foreground` | `#E6EAF2` | ข้อความหลัก (contrast > 13:1 บน `#0B1220`) |
| `--text-muted` / `--muted-foreground` | `#9AA4B8` | ข้อความรอง/คำอธิบาย (ตรวจ contrast AA ≥ 4.5:1) |
| `--grade-a` | `#3FA66B` | ป้ายเกรด A / LOOP Certified เท่านั้น |
| `--grade-b` | `#3B82C4` | ป้ายเกรด B / ข้อมูลสถานะ |
| `--grade-c` | `#C9962B` | ป้ายเกรด C / คำเตือน |
| `--clearance` | `#6B7280` | ป้าย Clearance |
| `--danger` / `--destructive` | `#E5484D` | ข้อผิดพลาด / แจ้งเตือนวิกฤต |

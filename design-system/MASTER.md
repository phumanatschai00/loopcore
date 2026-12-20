# LOOPCORE – กฎการใช้สกิล (อ่านก่อนเริ่มทุกงาน)

## แหล่งข้อมูลหลักมีที่เดียว (Single Source of Truth)
- **`src/app/globals.css` คือ Single Source of Truth สำหรับ CSS Custom Properties / Design Tokens** (**Obsidian Monochrome + QC Green**) — ตารางใน `design-system/MASTER.md` ถูก sync ให้ตรงกับ `src/app/globals.css` ทุกค่า ห้ามสกิลใดสร้างชุดสีใหม่ทับ
- หน้าที่ต้องต่างจาก MASTER ให้เขียนไว้ใน `design-system/pages/<ชื่อหน้า>.md`

## ค่าที่ล็อกไว้ ห้ามเปลี่ยน
- ธีม: ใช้ Dark เป็นหลัก (**Obsidian Monochrome + QC Green**)
- สีหลักจาก `src/app/globals.css`: พื้นหลัง `--bg: #07080A` / การ์ด `--surface: #111318` / ยกชั้น `--surface-elevated: #181B22` / เส้นขอบ `--border: #232732` / เส้นขอบองค์ประกอบโต้ตอบ `--border-strong: #6B7280` / ปุ่มหลักและราคา `--primary: #F4F6F8` / Focus ring & QC Green `--ring: #22C55E`
- ตัวหนังสือบนปุ่มหลัก (`--primary: #F4F6F8`) ใช้ `--primary-foreground: #07080A`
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
- **ปุ่มหลักและราคา (`--primary` / `--price`)**: `--primary: #F4F6F8`, `--primary-hover: #DDE2E9`, `--price: var(--primary)`
- **ตัวหนังสือบนปุ่มหลัก**: `--primary-foreground: #07080A`
- **Focus Ring & QC Green**: `--ring: #22C55E` (ใช้สำหรับ focus-visible ring และสถานะผ่าน QC / เกรด A)
- **สี Hover พื้นจาง (`--accent`)**: ใช้เป็นสีพื้นจางตอน hover เช่น `--accent: #1E222B`, `--accent-hover: #292E3A`, `--accent-foreground: #F4F6F8`
- **ขอบองค์ประกอบโต้ตอบ (WCAG 1.4.11 ≥ 3:1)**:
  - `--border-strong: #6B7280` (และ alias `--input: var(--border-strong)`) ใช้กับช่องกรอก (`input`, `textarea`, `select`), ช่องติ๊ก (`checkbox`, `radio`), และตัวเลือก/สวิตช์โต้ตอบทุกจุด
  - `--border: #232732` ใช้กับขอบการ์ด, เส้นแบ่ง และคอนเทนเนอร์ตกแต่งเท่านั้น
- **สีสถานะ 3 ระดับ (`--grade-a` / `--grade-b` / `--grade-c` / `--clearance` / `--danger`)**: ใช้สำหรับ **Badges & Alerts เท่านั้น** (`-text` ทุกตัวมี contrast ≥ 4.5:1 AA บน `#07080A` และ `#111318`)

### 2. ค่าที่ `ui-ux-pro-max` แนะนำแต่ **ห้ามใช้** ใน LOOPCORE
- **ห้ามใช้** Primary `#059669`
- **ห้ามใช้** ฟอนต์ `Rubik` / `Nunito Sans`
- **ห้ามใช้** สไตล์ `"Vibrant & Block-based"`
- **ห้ามย้อนกลับไปใช้** ชุดสี Navy/Orange รุ่นเก่า
- **สไตล์ที่ล็อกของ LOOPCORE:** **"Obsidian Monochrome + QC Green — เข้ม เรียบ เน้นข้อมูลแบบห้องแล็บ" (Dark, Restrained, Lab-Precision Data-First)**

### 3. กฎสำหรับไฟล์ shadcn (`src/components/ui/`) และ `tw-animate-css`
- ทุกไฟล์ใน `src/components/ui/` ต้องปฏิบัติตามกฎเดียวกับทั้งระบบ: **ห้ามใช้ `transition-all`**, **ห้ามใช้ `backdrop-blur`**, **ห้ามใช้ `infinite pulse`**
- อนุญาตให้ใช้ `tw-animate-css` ได้ แต่ระยะเวลาต้องไม่เกิน **`180ms`** (Checkout, PC Builder, Admin) หรือ **`280ms`** (Storefront) และ **ห้าม zoom จาก `scale(0)`** (ต่ำสุดที่อนุญาตคือ `scale(0.94)`)

### 4. Tailwind v4 Cursor Rule & WebGL Ban
- **Tailwind v4 (`@layer base`)**: ทุกองค์ประกอบที่กดได้ (`button`, `[role="button"]`, `a[href]`, `select`, `summary`, `[type="checkbox"]`, `[type="radio"]`) ต้องเป็น `cursor-pointer` (ยกเว้น `:disabled` ใช้ `cursor-not-allowed`)
- **ห้ามใช้ WebGL ทุกกรณี**: ห้ามใช้ WebGL, Three.js, Canvas 3D, Shader หรือ Scroll Scene รวมถึงการ render สินค้า 3D ทุกประเภท

---

## ตารางอ้างอิง Design Tokens (ตรงกับ `src/app/globals.css`)

| CSS Token | ค่าที่ล็อก | การใช้งานที่อนุญาต |
|---|---|---|
| `--bg` / `--background` | `#07080A` | พื้นหลังหลักทั้งหน้า (Storefront + Admin) |
| `--surface` / `--card` / `--muted` | `#111318` | พื้นหลังการ์ด / แผงข้อมูล |
| `--surface-elevated` / `--popover` / `--secondary` | `#181B22` | ดรอปดาวน์, โมดอล, การ์ดซ้อนชั้นบน |
| `--border` | `#232732` | ขอบการ์ดและเส้นแบ่งตกแต่ง |
| `--border-strong` / `--input` | `#6B7280` | ขอบช่องกรอก, checkbox, select, ตัวเลือก (WCAG 1.4.11 ≥ 3:1) |
| `--text` / `--foreground` / `--card-foreground` / `--popover-foreground` / `--secondary-foreground` | `#F4F6F8` | ข้อความหลักบนพื้นเข้ม |
| `--text-muted` / `--muted-foreground` | `#9CA3AF` | ข้อความรอง/คำอธิบาย (contrast AA ≥ 4.5:1) |
| `--accent` | `#1E222B` | สีพื้นจางตอน hover / active state ของเมนูและรายการ |
| `--accent-hover` | `#292E3A` | สีพื้นตอน hover ชั้นเข้มขึ้น |
| `--accent-foreground` | `#F4F6F8` | ตัวหนังสือบนพื้น `--accent` |
| `--primary` / `--price` | `#F4F6F8` | ปุ่ม CTA หลัก และราคา |
| `--primary-hover` | `#DDE2E9` | สีปุ่ม CTA หลักตอน hover |
| `--primary-foreground` | `#07080A` | ตัวหนังสือบนปุ่ม `--primary` เท่านั้น |
| `--ring` | `#22C55E` | Focus ring (`focus-visible`) และ QC Green accent |
| `--grade-a` / `--grade-a-text` / `--grade-a-bg` | `#22C55E` / `#4ADE80` / `rgba(34, 197, 94, 0.14)` | ป้ายเกรด A / LOOP Certified (Badges & Alerts เท่านั้น) |
| `--grade-b` / `--grade-b-text` / `--grade-b-bg` | `#3B82F6` / `#7CC0FF` / `rgba(59, 130, 246, 0.14)` | ป้ายเกรด B / ข้อมูลสถานะ |
| `--grade-c` / `--grade-c-text` / `--grade-c-bg` | `#D4A12A` / `#F2C964` / `rgba(212, 161, 42, 0.14)` | ป้ายเกรด C / คำเตือน |
| `--clearance` / `--clearance-text` / `--clearance-bg` | `#6B7280` / `#C4C9D4` / `rgba(107, 114, 128, 0.16)` | ป้าย Clearance |
| `--danger` / `--destructive` / `--danger-text` / `--danger-bg` | `#EF4444` / `var(--danger)` / `#FF8589` / `rgba(239, 68, 68, 0.14)` | ข้อผิดพลาด / แจ้งเตือนวิกฤต |

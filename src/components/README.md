# `src/components/` — UI Components (13 โฟลเดอร์)

คอมโพเนนต์ทั้งหมดสร้างบน **React 19 + Tailwind CSS v4 + shadcn/ui + Lucide SVG** ภายใต้ธีม **Obsidian Monochrome + QC Green** (ยึดโทเค็นสีจาก `src/app/globals.css`) โดยเรียงจาก **สำคัญที่สุด (โครงสร้างหลัก)** ไปยัง **คอมโพเนนต์เฉพาะหน้าและ UI primitives** ดังนี้:

---

## 1. โครงสร้างหลัก, Layout และแบรนด์ (ใช้ร่วมกันทั้งเว็บ)
| โฟลเดอร์ | ไฟล์สำคัญ | หน้าที่ |
|---|---|---|
| `providers/` | `AppProvider.tsx` | Global State (ตะกร้า, รายการเปรียบเทียบ, ผู้ใช้ปัจจุบัน, Theme/Toast) และติดตั้ง `static-demo-shim` เมื่อรัน Static Demo |
| `layout/` | `StoreNavbar.tsx`, `StoreFooter.tsx` | แถบนำทางหลัก (เมนู + ช่องค้นหา + ตะกร้า + บัญชี) และ Footer พร้อมปุ่มตั้งค่าคุกกี้ PDPA |
| `brand/` | `LoopcoreLogo.tsx` | โลโก้ SVG **Option A3 — Monolith LC** รองรับขนาดและการใช้งานบน Header / Footer |

## 2. คอมโพเนนต์ฟีเจอร์หลัก (Storefront & Services)
| โฟลเดอร์ | ไฟล์สำคัญ | หน้าที่ |
|---|---|---|
| `product/` | `ProductCard.tsx`, `ProductDetailClient.tsx`, `CompareBar.tsx` | การ์ดสินค้า, หน้ารายละเอียดสินค้า (แกลเลอรี + `rich_overview` + ผลเทสต์ QC + รูปตำหนิ) และแถบเปรียบเทียบสเปค |
| `pc-builder/` | `PcBuilderClient.tsx` | หน้าจัดสเปคคอม 8 หมวด พร้อม Compatibility Checker, คำนวณวัตต์ PSU, ค่าประกอบฟรี 6 ชิ้น และวันจัดส่ง |
| `home/` | `HomeClient.tsx` | ส่วน Hero, หมวดหมู่สินค้า, ไฮไลต์สินค้าใหม่ / LOOP Certified และจุดเด่นห้อง Lab |
| `shop/` | `ShopClient.tsx` | หน้าร้านค้ารวมตัวกรองหมวดหมู่, สภาพ, เกรด, Socket, RAM และการเรียงลำดับ |
| `certified/` | `CertifiedClient.tsx` | หน้า LOOP Certified แสดงมาตรฐานตรวจ 32 จุด, เกรด A/B/C และ Clearance |
| `trade-in/` | `TradeInClient.tsx` | ฟอร์มประเมินราคาเทิร์น/รับซื้อแบบเห็นช่วงราคาก่อน และส่งข้อมูล KYC 13 หลัก |
| `services/` | `ServicesClient.tsx` | หน้าแจ้งซ่อม, เคลม และติดตามสถานะงาน 7 ขั้นตอน |
| `admin/` | `AdminShell.tsx` | โครง Sidebar และ Topbar ของระบบหลังบ้าน `/admin/*` กรองเมนูตามสิทธิ์ RBAC ของผู้ใช้ |

## 3. คอมโพเนนต์ใช้ซ้ำและ UI Primitives
| โฟลเดอร์ | ไฟล์สำคัญ | หน้าที่ |
|---|---|---|
| `shared/` | `FilterPanel.tsx`, `StatusBadge.tsx`, `StatusTimeline.tsx`, `AlertBox.tsx`, `ConsentCheckbox.tsx`, `PdpaConsentBanner.tsx`, `AnalyticsLoader.tsx`, `SectionHeader.tsx`, `StickyCtaBar.tsx`, `FloatingLineChat.tsx` | คอมโพเนนต์มาตรฐานที่ใช้ข้ามหน้า (ป้ายเกรด/สถานะมีตัวหนังสือเสมอ, แบนเนอร์ PDPA, GA4 Consent Gate) |
| `ui/` | `badge.tsx`, `button.tsx`, `card.tsx`, `dialog.tsx`, `dropdown-menu.tsx`, `input.tsx`, `label.tsx`, `progress.tsx`, `select.tsx`, `separator.tsx`, `sheet.tsx`, `switch.tsx`, `table.tsx`, `tabs.tsx`, `textarea.tsx` | shadcn/ui primitives ที่ปรับให้ตรงกับ `--border-strong`, WCAG 2.2 AA และกฎ Pure CSS Motion |

---

## กฎเหล็กในการแก้ไขคอมโพเนนต์
1. **การแสดงผลรูปสินค้า (`object-contain` vs `object-cover`):**
   - รูปสินค้ามือหนึ่งพื้นหลังโปร่งใส (`/images/products/*` และสตูดิโอ `.webp`) ใช้ **`object-contain`**
   - รูปสินค้ามือสอง & Clearance ในห้อง Lab (`/images/hardware/used/*`) ใช้ **`object-cover`**
2. **ข้อห้าม Motion & Styling:** ห้ามใช้ `transition-all`, `backdrop-blur`, `infinite pulse`, `scale(0)`, Framer Motion หรือ WebGL/3D ในทุกคอมโพเนนต์
3. **Accessibility:** ป้ายเกรด/สถานะห้ามสื่อด้วยสีอย่างเดียว ต้องมีข้อความกำกับเสมอ และไอคอนใช้จาก `lucide-react` เท่านั้น

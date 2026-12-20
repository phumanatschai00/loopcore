"use client";

import React, { useState } from "react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AlertBox } from "@/components/shared/AlertBox";
import { ConsentCheckbox } from "@/components/shared/ConsentCheckbox";
import { StatusTimeline } from "@/components/shared/StatusTimeline";
import { StickyCtaBar } from "@/components/shared/StickyCtaBar";
import {
  DEFAULT_FILTERS,
  FilterPanel,
  type FilterState,
} from "@/components/shared/FilterPanel";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";

const SAMPLE_PRODUCTS: ProductCardData[] = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    sku: "LC-GPU-3080-USED",
    slug: "rtx-3080-10gb-loop-certified-grade-a",
    name: "NVIDIA GeForce RTX 3080 10GB",
    name_th: "RTX 3080 10GB GDDR6X มือสอง เกรด A",
    brand: "MSI",
    condition_type: "used_certified",
    condition_grade: "A",
    warranty_type: "shop",
    sale_price: 14500,
    compare_at_price: 22900,
    warranty_days: 90,
    is_loop_certified: true,
    stock_qty: 4,
    image_url: "/images/gpu-rtx.jpg",
    qc: { burn_in_hours: 24, max_temp_c: 67, time_spy: 17920, passed: true },
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    sku: "LC-CPU-9800X3D",
    slug: "amd-ryzen-7-9800x3d",
    name: "AMD Ryzen 7 9800X3D",
    name_th: "AMD Ryzen 7 9800X3D (8C/16T) ประกันศูนย์ 3 ปี",
    brand: "AMD",
    condition_type: "new",
    condition_grade: null,
    warranty_type: "official",
    sale_price: 18490,
    compare_at_price: 19900,
    warranty_days: 1095,
    is_loop_certified: false,
    stock_qty: 14,
    image_url: "/images/products/amd-ryzen-7-9800x3d/gallery-1.webp",
    compatibility_meta: { socket: "AM5", ram_type: "DDR5", tdp_w: 120 },
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    sku: "LC-GPU-3060-CLR",
    slug: "msi-rtx-3060-12gb-clearance",
    name: "MSI RTX 3060 12GB Ventus 2X (Clearance)",
    name_th: "MSI RTX 3060 12GB Ventus 2X — Clearance",
    brand: "MSI",
    condition_type: "clearance",
    condition_grade: "Clearance",
    warranty_type: "none",
    sale_price: 6290,
    compare_at_price: 10900,
    warranty_days: 0,
    is_loop_certified: false,
    requires_consent: true,
    stock_qty: 3,
    image_url: "/images/gpu-rtx.jpg",
    qc: { burn_in_hours: 24, max_temp_c: 73, time_spy: 8750, passed: true },
  },
];

export default function ComponentsLibraryPage() {
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [clearanceAccepted, setClearanceAccepted] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 pb-28 lg:pb-16 space-y-12">
        <header className="space-y-2 border-b border-[var(--border)] pb-6">
          <h1 className="type-h1 text-[var(--text)]">
            คลังคอมโพเนนต์กลาง LOOPCORE v3
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            รวมชิ้นส่วนมาตรฐานทั้ง 8 ชนิดจาก Design Tokens (ระยะ 1) และโครงข้อมูลกลาง (ระยะ 2)
          </p>
        </header>

        {/* 1. Buttons */}
        <section className="space-y-4">
          <h2 className="type-h2 text-[var(--text)]">1. ปุ่มมาตรฐาน (Button Hierarchy)</h2>
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 flex flex-wrap items-center gap-4">
            <Button variant="default">ปุ่มหลัก (Monochrome — 1 ปุ่มต่อ Section)</Button>
            <Button variant="outline">ปุ่มรอง (เส้นขอบ)</Button>
            <Button variant="link">ลิงก์ข้อความ (ลำดับสาม)</Button>
            <Button variant="destructive">แจ้งลบ / ยกเลิก</Button>
          </div>
        </section>

        {/* 2. Status Badges */}
        <section className="space-y-4">
          <h2 className="type-h2 text-[var(--text)]">2. ป้ายสถานะรวมเกรดและประกัน (StatusBadge)</h2>
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 flex flex-wrap gap-3">
            <StatusBadge conditionType="used_certified" conditionGrade="A" warrantyType="shop" warrantyDays={90} />
            <StatusBadge conditionType="used_certified" conditionGrade="B" warrantyType="shop" warrantyDays={60} />
            <StatusBadge conditionType="used_certified" conditionGrade="C" warrantyType="shop" warrantyDays={30} />
            <StatusBadge conditionType="clearance" conditionGrade="Clearance" warrantyType="none" warrantyDays={0} />
            <StatusBadge conditionType="new" warrantyType="official" warrantyDays={1095} />
          </div>
        </section>

        {/* 3. ProductCard (5 elements) */}
        <section className="space-y-4">
          <h2 className="type-h2 text-[var(--text)]">3. การ์ดสินค้า 5 องค์ประกอบ (ProductCard)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {SAMPLE_PRODUCTS.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>

        {/* 4. StatusTimeline */}
        <section className="space-y-6">
          <h2 className="type-h2 text-[var(--text)]">4. แถบสถานะงานกลาง (StatusTimeline)</h2>
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                งานซ่อมและเคลม (7 ขั้นตอน)
              </div>
              <StatusTimeline
                mode="full"
                currentStatus="service_or_parts"
                history={[
                  { new_work_status: "received_request", note: "รับเรื่องออนไลน์", created_at: "2026-12-08T10:00:00Z" },
                  { new_work_status: "item_received", note: "รับเครื่องเข้า Lab", created_at: "2026-12-08T14:30:00Z" },
                  { new_work_status: "inspecting", note: "ตรวจความร้อนพบซิลิโคนแห้ง", created_at: "2026-12-09T09:15:00Z" },
                  { new_work_status: "service_or_parts", note: "กำลังเปลี่ยน PTM7950", created_at: "2026-12-09T11:00:00Z" },
                ]}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                งานเทิร์นของเก่า (ชุดย่อย 6 ขั้นตอน)
              </div>
              <StatusTimeline
                mode="trade_in"
                currentStatus="price_confirmed"
                history={[
                  { new_work_status: "received_request", created_at: "2026-12-08T09:00:00Z" },
                  { new_work_status: "item_received", created_at: "2026-12-08T16:00:00Z" },
                  { new_work_status: "inspecting", created_at: "2026-12-09T10:00:00Z" },
                  { new_work_status: "price_confirmed", note: "ยืนยันราคา ฿11,340", created_at: "2026-12-09T13:00:00Z" },
                ]}
              />
            </div>
          </div>
        </section>

        {/* 5. ConsentCheckbox & 6. AlertBox */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="type-h2 text-[var(--text)]">5. กล่องยินยอม (ConsentCheckbox)</h2>
            <div className="space-y-3">
              <ConsentCheckbox
                id="demo-pdpa"
                variant="pdpa"
                checked={pdpaAccepted}
                onChange={setPdpaAccepted}
              />
              <ConsentCheckbox
                id="demo-clearance"
                variant="clearance"
                checked={clearanceAccepted}
                onChange={setClearanceAccepted}
              />
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="type-h2 text-[var(--text)]">6. กล่องแจ้งเตือน 4 ระดับ (AlertBox)</h2>
            <div className="space-y-3">
              <AlertBox variant="info" title="ข้อมูลการเข้ากันได้">
                แนะนำ PSU 750W ขึ้นไปสำหรับสเปกนี้เพื่อความเสถียรระยะยาว
              </AlertBox>
              <AlertBox variant="success" title="ผ่านการตรวจสอบ">
                อุปกรณ์ทุกชิ้นเข้ากันได้ 100% พร้อมสั่งประกอบได้ทันที
              </AlertBox>
              <AlertBox variant="warning" title="ข้อควรระวัง">
                สินค้า Clearance ไม่มีประกันร้าน แต่คืนสินค้าได้ใน 7 วัน
              </AlertBox>
              <AlertBox variant="error" title="ไม่สามารถใช้งานร่วมกันได้">
                การ์ดจอยาว 336mm เกินพื้นที่เคสที่เลือก (รองรับสูงสุด 320mm)
              </AlertBox>
            </div>
          </div>
        </section>

        {/* 7. FilterPanel */}
        <section className="space-y-4">
          <h2 className="type-h2 text-[var(--text)]">7. แผงตัวกรองรวม (FilterPanel)</h2>
          <div className="max-w-sm">
            <FilterPanel
              value={filters}
              onChange={setFilters}
              onReset={() => setFilters(DEFAULT_FILTERS)}
              categories={[
                { id: 1, slug: "cpu", name: "CPU", name_th: "ซีพียู (CPU)" },
                { id: 2, slug: "gpu", name: "GPU", name_th: "การ์ดจอ (GPU)" },
                { id: 3, slug: "ram", name: "RAM", name_th: "แรม (RAM)" },
              ]}
              facets={{
                brands: ["AMD", "Intel", "ASUS", "MSI"],
                sockets: ["AM5", "LGA1700"],
                ramTypes: ["DDR5", "DDR4"],
              }}
            />
          </div>
        </section>

        {/* 8. StickyCtaBar note */}
        <section className="space-y-2">
          <h2 className="type-h2 text-[var(--text)]">8. แถบปุ่มใส่ตะกร้าติดล่างจอ (StickyCtaBar)</h2>
          <p className="text-sm text-[var(--text-muted)]">
            แสดงอัตโนมัติบนหน้าจอมือถือ (&lt; 1024px) ด้านล่างหน้าจอของหน้านี้, หน้ารายละเอียดสินค้า และหน้า PC Builder
          </p>
        </section>
      </main>

      <StickyCtaBar
        priceLabel="ตัวอย่างราคาสุทธิ"
        price={14500}
        sublabel="เกรด A • ประกันร้าน 90 วัน"
        ctaLabel="เพิ่มลงตะกร้า"
        onCtaClick={() => {}}
      />

      <StoreFooter />
    </div>
  );
}

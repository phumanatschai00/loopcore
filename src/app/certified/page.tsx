"use client";

import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, Clock, Cpu, ShieldCheck } from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import { CompareBar } from "@/components/product/CompareBar";
import {
  DEFAULT_FILTERS,
  FilterPanel,
  type FilterCategoryOption,
  type FilterFacets,
  type FilterState,
} from "@/components/shared/FilterPanel";
import { GRADE_STANDARDS, type ProductGrade } from "@/lib/standards";
import { useApp } from "@/components/providers/AppProvider";

export default function CertifiedPage() {
  const { t } = useApp();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<FilterCategoryOption[]>([]);
  const [facets, setFacets] = useState<FilterFacets>({
    brands: [],
    sockets: [],
    ramTypes: ["DDR5", "DDR4"],
  });
  const [filters, setFilters] = useState<FilterState>({
    ...DEFAULT_FILTERS,
    condition: "used_certified",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (filters.grade === "Clearance") {
      qs.set("condition", "clearance");
    } else {
      qs.set("condition", filters.condition === "clearance" ? "clearance" : "used_certified");
    }
    if (filters.grade !== "all") qs.set("grade", filters.grade);
    if (filters.category !== "all") qs.set("category", filters.category);
    if (filters.socket !== "all") qs.set("socket", filters.socket);
    if (filters.ramType !== "all") qs.set("ramType", filters.ramType);
    if (filters.brand !== "all") qs.set("brand", filters.brand);
    if (filters.search.trim()) qs.set("search", filters.search.trim());
    if (filters.minPrice) qs.set("minPrice", filters.minPrice);
    if (filters.maxPrice) qs.set("maxPrice", filters.maxPrice);
    if (filters.inStockOnly) qs.set("inStock", "true");
    qs.set("limit", "40");

    fetch(`/api/products?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setProducts(d.products || []);
        setCategories(d.categories || []);
        if (d.facets) setFacets(d.facets);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  const selectGrade = (gradeVal: string) => {
    setLoading(true);
    setFilters((prev) => ({
      ...prev,
      condition: gradeVal === "Clearance" ? "clearance" : "used_certified",
      grade: gradeVal,
    }));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1">
        {/* Hero Assurance Banner */}
        <section className="border-b border-[var(--border)] bg-[var(--bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-a text-xs font-medium">
                <ShieldCheck className="w-4 h-4" />
                มาตรฐาน LOOP Certified • ตรวจ Lab 32 จุด
              </span>
              <h1 className="type-display text-[var(--text)]">
                {t(
                  "สินค้ามือสอง LOOP Certified",
                  "LOOP Certified Pre-Owned Hardware"
                )}
              </h1>
              <p className="text-base text-[var(--text-muted)] leading-relaxed">
                {t(
                  "สินค้าทุกชิ้นผ่านการทดสอบในห้อง Lab 32 จุด และ Burn-in 24 ชม. ระบุเกรด A / B / C / Clearance ตามจริง พร้อมรับประกันร้านชัดเจน",
                  "Every unit passes a 32-point bench check and 24-hour burn-in with transparent A/B/C/Clearance grading."
                )}
              </p>

              {/* Grade Filter Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => selectGrade("all")}
                  className={`loop-press p-3 rounded-[var(--radius-card)] text-left border cursor-pointer ${
                    filters.grade === "all"
                      ? "loop-pill-pop bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]"
                  }`}
                >
                  <div className="text-sm font-semibold">ทุกเกรด</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">ผ่าน Lab 32 จุด</div>
                </button>
                {(["A", "B", "C", "Clearance"] as ProductGrade[]).map((gKey) => {
                  const spec = GRADE_STANDARDS[gKey];
                  const active = filters.grade === gKey;
                  return (
                    <button
                      key={gKey}
                      type="button"
                      onClick={() => selectGrade(gKey)}
                      className={`loop-press p-3 rounded-[var(--radius-card)] text-left border cursor-pointer ${
                        active
                          ? "loop-pill-pop bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]"
                          : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--text-muted)]"
                      }`}
                    >
                      <div className="text-sm font-semibold">{spec.shortLabelTh}</div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {spec.warrantyDays > 0 ? `ประกัน ${spec.warrantyDays} วัน` : "ไม่มีประกันร้าน"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-4">
                <div className="font-semibold text-[var(--text)]">
                  ขั้นตอนตรวจรับรอง Lab 32 จุด
                </div>
                <div className="space-y-3 text-sm text-[var(--text-muted)]">
                  {[
                    { icon: Activity, text: "ทดสอบ Stress Test (Time Spy / FurMark / MemTest86) 24 ชม." },
                    { icon: Cpu, text: "ทำความสะอาดและเปลี่ยนซิลิโคนระบายความร้อนใหม่" },
                    { icon: CheckCircle2, text: "ถ่ายรูปจริงทุกมุมรวมจุดตำหนิ พร้อมซ่อนรหัส Serial อย่างปลอดภัย" },
                    { icon: Clock, text: "รับประกันร้านสูงสุด 90 วัน และคืนสินค้าได้ใน 7 วัน" },
                  ].map((row, idx) => {
                    const Icon = row.icon;
                    return (
                      <div key={idx} className="flex items-start gap-2.5">
                        <Icon className="w-4 h-4 text-[var(--grade-a-text)] shrink-0 mt-0.5" />
                        <span>{row.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Unified Filter + Certified Inventory */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3">
            <FilterPanel
              value={filters}
              onChange={(next) => {
                setLoading(true);
                setFilters(next);
              }}
              onReset={() => {
                setLoading(true);
                setFilters({ ...DEFAULT_FILTERS, condition: "used_certified" });
              }}
              categories={categories}
              facets={facets}
              hideConditionTabs
            />
          </aside>

          <div className="lg:col-span-9 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="type-h2 text-[var(--text)]">
                สินค้าพร้อมส่ง ({products.length} รายการ)
              </h2>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] h-80 motion-safe:animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-10 text-center text-sm text-[var(--text-muted)]">
                ยังไม่มีสินค้าในเงื่อนไขที่เลือก
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {products.map((p, idx) => (
                  <div
                    key={p.id}
                    style={{ animationDelay: `${Math.min(idx * 30, 150)}ms` }}
                    className="loop-fade-up"
                  >
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      <CompareBar />
      <StoreFooter />
    </div>
  );
}

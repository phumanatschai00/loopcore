"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";

function ShopContent() {
  const searchParams = useSearchParams();
  const { t } = useApp();

  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    category: searchParams.get("category") || "all",
    condition: searchParams.get("condition") || "all",
    grade: searchParams.get("grade") || "all",
    socket: searchParams.get("socket") || "all",
    ramType: searchParams.get("ramType") || "all",
    brand: searchParams.get("brand") || "all",
    search: searchParams.get("search") || "",
    maxPrice: searchParams.get("maxPrice") || "",
  }));

  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<FilterCategoryOption[]>([]);
  const [facets, setFacets] = useState<FilterFacets>({
    brands: [],
    sockets: [],
    ramTypes: ["DDR5", "DDR4"],
  });
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (filters.category !== "all") qs.set("category", filters.category);
    if (filters.condition !== "all") qs.set("condition", filters.condition);
    if (filters.grade !== "all") qs.set("grade", filters.grade);
    if (filters.socket !== "all") qs.set("socket", filters.socket);
    if (filters.ramType !== "all") qs.set("ramType", filters.ramType);
    if (filters.brand !== "all") qs.set("brand", filters.brand);
    if (filters.search.trim()) qs.set("search", filters.search.trim());
    if (filters.minPrice) qs.set("minPrice", filters.minPrice);
    if (filters.maxPrice) qs.set("maxPrice", filters.maxPrice);
    if (filters.inStockOnly) qs.set("inStock", "true");
    qs.set("sort", sort);
    qs.set("page", String(page));
    qs.set("limit", "12");

    fetch(`/api/products?${qs.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setCategories(data.categories || []);
        if (data.facets) setFacets(data.facets);
        setTotal(data.pagination?.total ?? 0);
        setTotalPages(data.pagination?.totalPages ?? 1);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, sort, page]);

  const handleFiltersChange = (next: FilterState) => {
    setLoading(true);
    setFilters(next);
    setPage(1);
  };

  const handleReset = () => {
    setLoading(true);
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-1.5">
        <h1 className="type-h1 text-[var(--text)]">
          {t("รายการสินค้าทั้งหมด", "All Hardware")}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          {t(
            "ค้นหาและกรองสินค้าใหม่ สินค้ามือสอง LOOP Certified เกรด A/B/C และ Clearance ตาม Socket หรือชนิด RAM ได้ในหน้าเดียว",
            "Filter new gear, LOOP Certified (Grades A/B/C), and Clearance by Socket, RAM type, and price."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3">
          <FilterPanel
            value={filters}
            onChange={handleFiltersChange}
            onReset={handleReset}
            categories={categories}
            facets={facets}
          />
        </aside>

        <div className="lg:col-span-9 space-y-5">
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-[var(--text-muted)]">
              {t(`พบสินค้า ${total} รายการ`, `Showing ${total} items`)}
            </span>
            <select
              value={sort}
              onChange={(e) => {
                setLoading(true);
                setSort(e.target.value);
              }}
              className="px-3 py-1.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
            >
              <option value="popular">เรียงตาม: ความนิยม</option>
              <option value="price_asc">ราคา: ต่ำไปสูง</option>
              <option value="price_desc">ราคา: สูงไปต่ำ</option>
              <option value="newest">มาใหม่ล่าสุด</option>
            </select>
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
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-12 text-center space-y-4">
              <p className="text-base font-semibold text-[var(--text)]">
                ไม่พบสินค้าที่ตรงกับตัวกรอง
              </p>
              <Button variant="outline" onClick={handleReset} className="cursor-pointer">
                ล้างตัวกรองทั้งหมด
              </Button>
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

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pNum = idx + 1;
                return (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => {
                      setLoading(true);
                      setPage(pNum);
                    }}
                    className={`h-9 w-9 rounded-[var(--radius-btn)] text-sm font-semibold border transition cursor-pointer ${
                      page === pNum
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                        : "bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:border-[var(--text-muted)]"
                    }`}
                  >
                    {pNum}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ShopPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <Suspense
        fallback={
          <div className="flex-1 max-w-7xl mx-auto p-10 text-sm text-[var(--text-muted)]">
            กำลังโหลดรายการสินค้า...
          </div>
        }
      >
        <ShopContent />
      </Suspense>
      <CompareBar />
      <StoreFooter />
    </div>
  );
}

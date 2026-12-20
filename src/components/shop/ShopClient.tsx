"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import {
  DEFAULT_FILTERS,
  FilterPanel,
  type FilterCategoryOption,
  type FilterFacets,
  type FilterState,
} from "@/components/shared/FilterPanel";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import type { ProductsCatalogData } from "@/lib/store-queries";

export interface ShopClientProps {
  initialFilters: FilterState;
  initialSort: string;
  initialPage: number;
  initialData: ProductsCatalogData;
}

export function ShopClient({
  initialFilters,
  initialSort,
  initialPage,
  initialData,
}: ShopClientProps) {
  const searchParams = useSearchParams();
  const { t } = useApp();

  const [filters, setFilters] = useState<FilterState>(initialFilters);
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(initialPage);
  const [products, setProducts] = useState<ProductCardData[]>(initialData.products);
  const [categories, setCategories] = useState<FilterCategoryOption[]>(initialData.categories);
  const [facets, setFacets] = useState<FilterFacets>(initialData.facets);
  const [total, setTotal] = useState(initialData.pagination.total);
  const [totalPages, setTotalPages] = useState(initialData.pagination.totalPages);
  const [loading, setLoading] = useState(false);

  const isFirstRender = useRef(true);
  const prevSearchRef = useRef(searchParams.toString());

  useEffect(() => {
    const nextSearch = searchParams.toString();
    if (nextSearch === prevSearchRef.current) return;
    prevSearchRef.current = nextSearch;
    setLoading(true);
    setFilters({
      ...DEFAULT_FILTERS,
      category: searchParams.get("category") || "all",
      condition: searchParams.get("condition") || "all",
      grade: searchParams.get("grade") || "all",
      socket: searchParams.get("socket") || "all",
      ramType: searchParams.get("ramType") || "all",
      brand: searchParams.get("brand") || "all",
      search: searchParams.get("search") || "",
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || "",
      inStockOnly: searchParams.get("inStock") === "true",
    });
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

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
        <aside className="lg:col-span-3 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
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
            <label htmlFor="shop-sort" className="sr-only">
              {t("เรียงลำดับสินค้า", "Sort products")}
            </label>
            <select
              id="shop-sort"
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
              {products.map((p) => (
                <div key={p.id}>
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

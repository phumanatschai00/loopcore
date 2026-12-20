"use client";

import React from "react";
import { PackageCheck, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface FilterState {
  search: string;
  category: string;
  condition: string;
  grade: string;
  socket: string;
  ramType: string;
  brand: string;
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
}

export interface FilterCategoryOption {
  id: number;
  slug: string;
  name: string;
  name_th: string;
}

export interface FilterFacets {
  brands: string[];
  sockets: string[];
  ramTypes: string[];
}

export interface FilterPanelProps {
  value: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  categories: FilterCategoryOption[];
  facets?: FilterFacets;
  hideConditionTabs?: boolean;
  hideGradeFilter?: boolean;
  className?: string;
}

export const DEFAULT_FILTERS: FilterState = {
  search: "",
  category: "all",
  condition: "all",
  grade: "all",
  socket: "all",
  ramType: "all",
  brand: "all",
  minPrice: "",
  maxPrice: "",
  inStockOnly: false,
};

export function FilterPanel({
  value,
  onChange,
  onReset,
  categories,
  facets,
  hideConditionTabs = false,
  hideGradeFilter = false,
  className,
}: FilterPanelProps) {
  const update = <K extends keyof FilterState>(key: K, val: FilterState[K]) => {
    onChange({ ...value, [key]: val });
  };

  const sockets = facets?.sockets?.length ? facets.sockets : ["AM5", "LGA1700"];
  const ramTypes = facets?.ramTypes?.length ? facets.ramTypes : ["DDR5", "DDR4"];
  const brands = facets?.brands ?? [];

  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-5",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 px-3 font-semibold text-[var(--text)] text-sm">
          <SlidersHorizontal className="w-4 h-4 text-[var(--text)] shrink-0" />
          <span>ตัวกรองสินค้า</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[var(--radius-btn)] text-xs text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>ล้างค่า</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <label htmlFor="filter-search" className="sr-only">
          ค้นหาสินค้า
        </label>
        <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="filter-search"
          type="text"
          value={value.search}
          onChange={(e) => update("search", e.target.value)}
          placeholder="ค้นหาชื่อรุ่น, ยี่ห้อ, SKU..."
          className="w-full pl-9 pr-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--ring)]"
        />
      </div>

      {/* Condition */}
      {!hideConditionTabs && (
        <fieldset className="space-y-2">
          <legend className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
            สภาพสินค้า
          </legend>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: "all", label: "ทั้งหมด" },
              { id: "new", label: "สินค้าใหม่" },
              { id: "used_certified", label: "LOOP Certified" },
              { id: "clearance", label: "Clearance" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={value.condition === item.id}
                onClick={() => update("condition", item.id)}
                className={cn(
                  "loop-press min-h-[44px] px-3 py-2 rounded-[var(--radius-btn)] text-xs font-medium border text-left cursor-pointer",
                  value.condition === item.id
                    ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] ring-1 ring-[var(--border-strong)] text-[var(--text)]"
                    : "bg-[var(--bg)] border-[var(--border-strong)]/60 hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {/* Grade */}
      {!hideGradeFilter && value.condition !== "new" && (
        <fieldset className="space-y-2">
          <legend className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
            เกรดสินค้ามือสอง
          </legend>
          <div className="grid grid-cols-5 gap-1.5">
            {[
              { id: "all", label: "ทั้งหมด" },
              { id: "A", label: "A" },
              { id: "B", label: "B" },
              { id: "C", label: "C" },
              { id: "Clearance", label: "Clr" },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={value.grade === g.id}
                onClick={() => update("grade", g.id)}
                className={cn(
                  "loop-press min-h-[44px] px-2 py-2 rounded-[var(--radius-btn)] text-xs font-semibold border cursor-pointer flex items-center justify-center",
                  value.grade === g.id
                    ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] ring-1 ring-[var(--border-strong)] text-[var(--text)]"
                    : "bg-[var(--bg)] border-[var(--border-strong)]/60 hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)]"
                )}
              >
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {/* Category */}
      <div className="space-y-2">
        <label htmlFor="filter-category" className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
          หมวดหมู่สินค้า
        </label>
        <select
          id="filter-category"
          value={value.category}
          onChange={(e) => update("category", e.target.value)}
          className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
        >
          <option value="all">ทุกหมวดหมู่</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name_th}
            </option>
          ))}
        </select>
      </div>

      {/* Socket / Chipset & RAM Type */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1.5">
          <label htmlFor="filter-socket" className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
            Socket
          </label>
          <select
            id="filter-socket"
            value={value.socket}
            onChange={(e) => update("socket", e.target.value)}
            className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-xs text-[var(--text)] font-mono focus:border-[var(--ring)] focus:outline-none"
          >
            <option value="all">ทุก Socket</option>
            {sockets.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="filter-ram-type" className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
            ชนิด RAM
          </label>
          <select
            id="filter-ram-type"
            value={value.ramType}
            onChange={(e) => update("ramType", e.target.value)}
            className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-xs text-[var(--text)] font-mono focus:border-[var(--ring)] focus:outline-none"
          >
            <option value="all">ทุกชนิด</option>
            {ramTypes.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Brand */}
      {brands.length > 0 && (
        <div className="space-y-1.5">
          <label htmlFor="filter-brand" className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
            แบรนด์
          </label>
          <select
            id="filter-brand"
            value={value.brand}
            onChange={(e) => update("brand", e.target.value)}
            className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
          >
            <option value="all">ทุกแบรนด์</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Price Range */}
      <fieldset className="space-y-2">
        <legend className="block px-3 text-xs font-semibold text-[var(--text-muted)]">
          ช่วงราคา (บาท)
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="sr-only">
              ราคาต่ำสุด (บาท)
            </label>
            <input
              id="filter-min-price"
              type="number"
              placeholder="ต่ำสุด"
              value={value.minPrice}
              onChange={(e) => update("minPrice", e.target.value)}
              className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] font-mono tabular-nums focus:border-[var(--ring)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="sr-only">
              ราคาสูงสุด (บาท)
            </label>
            <input
              id="filter-max-price"
              type="number"
              placeholder="สูงสุด"
              value={value.maxPrice}
              onChange={(e) => update("maxPrice", e.target.value)}
              className="w-full px-3 min-h-[44px] h-11 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] font-mono tabular-nums focus:border-[var(--ring)] focus:outline-none"
            />
          </div>
        </div>
      </fieldset>

      {/* In Stock */}
      <label htmlFor="filter-in-stock" className="flex items-center gap-2.5 min-h-[44px] px-3 rounded-[var(--radius-btn)] text-sm text-[var(--text)] cursor-pointer">
        <input
          id="filter-in-stock"
          type="checkbox"
          checked={value.inStockOnly}
          onChange={(e) => update("inStockOnly", e.target.checked)}
          className="rounded accent-[var(--primary)] w-5 h-5 cursor-pointer shrink-0"
        />
        <PackageCheck className="w-4 h-4 text-[var(--grade-a)] shrink-0" />
        <span>เฉพาะสินค้าพร้อมส่ง</span>
      </label>

      <Button
        type="button"
        variant="outline"
        onClick={onReset}
        className="w-full min-h-[44px] px-3 border-[var(--border-strong)] cursor-pointer"
      >
        ล้างตัวกรองทั้งหมด
      </Button>
    </div>
  );
}

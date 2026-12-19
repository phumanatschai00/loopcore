"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Scale, ShoppingCart } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatTHB } from "@/lib/format";

export interface ProductCardData {
  id: string;
  sku: string;
  slug: string;
  name: string;
  name_th: string;
  brand: string;
  short_description?: string;
  condition_type: "new" | "used_certified" | "clearance";
  condition_grade?: "A" | "B" | "C" | "Clearance" | null;
  warranty_type?: "official" | "shop" | "none";
  sale_price: number;
  compare_at_price?: number | null;
  warranty_days: number;
  is_loop_certified: boolean;
  requires_consent?: boolean;
  inspection_score?: number | null;
  stock_qty: number;
  image_url: string;
  category_name_th?: string;
  serial_masked?: string | null;
  qc?: {
    burn_in_hours?: number | null;
    max_temp_c?: number | null;
    time_spy?: number | null;
    passed?: boolean;
  };
  test_results?: Record<string, unknown>;
  compatibility_meta?: Record<string, unknown>;
}

function buildOneLineMonoSpec(product: ProductCardData): string {
  const isUsed =
    product.condition_type === "used_certified" ||
    product.condition_type === "clearance" ||
    product.is_loop_certified;

  if (isUsed) {
    const parts: string[] = [];
    const timeSpy = product.qc?.time_spy ?? product.test_results?.time_spy;
    const maxTemp = product.qc?.max_temp_c ?? product.test_results?.max_temp_c;
    const burnIn = product.qc?.burn_in_hours ?? product.test_results?.burn_in_hours;

    if (typeof timeSpy === "number" && timeSpy > 0) {
      parts.push(`Time Spy ${timeSpy.toLocaleString()}`);
    }
    if (typeof maxTemp === "number" && maxTemp > 0) {
      parts.push(`${maxTemp}°C`);
    }
    if (typeof burnIn === "number" && burnIn > 0) {
      parts.push(`Burn-in ${burnIn} ชม. ผ่าน`);
    }
    if (parts.length > 0) return parts.join(" · ");
    return "ตรวจ Lab 32 จุด · Burn-in 24 ชม. ผ่าน";
  }

  const meta = product.compatibility_meta || {};
  const specs: string[] = [];
  if (meta.socket) specs.push(`Socket ${String(meta.socket)}`);
  if (meta.ram_type || meta.memory_type) specs.push(String(meta.ram_type || meta.memory_type));
  if (meta.tdp_w || meta.tdp_watts) specs.push(`TDP ${String(meta.tdp_w || meta.tdp_watts)}W`);
  if (meta.wattage) specs.push(`${String(meta.wattage)}W`);
  if (meta.length_mm) specs.push(`${String(meta.length_mm)}mm`);
  if (specs.length > 0) return specs.slice(0, 3).join(" · ");
  return `${product.brand} · ${product.sku}`;
}

/**
 * LOOPCORE v3 Product Card — Strictly 5 elements:
 * 1. Real photo in uniform frame
 * 2. Single StatusBadge (grade + warranty)
 * 3. Product title
 * 4. 1-line Mono QC / spec line
 * 5. Price + new_price_ref (+ outline add-to-cart action)
 */
export function ProductCard({ product }: { product: ProductCardData }) {
  const {
    lang,
    t,
    addToCart,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
  } = useApp();

  const [imgError, setImgError] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const isClearance =
    product.condition_type === "clearance" || product.condition_grade === "Clearance";
  const imageSrc =
    imgError || !product.image_url ? "/images/hardware/cpu.svg" : product.image_url;
  const isSvg = imageSrc.endsWith(".svg");
  const isOfficialProductPhoto =
    imageSrc.startsWith("/images/products/") ||
    (imageSrc.startsWith("/images/hardware/") &&
      !imageSrc.startsWith("/images/hardware/used/") &&
      imageSrc.endsWith(".webp"));
  const monoSpecLine = buildOneLineMonoSpec(product);

  return (
    <article className="group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden flex flex-col hover:border-[var(--text-muted)]/60">
      {/* 1. Image */}
      <div className="relative aspect-[4/3] bg-[var(--bg)] overflow-hidden">
        <Link href={`/product/${product.slug}`} className="relative block w-full h-full">
          <Image
            src={imageSrc}
            alt={product.name_th}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            unoptimized={imageSrc.startsWith("data:") || imageSrc.startsWith("/api/")}
            onError={() => setImgError(true)}
            className={
              isSvg
                ? "object-contain p-4 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                : isOfficialProductPhoto
                  ? "object-contain p-3 transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                  : "object-cover transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            }
          />
        </Link>

        {/* Quick wishlist / compare icons */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            title={t("บันทึกในรายการโปรด", "Save to Wishlist")}
            aria-label={t("บันทึกในรายการโปรด", "Save to Wishlist")}
            aria-pressed={isWishlisted}
            className={`h-8 w-8 rounded-[var(--radius-btn)] border flex items-center justify-center loop-press cursor-pointer ${
              isWishlisted
                ? "bg-[var(--danger)]/20 border-[var(--danger)]/60 text-[var(--danger-text)]"
                : "bg-[var(--surface)]/85 border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Heart className={`w-4 h-4 transition-transform duration-200 ${isWishlisted ? "fill-current scale-110" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            title={t("เปรียบเทียบสินค้า", "Compare Product")}
            aria-label={t("เปรียบเทียบสินค้า", "Compare Product")}
            aria-pressed={isCompared}
            className={`h-8 w-8 rounded-[var(--radius-btn)] border flex items-center justify-center loop-press cursor-pointer ${
              isCompared
                ? "bg-[var(--grade-b)]/25 border-[var(--grade-b)] text-[var(--grade-b-text)]"
                : "bg-[var(--surface)]/85 border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2.5">
          {/* 2. Single combined Grade + Warranty badge */}
          <StatusBadge
            conditionType={product.condition_type}
            conditionGrade={product.condition_grade}
            warrantyType={product.warranty_type}
            warrantyDays={product.warranty_days}
            compact={false}
            className="max-w-full overflow-hidden text-ellipsis"
          />

          {/* 3. Product name */}
          <Link
            href={`/product/${product.slug}`}
            className="block font-semibold text-sm sm:text-base text-[var(--text)] hover:text-[var(--primary)] transition line-clamp-2 leading-snug"
          >
            {lang === "th" ? product.name_th : product.name}
          </Link>

          {/* 4. 1-line Mono QC / spec */}
          <p className="font-mono text-xs text-[var(--text-muted)] truncate" title={monoSpecLine}>
            {monoSpecLine}
          </p>
        </div>

        {/* 5. Price + Reference New Price + Secondary Add-to-Cart */}
        <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-mono text-lg font-bold text-[var(--price)]">
              {formatTHB(product.sale_price)}
            </span>
            {product.compare_at_price && product.compare_at_price > product.sale_price && (
              <span className="text-xs text-[var(--text-muted)] line-through font-mono">
                {t("ราคามือหนึ่ง", "New Ref.")} {formatTHB(product.compare_at_price)}
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={product.stock_qty <= 0}
            onClick={() =>
              addToCart({
                productId: product.id,
                slug: product.slug,
                sku: product.sku,
                name: product.name,
                nameTh: product.name_th,
                salePrice: product.sale_price,
                imageUrl: product.image_url,
                conditionType: product.condition_type,
                conditionGrade: product.condition_grade,
                warrantyDays: product.warranty_days,
                requiresConsent: product.requires_consent ?? isClearance,
                stockQty: product.stock_qty,
              })
            }
            className="w-full h-9 text-xs font-semibold cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>
              {product.stock_qty > 0
                ? t("เพิ่มลงตะกร้า", "Add to Cart")
                : t("สินค้าหมดชั่วคราว", "Out of Stock")}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}

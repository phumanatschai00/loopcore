"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Scale, X, ArrowRight, ShieldCheck, Cpu } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ComparedProduct {
  id: string;
  slug: string;
  sku: string;
  name: string;
  name_th: string;
  brand: string;
  condition_type: "new" | "used_certified" | "clearance";
  condition_grade?: string | null;
  sale_price: number;
  warranty_days: number;
  inspection_score?: number | null;
  stock_qty: number;
  image_url: string;
  specs: Array<{ spec_label: string; spec_value: string }>;
}

function CompareImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-40 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] flex flex-col items-center justify-center gap-1.5 text-[var(--text-muted)]">
        <Cpu className="w-8 h-8 opacity-60" />
        <span className="text-[11px]">LOOPCORE Hardware</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-40 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center p-3 overflow-hidden">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="280px"
        unoptimized={src.startsWith("data:") || src.startsWith("/api/")}
        onError={() => setFailed(true)}
        className="object-contain p-3"
      />
    </div>
  );
}

export function CompareBar() {
  const { compareIds, toggleCompare, clearCompare, t, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ComparedProduct[]>([]);

  useEffect(() => {
    if (compareIds.length > 0) {
      document.documentElement.dataset.compareBar = "true";
    } else {
      delete document.documentElement.dataset.compareBar;
    }
    return () => {
      delete document.documentElement.dataset.compareBar;
    };
  }, [compareIds.length]);

  useEffect(() => {
    if (!open || compareIds.length === 0) return;
    fetch(`/api/products?ids=${compareIds.join(",")}`)
      .then((r) => r.json())
      .then((d) => setItems(d.products || []))
      .catch(() => {});
  }, [open, compareIds]);

  if (compareIds.length === 0) return null;

  const gridColsClass =
    items.length <= 1
      ? "grid-cols-1 max-w-md mx-auto w-full"
      : items.length === 2
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 md:grid-cols-3";

  return (
    <>
      <div className="fixed left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bottom-[calc(1rem+var(--sticky-cta-offset,0px))] z-40 no-print loop-dock-up">
        <div className="loop-glass-elevated rounded-full px-4 sm:px-5 py-2 flex items-center justify-between sm:justify-start gap-2 sm:gap-4 border border-[var(--border-strong)] shadow-2xl">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text)] min-w-0">
            <Scale className="w-4 h-4 text-[var(--text)] shrink-0" />
            <span className="whitespace-nowrap truncate">
              {t(
                `เลือกเปรียบเทียบ ${compareIds.length}/3 รายการ`,
                `Comparing ${compareIds.length}/3 items`
              )}
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="px-3 sm:px-4 py-2.5 min-h-[44px] rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <span>{t("เปรียบเทียบเลย", "Compare Now")}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={clearCompare}
              className="px-3 py-2.5 min-h-[44px] inline-flex items-center justify-center text-xs text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer whitespace-nowrap"
            >
              {t("ล้าง", "Clear")}
            </button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[95vw] sm:max-w-5xl bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] max-h-[88vh] overflow-y-auto p-5 sm:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center gap-2.5 text-lg sm:text-xl font-bold text-[var(--text)]">
              <Scale className="w-5 h-5 text-[var(--text)] shrink-0" />
              <span>{t("เปรียบเทียบสเปกและราคา", "Hardware Comparison")}</span>
              <span className="text-xs font-normal text-[var(--text-muted)]">
                ({items.length} {t("รายการ", "items")})
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className={`grid ${gridColsClass} gap-4 pt-2`}>
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 flex flex-col gap-3 relative min-w-0"
              >
                <button
                  type="button"
                  onClick={() => toggleCompare(item.id)}
                  aria-label={t("นำออกจากการเปรียบเทียบ", "Remove from compare")}
                  className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer transition"
                >
                  <X className="w-4 h-4" />
                </button>

                <CompareImage src={item.image_url} alt={item.name_th} />

                <div className="min-w-0">
                  <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                    {item.brand} • {item.sku}
                  </div>
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={() => setOpen(false)}
                    className="block font-semibold text-sm sm:text-base text-[var(--text)] hover:text-[var(--primary)] mt-1 leading-snug line-clamp-2 min-h-[2.75rem]"
                  >
                    {lang === "th" ? item.name_th : item.name}
                  </Link>
                </div>

                <div className="text-xl font-mono font-bold text-[var(--price)]">
                  {formatTHB(item.sale_price)}
                </div>

                <div className="text-xs sm:text-[13px] space-y-2 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[var(--text-muted)] shrink-0">
                      {t("ประเภท", "Condition")}
                    </span>
                    <span className="text-right">
                      {item.condition_type === "used_certified" ? (
                        <span className="text-[var(--grade-a-text)] inline-flex items-center gap-1 font-medium whitespace-nowrap">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                          Certified {item.condition_grade}
                        </span>
                      ) : item.condition_type === "clearance" ? (
                        <span className="text-[var(--grade-c-text)] font-medium whitespace-nowrap">
                          Clearance
                        </span>
                      ) : (
                        <span className="text-[var(--grade-b-text)] font-medium whitespace-nowrap">
                          {t("สินค้าใหม่", "New")}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[var(--text-muted)] shrink-0">
                      {t("รับประกัน", "Warranty")}
                    </span>
                    <span className="font-medium text-[var(--text)] whitespace-nowrap">
                      {item.warranty_days} {t("วัน", "days")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[var(--text-muted)] shrink-0">
                      {t("คงเหลือ", "Stock")}
                    </span>
                    <span className="font-mono font-medium text-[var(--text)] whitespace-nowrap">
                      {item.stock_qty} {t("ชิ้น", "pcs")}
                    </span>
                  </div>

                  {item.specs?.map((s, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-4 pt-2 border-t border-[var(--border)]/60"
                    >
                      <span className="text-[var(--text-muted)] shrink-0">
                        {s.spec_label}
                      </span>
                      <span className="text-right font-medium text-[var(--text)] break-words">
                        {s.spec_value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

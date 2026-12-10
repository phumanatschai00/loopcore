"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { formatTHB } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface StickyCtaBarProps {
  priceLabel?: string;
  price: number;
  sublabel?: string;
  ctaLabel: string;
  onCtaClick: () => void;
  disabled?: boolean;
  className?: string;
}

export function StickyCtaBar({
  priceLabel = "ราคาสุทธิ",
  price,
  sublabel,
  ctaLabel,
  onCtaClick,
  disabled = false,
  className,
}: StickyCtaBarProps) {
  return (
    <div
      className={cn(
        "loop-dock-up lg:hidden fixed bottom-0 inset-x-0 z-40 no-print border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md px-4 py-3",
        className
      )}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] text-[var(--text-muted)] truncate">{priceLabel}</div>
          <div className="text-lg font-mono font-bold text-[var(--accent)] leading-tight">
            {formatTHB(price)}
          </div>
          {sublabel && (
            <div className="text-[11px] text-[var(--text-muted)] truncate">{sublabel}</div>
          )}
        </div>

        <Button
          type="button"
          variant="default"
          size="lg"
          disabled={disabled}
          onClick={onCtaClick}
          className="px-5 py-2.5 h-11 shrink-0 cursor-pointer"
        >
          {ctaLabel}
        </Button>
      </div>
    </div>
  );
}

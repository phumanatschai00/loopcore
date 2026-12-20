"use client";

import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTHB } from "@/lib/format";
import { cn } from "@/lib/utils";

export type StickyCtaBadgeVariant = "pass" | "warning" | "error";

export interface StickyCtaBarProps {
  priceLabel?: string;
  price: number;
  sublabel?: string;
  ctaLabel: string;
  onCtaClick: () => void;
  disabled?: boolean;
  className?: string;
  badgeText?: string;
  badgeVariant?: StickyCtaBadgeVariant;
  secondaryLabel?: string;
  onSecondaryClick?: () => void;
  secondaryDisabled?: boolean;
  secondaryVariant?: "outline" | "default";
  showOnDesktop?: boolean;
  visible?: boolean;
  title?: string;
}

const BADGE_CONFIG: Record<
  StickyCtaBadgeVariant,
  {
    icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
    className: string;
  }
> = {
  pass: {
    icon: CheckCircle2,
    className: "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border-[var(--grade-a)]/40",
  },
  warning: {
    icon: AlertTriangle,
    className: "bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] border-[var(--grade-c)]/40",
  },
  error: {
    icon: XCircle,
    className: "bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger)]/40",
  },
};

export function StickyCtaBar({
  priceLabel = "ราคาสุทธิ",
  price,
  sublabel,
  ctaLabel,
  onCtaClick,
  disabled = false,
  className,
  badgeText,
  badgeVariant = "pass",
  secondaryLabel,
  onSecondaryClick,
  secondaryDisabled = false,
  secondaryVariant = "outline",
  showOnDesktop = false,
  visible = true,
  title,
}: StickyCtaBarProps) {
  useEffect(() => {
    if (visible) {
      document.documentElement.dataset.stickyCta = "true";
      if (showOnDesktop) {
        document.documentElement.dataset.stickyCtaDesktop = "true";
      } else {
        delete document.documentElement.dataset.stickyCtaDesktop;
      }
    } else {
      delete document.documentElement.dataset.stickyCta;
      delete document.documentElement.dataset.stickyCtaDesktop;
    }
    return () => {
      delete document.documentElement.dataset.stickyCta;
      delete document.documentElement.dataset.stickyCtaDesktop;
    };
  }, [visible, showOnDesktop]);

  const badge = BADGE_CONFIG[badgeVariant];
  const BadgeIcon = badge.icon;
  const showSecondary = Boolean(secondaryLabel && onSecondaryClick);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        showOnDesktop ? "block" : "lg:hidden",
        "fixed bottom-0 inset-x-0 z-40 no-print border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out",
        visible ? "translate-y-0 visible" : "translate-y-full invisible pointer-events-none",
        className
      )}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
        <div
          className={cn(
            "min-w-0 flex-1",
            showOnDesktop && title && "lg:flex lg:items-center lg:gap-6"
          )}
        >
          {title && (
            <div className="min-w-0 lg:flex-1">
              <p className="text-xs sm:text-sm font-semibold text-[var(--text)] truncate">
                {title}
              </p>
            </div>
          )}

          <div className="min-w-0 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
              <span className="text-[11px] text-[var(--text-muted)] truncate">{priceLabel}</span>
              {badgeText && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap shrink-0",
                    badge.className
                  )}
                >
                  <BadgeIcon className="size-3 shrink-0" aria-hidden="true" />
                  <span>{badgeText}</span>
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <div className="text-lg font-mono font-bold tabular-nums text-[var(--price)] leading-tight">
                {formatTHB(price)}
              </div>
              {sublabel && (
                <div className="hidden sm:block text-[11px] text-[var(--text-muted)] truncate">
                  {sublabel}
                </div>
              )}
            </div>
            {sublabel && (
              <div className="sm:hidden text-[11px] text-[var(--text-muted)] truncate">
                {sublabel}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showSecondary && (
            <Button
              type="button"
              variant={secondaryVariant}
              size="default"
              disabled={secondaryDisabled}
              tabIndex={visible ? undefined : -1}
              onClick={onSecondaryClick}
              className="h-11 min-h-11 px-3 sm:px-4 shrink-0 text-xs sm:text-sm focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-0"
            >
              {secondaryLabel}
            </Button>
          )}

          <Button
            type="button"
            variant="default"
            size="lg"
            disabled={disabled}
            tabIndex={visible ? undefined : -1}
            onClick={onCtaClick}
            className="px-4 sm:px-5 py-2.5 h-11 min-h-11 shrink-0 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-0"
          >
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

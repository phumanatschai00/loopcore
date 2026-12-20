"use client";

import React from "react";
import Image from "next/image";
import {
  Award,
  Box,
  CheckCircle2,
  CircuitBoard,
  Cpu,
  ExternalLink,
  Fan,
  Gauge,
  HardDrive,
  Layers,
  MemoryStick,
  Monitor,
  ShieldCheck,
  Sparkles,
  Thermometer,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { RichOverviewItem } from "@/lib/product-schema";
import { cn } from "@/lib/utils";

export interface ProductRichOverviewProps {
  brand: string;
  description?: string;
  richOverview?: RichOverviewItem[];
  officialUrl?: string;
  fallbackHighlights?: Array<{ label: string; value: string }>;
  className?: string;
}

const ICON_MAP: Record<string, LucideIcon> = {
  award: Award,
  box: Box,
  check: CheckCircle2,
  checkcircle2: CheckCircle2,
  circuitboard: CircuitBoard,
  cooling: Fan,
  cpu: Cpu,
  fan: Fan,
  gauge: Gauge,
  gpu: Gauge,
  harddrive: HardDrive,
  layers: Layers,
  mainboard: CircuitBoard,
  memory: MemoryStick,
  memorystick: MemoryStick,
  monitor: Monitor,
  performance: Gauge,
  power: Zap,
  psu: Zap,
  ram: MemoryStick,
  shield: ShieldCheck,
  shieldcheck: ShieldCheck,
  sparkles: Sparkles,
  ssd: HardDrive,
  storage: HardDrive,
  temp: Thermometer,
  thermometer: Thermometer,
  warranty: ShieldCheck,
  wifi: Wifi,
  zap: Zap,
};

const FALLBACK_ICONS: LucideIcon[] = [Gauge, Layers, ShieldCheck, Sparkles];

function resolveOverviewIcon(iconName: string | undefined, index: number): LucideIcon {
  if (iconName) {
    const key = iconName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (ICON_MAP[key]) {
      return ICON_MAP[key];
    }
  }
  return FALLBACK_ICONS[index % FALLBACK_ICONS.length];
}

function getSafeExternalUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function isContainProductImage(url: string): boolean {
  const lower = url.toLowerCase();
  return lower.startsWith("/images/products/") || lower.endsWith(".svg");
}

export function ProductRichOverview({
  brand,
  description,
  richOverview = [],
  officialUrl,
  fallbackHighlights = [],
  className,
}: ProductRichOverviewProps) {
  const trimmedDescription = description?.trim() ?? "";
  const safeOfficialUrl = getSafeExternalUrl(officialUrl);

  const visualItems = richOverview.filter((item) => Boolean(item.image_url?.trim()));
  const textItems = richOverview.filter((item) => !item.image_url?.trim());

  const showHighlightCards = textItems.length > 0;
  const showFallbackCards = !showHighlightCards && fallbackHighlights.length > 0;
  const hasAnyContent =
    Boolean(trimmedDescription) ||
    showHighlightCards ||
    showFallbackCards ||
    visualItems.length > 0 ||
    Boolean(safeOfficialUrl);

  if (!hasAnyContent) {
    return null;
  }

  return (
    <section
      aria-labelledby="product-overview-heading"
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:p-8 space-y-6",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--grade-a-text)]">
            <ShieldCheck className="size-3.5 shrink-0" aria-hidden="true" />
            <span>ข้อมูลจากผู้ผลิตอย่างเป็นทางการ • {brand}</span>
          </div>
          <h2 id="product-overview-heading" className="type-h2 text-[var(--text)]">
            รายละเอียดสินค้า
          </h2>
        </div>

        {safeOfficialUrl && (
          <a
            href={safeOfficialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] text-sm font-medium text-[var(--text)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-[border-color,background-color] duration-150 shrink-0"
          >
            <span>สเปกทางการจากผู้ผลิต</span>
            <ExternalLink className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          </a>
        )}
      </div>

      {trimmedDescription && (
        <p className="max-w-4xl text-sm sm:text-base leading-relaxed text-[var(--text-muted)]">
          {trimmedDescription}
        </p>
      )}

      {showHighlightCards && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {textItems.slice(0, 4).map((item, idx) => {
            const Icon = resolveOverviewIcon(item.icon, idx);
            return (
              <article
                key={`${item.title}-${idx}`}
                className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex size-9 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] text-[var(--grade-a-text)] shrink-0">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  {item.metric && (
                    <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-mono font-semibold tabular-nums text-[var(--text)] whitespace-nowrap">
                      {item.metric}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {item.subtitle && (
                    <p className="text-xs font-medium text-[var(--grade-a-text)]">{item.subtitle}</p>
                  )}
                  <h3 className="text-sm font-semibold text-[var(--text)] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-muted)]">
                    {item.body}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showHighlightCards && textItems.length > 4 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
          {textItems.slice(4).map((item, idx) => {
            const Icon = resolveOverviewIcon(item.icon, idx + 4);
            return (
              <article
                key={`${item.title}-extra-${idx}`}
                className="flex items-start gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--bg)] p-4"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--grade-a-text)] shrink-0 mt-0.5">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[var(--text)]">{item.title}</h3>
                    {item.metric && (
                      <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-xs font-mono font-semibold tabular-nums text-[var(--text)]">
                        {item.metric}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="text-xs text-[var(--grade-a-text)]">{item.subtitle}</p>
                  )}
                  <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-muted)]">
                    {item.body}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showFallbackCards && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {fallbackHighlights.slice(0, 4).map((item, idx) => {
            const Icon = resolveOverviewIcon(item.label, idx);
            return (
              <div
                key={`${item.label}-${idx}`}
                className="flex flex-col gap-2.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] text-[var(--grade-a-text)] shrink-0">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">{item.label}</p>
                  <p className="text-sm font-mono font-semibold tabular-nums text-[var(--text)] break-words">
                    {item.value}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {visualItems.length > 0 && (
        <div className="space-y-4">
          {visualItems.map((item, idx) => {
            const imageUrl = item.image_url!.trim();
            const isContain = isContainProductImage(imageUrl);
            const Icon = resolveOverviewIcon(item.icon, idx);
            const isReversed = idx % 2 === 1;

            return (
              <article
                key={`${item.title}-visual-${idx}`}
                className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)]"
              >
                <div
                  className={cn(
                    "relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--bg)] lg:col-span-5 lg:aspect-auto lg:min-h-[220px] lg:border-b-0",
                    isReversed ? "lg:order-2 lg:border-l" : "lg:border-r"
                  )}
                >
                  <Image
                    src={imageUrl}
                    alt={item.image_alt?.trim() || item.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className={isContain ? "object-contain p-3" : "object-cover"}
                  />
                </div>

                <div
                  className={cn(
                    "flex flex-col justify-center gap-3 p-5 sm:p-6 lg:col-span-7",
                    isReversed && "lg:order-1"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex size-8 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] text-[var(--grade-a-text)] shrink-0">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    {item.subtitle && (
                      <span className="text-xs font-medium text-[var(--grade-a-text)]">
                        {item.subtitle}
                      </span>
                    )}
                    {item.metric && (
                      <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--bg)] px-2.5 py-0.5 text-xs font-mono font-semibold tabular-nums text-[var(--text)]">
                        {item.metric}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base sm:text-lg font-semibold text-[var(--text)] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[var(--text-muted)]">{item.body}</p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

"use client";

import React from "react";
import {
  Box,
  CircuitBoard,
  Cpu,
  Fan,
  Gamepad2,
  HardDrive,
  Layers,
  MemoryStick,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { PrebuiltComponentSpec, PrebuiltPartKey } from "@/lib/product-schema";
import { formatWarrantyLabel } from "@/lib/standards";
import { cn } from "@/lib/utils";

export interface ProductPrebuiltSpecsProps {
  components: PrebuiltComponentSpec[];
  productName?: string;
  className?: string;
}

const PART_ICON_MAP: Record<PrebuiltPartKey, LucideIcon> = {
  cpu: Cpu,
  mainboard: CircuitBoard,
  gpu: Gamepad2,
  ram: MemoryStick,
  storage: HardDrive,
  psu: Zap,
  case: Box,
  cooling: Fan,
};

const PART_ORDER: Record<PrebuiltPartKey, number> = {
  cpu: 0,
  mainboard: 1,
  gpu: 2,
  ram: 3,
  storage: 4,
  psu: 5,
  case: 6,
  cooling: 7,
};

function getConditionSublabel(part: PrebuiltComponentSpec): string {
  if (part.conditionType === "used_certified") {
    return "LOOP Certified";
  }
  if (part.conditionType === "clearance") {
    return "สินค้าตามสภาพ";
  }
  return "มือหนึ่ง";
}

export function ProductPrebuiltSpecs({
  components,
  productName,
  className,
}: ProductPrebuiltSpecsProps) {
  if (!components || components.length === 0) {
    return null;
  }

  const ordered = [...components].sort(
    (a, b) => (PART_ORDER[a.key] ?? 99) - (PART_ORDER[b.key] ?? 99)
  );

  const certifiedCount = ordered.filter((p) => p.conditionType === "used_certified").length;
  const newCount = ordered.filter((p) => p.conditionType === "new").length;

  return (
    <section
      aria-labelledby="prebuilt-specs-heading"
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--grade-a-text)]">
            <Layers className="size-3.5 shrink-0" aria-hidden="true" />
            <span>รายการชิ้นส่วนภายในเครื่อง</span>
          </div>
          <h2 id="prebuilt-specs-heading" className="type-h2 text-[var(--text)]">
            สเปกฮาร์ดแวร์ทั้ง {ordered.length} ชิ้นส่วน
          </h2>
          {productName && (
            <p className="text-xs text-[var(--text-muted)] truncate">{productName}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {newCount > 0 && (
            <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text)] whitespace-nowrap">
              มือหนึ่ง <span className="ml-1 font-mono tabular-nums">{newCount}</span>
            </span>
          )}
          {certifiedCount > 0 && (
            <span className="inline-flex items-center rounded-full border border-[var(--grade-a)]/40 bg-[var(--grade-a-bg)] px-2.5 py-1 text-xs font-medium text-[var(--grade-a-text)] whitespace-nowrap">
              LOOP Certified <span className="ml-1 font-mono tabular-nums">{certifiedCount}</span>
            </span>
          )}
        </div>
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs font-medium text-[var(--text-muted)]">
              <th scope="col" className="px-6 py-3 w-[180px]">
                หมวดหมู่
              </th>
              <th scope="col" className="px-4 py-3">
                รุ่น / สเปก
              </th>
              <th scope="col" className="px-4 py-3 w-[210px]">
                สภาพชิ้นส่วน
              </th>
              <th scope="col" className="px-6 py-3 w-[190px] text-right">
                การรับประกัน
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {ordered.map((part, idx) => {
              const Icon = PART_ICON_MAP[part.key] ?? Layers;
              const warrantyLabel = formatWarrantyLabel(part.warrantyType, part.warrantyDays);
              const conditionSublabel = getConditionSublabel(part);

              return (
                <tr
                  key={`${part.key}-${idx}`}
                  className="bg-[var(--surface)] hover:bg-[var(--surface-elevated)]/60 transition-[background-color] duration-150"
                >
                  <td className="px-6 py-3.5 align-middle">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex size-8 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] shrink-0">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-medium text-[var(--text-muted)] whitespace-nowrap">
                        {part.categoryTh}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <span className="text-sm font-medium text-[var(--text)] break-words">
                      {part.model}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge
                        conditionType={part.conditionType}
                        conditionGrade={part.conditionGrade}
                        warrantyType={part.warrantyType}
                        warrantyDays={part.warrantyDays}
                        compact
                      />
                      <span className="text-[11px] text-[var(--text-muted)] pl-0.5">
                        {conditionSublabel}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-3.5 align-middle text-right">
                    <span className="text-sm font-mono tabular-nums text-[var(--text)] whitespace-nowrap">
                      {warrantyLabel}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked List (no horizontal overflow on 375px) */}
      <ul className="divide-y divide-[var(--border)] md:hidden">
        {ordered.map((part, idx) => {
          const Icon = PART_ICON_MAP[part.key] ?? Layers;
          const warrantyLabel = formatWarrantyLabel(part.warrantyType, part.warrantyDays);
          const conditionSublabel = getConditionSublabel(part);

          return (
            <li key={`${part.key}-m-${idx}`} className="p-4 space-y-2.5 bg-[var(--surface)]">
              <div className="flex items-start gap-3 min-w-0">
                <span className="inline-flex size-9 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)] shrink-0 mt-0.5">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-medium text-[var(--text-muted)]">{part.categoryTh}</p>
                  <p className="text-sm font-semibold text-[var(--text)] leading-snug break-words">
                    {part.model}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pl-12">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    conditionType={part.conditionType}
                    conditionGrade={part.conditionGrade}
                    warrantyType={part.warrantyType}
                    warrantyDays={part.warrantyDays}
                    compact
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">{conditionSublabel}</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text)]">
                  {warrantyLabel}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

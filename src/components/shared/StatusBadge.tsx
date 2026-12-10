"use client";

import React from "react";
import { ShieldCheck, Sparkles, Tag } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatWarrantyLabel,
  normalizeCondition,
  type WarrantyType,
} from "@/lib/standards";

export interface StatusBadgeProps {
  conditionType?: string | null;
  conditionGrade?: string | null;
  warrantyType?: WarrantyType | string | null;
  warrantyDays?: number;
  compact?: boolean;
  className?: string;
}

/**
 * Unified single pill combining condition grade and warranty coverage.
 * Muted status tokens only (green A, blue B, amber C, slate Clearance, neutral New).
 */
export function StatusBadge({
  conditionType,
  conditionGrade,
  warrantyType,
  warrantyDays = 0,
  compact = false,
  className,
}: StatusBadgeProps) {
  const canonical = normalizeCondition(conditionType);
  const isClearance = canonical === "clearance" || conditionGrade === "Clearance";
  const isCertified = !isClearance && canonical === "certified";

  let badgeClass = "badge-new";
  let label = "";
  let Icon = Sparkles;

  if (isClearance) {
    badgeClass = "badge-clearance";
    Icon = Tag;
    label = compact
      ? "Clearance • ไม่มีประกันร้าน"
      : "Clearance • ไม่มีประกันร้าน (คืนได้ 7 วัน)";
  } else if (isCertified) {
    Icon = ShieldCheck;
    if (conditionGrade === "B") badgeClass = "badge-grade-b";
    else if (conditionGrade === "C") badgeClass = "badge-grade-c";
    else badgeClass = "badge-grade-a";

    const gradeText =
      conditionGrade === "A" || conditionGrade === "B" || conditionGrade === "C"
        ? `เกรด ${conditionGrade}`
        : "LOOP Certified";
    const warrantyText = formatWarrantyLabel(warrantyType ?? "shop", warrantyDays);
    label = compact ? gradeText : `${gradeText} • ${warrantyText}`;
  } else {
    const warrantyText = formatWarrantyLabel(warrantyType ?? "official", warrantyDays);
    label = compact ? "สินค้าใหม่" : `สินค้าใหม่ • ${warrantyText}`;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium leading-none whitespace-nowrap",
        badgeClass,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ConsentCheckboxProps {
  id?: string;
  variant?: "pdpa" | "clearance" | "custom";
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  required?: boolean;
  className?: string;
}

const DEFAULT_COPY: Record<"pdpa" | "clearance" | "custom", { label: string; description?: string }> = {
  pdpa: {
    label: "ยินยอมตามนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)",
    description: "ใช้ข้อมูลเพื่อยืนยันตัวตน จัดส่งสินค้า ออกใบรับประกัน และแจ้งสถานะงานเท่านั้น",
  },
  clearance: {
    label: "รับทราบเงื่อนไขสินค้า Clearance: มีตำหนิหรืออุปกรณ์ไม่ครบ ไม่มีประกันร้าน",
    description: "สามารถคืนสินค้าได้ภายใน 7 วันหากเครื่องหรืออุปกรณ์ใช้งานไม่ได้ตามปกติ",
  },
  custom: {
    label: "ยืนยันรับทราบเงื่อนไข",
  },
};

export function ConsentCheckbox({
  id,
  variant = "custom",
  checked,
  onChange,
  label,
  description,
  required = true,
  className,
}: ConsentCheckboxProps) {
  const fallback = DEFAULT_COPY[variant];
  const resolvedLabel = label ?? fallback.label;
  const resolvedDesc = description ?? fallback.description;
  const isClearanceWarning = variant === "clearance" && !checked;

  return (
    <label
      htmlFor={id}
      className={cn(
        "rounded-[var(--radius-card)] border p-3.5 flex items-start gap-3 text-xs cursor-pointer transition",
        isClearanceWarning
          ? "bg-[color-mix(in_srgb,var(--grade-c)_10%,var(--surface))] border-[color-mix(in_srgb,var(--grade-c)_45%,transparent)]"
          : "bg-[var(--surface)] border-[var(--border)] hover:border-[var(--text-muted)]/50",
        className
      )}
    >
      <input
        id={id}
        type="checkbox"
        required={required}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--primary)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      />
      <span className="space-y-1 min-w-0">
        <span className="block font-semibold text-[var(--text)] leading-snug">
          {resolvedLabel}
          {required && <span className="text-[var(--danger-text)] ml-1">*</span>}
        </span>
        {resolvedDesc && (
          <span className="block text-[var(--text-muted)] leading-relaxed">
            {resolvedDesc}
          </span>
        )}
      </span>
    </label>
  );
}

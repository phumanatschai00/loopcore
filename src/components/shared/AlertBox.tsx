"use client";

import React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertBoxVariant = "info" | "success" | "warning" | "error";

export interface AlertBoxProps {
  variant?: AlertBoxVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CONFIG: Record<
  AlertBoxVariant,
  { icon: typeof Info; container: string; titleColor: string }
> = {
  info: {
    icon: Info,
    container:
      "bg-[color-mix(in_srgb,var(--grade-b)_12%,var(--surface))] border-[color-mix(in_srgb,var(--grade-b)_40%,transparent)] text-[var(--text)]",
    titleColor: "text-[#7DB8EC]",
  },
  success: {
    icon: CheckCircle2,
    container:
      "bg-[color-mix(in_srgb,var(--grade-a)_12%,var(--surface))] border-[color-mix(in_srgb,var(--grade-a)_40%,transparent)] text-[var(--text)]",
    titleColor: "text-[#6EE7A2]",
  },
  warning: {
    icon: AlertTriangle,
    container:
      "bg-[color-mix(in_srgb,var(--grade-c)_12%,var(--surface))] border-[color-mix(in_srgb,var(--grade-c)_40%,transparent)] text-[var(--text)]",
    titleColor: "text-[#E5BA58]",
  },
  error: {
    icon: AlertCircle,
    container:
      "bg-[color-mix(in_srgb,var(--danger)_12%,var(--surface))] border-[color-mix(in_srgb,var(--danger)_40%,transparent)] text-[var(--text)]",
    titleColor: "text-[#F48387]",
  },
};

export function AlertBox({
  variant = "info",
  title,
  children,
  className,
}: AlertBoxProps) {
  const cfg = VARIANT_CONFIG[variant];
  const Icon = cfg.icon;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "loop-slide-right rounded-[var(--radius-card)] border p-4 flex items-start gap-3 text-sm",
        cfg.container,
        className
      )}
    >
      <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", cfg.titleColor)} />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <div className={cn("font-semibold", cfg.titleColor)}>{title}</div>}
        <div className="text-[var(--text)]/90 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

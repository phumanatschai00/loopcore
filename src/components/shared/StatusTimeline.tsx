"use client";

import React from "react";
import { Check, CircleDot, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WORK_STATUS_FULL_STEPS,
  WORK_STATUS_TRADE_IN_STEPS,
  type WorkStatusStepMeta,
} from "@/lib/work-status";

export interface WorkHistoryEntry {
  new_work_status: string;
  note?: string;
  created_at: string;
}

export interface StatusTimelineProps {
  mode?: "full" | "trade_in";
  currentStatus: string;
  history?: WorkHistoryEntry[];
  className?: string;
}

function formatShortTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function StatusTimeline({
  mode = "full",
  currentStatus,
  history = [],
  className,
}: StatusTimelineProps) {
  const steps: WorkStatusStepMeta[] =
    mode === "trade_in" ? WORK_STATUS_TRADE_IN_STEPS : WORK_STATUS_FULL_STEPS;

  const isCancelled = currentStatus === "cancelled";
  const currentIdx = steps.findIndex((s) => s.key === currentStatus);

  const historyByStatus = new Map<string, WorkHistoryEntry>();
  for (const h of history) {
    historyByStatus.set(h.new_work_status, h);
  }

  return (
    <div className={cn("space-y-4", className)}>
      {isCancelled && (
        <div className="rounded-[var(--radius-card)] border border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))] px-4 py-3 flex items-center gap-2.5 text-sm text-[var(--danger-text)]">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>รายการนี้ถูกยกเลิกแล้ว</span>
        </div>
      )}

      <div
        className={cn(
          "grid grid-cols-1 gap-3",
          mode === "trade_in" ? "md:grid-cols-6" : "md:grid-cols-7"
        )}
      >
        {steps.map((step, idx) => {
          const isCompleted = !isCancelled && currentIdx > idx;
          const isCurrent = !isCancelled && currentIdx === idx;
          const hist = historyByStatus.get(step.key);

          return (
            <div
              key={step.key}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={cn(
                "loop-fade-up rounded-[var(--radius-card)] border p-3 flex md:flex-col items-start gap-2.5 transition-colors duration-200",
                isCurrent
                  ? "bg-[var(--surface-elevated)] border-[var(--border-strong)]"
                  : isCompleted
                    ? "bg-[var(--surface)] border-[color-mix(in_srgb,var(--grade-a)_40%,transparent)]"
                    : "bg-[var(--surface)]/60 border-[var(--border)] opacity-75"
              )}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={cn(
                    "h-6 w-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold border transition-transform duration-200",
                    isCurrent
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                      : isCompleted
                        ? "bg-[color-mix(in_srgb,var(--grade-a)_20%,transparent)] text-[var(--grade-a-text)] border-[var(--grade-a)]/50"
                        : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)]"
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : isCurrent ? (
                    <CircleDot className="w-3.5 h-3.5" />
                  ) : (
                    step.step
                  )}
                </span>
              </div>

              <div className="min-w-0 space-y-0.5">
                <div
                  className={cn(
                    "text-xs font-semibold leading-snug",
                    isCurrent || isCompleted ? "text-[var(--text)]" : "text-[var(--text-muted)]"
                  )}
                >
                  {step.labelTh}
                </div>
                {hist?.created_at && (
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {formatShortTimestamp(hist.created_at)}
                  </div>
                )}
                {hist?.note && (
                  <div className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                    {hist.note}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

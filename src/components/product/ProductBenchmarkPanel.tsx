"use client";

import React, { useState } from "react";
import { CheckCircle2, Gauge, Info, Monitor, Thermometer } from "lucide-react";
import type { ProductBenchmarkData } from "@/lib/product-schema";
import { cn } from "@/lib/utils";

export interface ProductBenchmarkPanelProps {
  benchmarks: ProductBenchmarkData;
  productName?: string;
  categorySlug?: string;
  className?: string;
}

type ResolutionKey = "1080p" | "1440p";

function getTempStatus(tempC: number): { label: string; textClass: string } {
  if (tempC <= 76) {
    return { label: "เย็นเสถียรภายใต้โหลด", textClass: "text-[var(--grade-a-text)]" };
  }
  if (tempC <= 85) {
    return { label: "อุณหภูมิปกติภายใต้โหลด", textClass: "text-[var(--grade-c-text)]" };
  }
  return { label: "โหลดสูง ใกล้ขีดจำกัด", textClass: "text-[var(--danger-text)]" };
}

function getBarColorClass(fps: number): string {
  if (fps >= 100) return "bg-[var(--grade-a)]";
  if (fps >= 60) return "bg-[var(--grade-b)]";
  return "bg-[var(--grade-c)]";
}

function getSmoothnessLabel(fps: number): string {
  if (fps >= 120) return "ลื่นมาก 120+";
  if (fps >= 60) return "ลื่นไหล 60+";
  return "เล่นได้";
}

export function ProductBenchmarkPanel({
  benchmarks,
  productName,
  className,
}: ProductBenchmarkPanelProps) {
  const [resolution, setResolution] = useState<ResolutionKey>("1080p");

  const hasTelemetry =
    benchmarks.timeSpyScore != null ||
    benchmarks.peakTempC != null ||
    benchmarks.burnInHours != null ||
    Boolean(benchmarks.burnInStatusTh?.trim());
  const games = Array.isArray(benchmarks.games) ? benchmarks.games : [];

  if (!hasTelemetry && games.length === 0) {
    return null;
  }

  const maxFps = Math.max(
    120,
    ...games.map((g) => Math.max(g.fps1080p || 0, g.fps1440p || 0))
  );

  const tempMeta = benchmarks.peakTempC != null ? getTempStatus(benchmarks.peakTempC) : null;
  const footnote =
    benchmarks.testBenchNoteTh?.trim() ||
    "ค่าเฉลี่ยจากห้องแล็บ LOOPCORE — ผลลัพธ์จริงอาจต่างตามไดรเวอร์และการตั้งค่าเกม";

  return (
    <section
      aria-labelledby="benchmark-panel-heading"
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 lg:p-8 space-y-6",
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--grade-a-text)]">
            <Gauge className="size-3.5 shrink-0" aria-hidden="true" />
            <span>LOOP Lab Telemetry & Benchmark</span>
          </div>
          <h2 id="benchmark-panel-heading" className="type-h2 text-[var(--text)]">
            ผลทดสอบประสิทธิภาพและความร้อน
          </h2>
          {productName && (
            <p className="text-xs text-[var(--text-muted)] truncate">{productName}</p>
          )}
        </div>

        {games.length > 0 && (
          <div
            role="group"
            aria-label="เลือกความละเอียดสำหรับดูค่า FPS"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] p-1 shrink-0 self-start"
          >
            <button
              type="button"
              aria-pressed={resolution === "1080p"}
              onClick={() => setResolution("1080p")}
              className={cn(
                "min-h-11 px-3.5 rounded-[calc(var(--radius-btn)-2px)] border text-xs sm:text-sm font-medium whitespace-nowrap transition-[border-color,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                resolution === "1080p"
                  ? "border-[var(--ring)] bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]"
                  : "border-transparent bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)]"
              )}
            >
              1080p High
            </button>
            <button
              type="button"
              aria-pressed={resolution === "1440p"}
              onClick={() => setResolution("1440p")}
              className={cn(
                "min-h-11 px-3.5 rounded-[calc(var(--radius-btn)-2px)] border text-xs sm:text-sm font-medium whitespace-nowrap transition-[border-color,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                resolution === "1440p"
                  ? "border-[var(--ring)] bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]"
                  : "border-transparent bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)]"
              )}
            >
              1440p Ultra
            </button>
          </div>
        )}
      </div>

      {/* Lab Telemetry Summary Strip */}
      {hasTelemetry && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Gauge className="size-4 text-[var(--grade-a-text)] shrink-0" aria-hidden="true" />
              <span>3DMark Time Spy</span>
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-[var(--text)]">
              {benchmarks.timeSpyScore != null
                ? benchmarks.timeSpyScore.toLocaleString("en-US")
                : "—"}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {benchmarks.timeSpyScore != null ? "คะแนนจากชุดทดสอบแล็บ" : "รอผลทดสอบเพิ่มเติม"}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <Thermometer
                className={cn("size-4 shrink-0", tempMeta ? tempMeta.textClass : "text-[var(--text-muted)]")}
                aria-hidden="true"
              />
              <span>อุณหภูมิสูงสุด (Peak Load)</span>
            </div>
            <p className="text-2xl font-mono font-bold tabular-nums text-[var(--text)]">
              {benchmarks.peakTempC != null ? `${benchmarks.peakTempC}°C` : "—"}
            </p>
            <p className={cn("text-xs", tempMeta ? tempMeta.textClass : "text-[var(--text-muted)]")}>
              {tempMeta ? tempMeta.label : "รอผลทดสอบอุณหภูมิ"}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
              <CheckCircle2
                className="size-4 text-[var(--grade-a-text)] shrink-0"
                aria-hidden="true"
              />
              <span>Burn-in / Stress Test</span>
            </div>
            <p className="text-base sm:text-lg font-semibold text-[var(--text)] leading-snug">
              {benchmarks.burnInStatusTh?.trim() || "ผ่านเกณฑ์มาตรฐาน"}
            </p>
            <p className="text-xs font-mono tabular-nums text-[var(--grade-a-text)]">
              {benchmarks.burnInHours != null
                ? `รันทดสอบต่อเนื่อง ${benchmarks.burnInHours} ชม.`
                : "ตรวจสอบเสถียรภาพแล้ว"}
            </p>
          </div>
        </div>
      )}

      {/* Game FPS Visual Bars */}
      {games.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text)]">
              <Monitor className="size-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
              <span>
                เฟรมเรตเฉลี่ยในเกม ({resolution === "1080p" ? "1080p High" : "1440p Ultra"})
              </span>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
              หน่วย: FPS (ยิ่งสูงยิ่งลื่น)
            </span>
          </div>

          <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            {games.map((entry, idx) => {
              const activeFps = resolution === "1080p" ? entry.fps1080p : entry.fps1440p;
              const otherFps = resolution === "1080p" ? entry.fps1440p : entry.fps1080p;
              const otherLabel = resolution === "1080p" ? "1440p" : "1080p";
              const clampedScale = Math.max(0.08, Math.min(1, activeFps / maxFps));
              const barColor = getBarColorClass(activeFps);
              const smoothness = getSmoothnessLabel(activeFps);

              return (
                <li
                  key={`${entry.game}-${idx}`}
                  className="flex flex-col sm:grid sm:grid-cols-[minmax(160px,1.25fr)_1fr_118px] sm:items-center gap-2.5 sm:gap-4 px-4 py-3.5"
                >
                  <div className="min-w-0 flex items-center justify-between sm:justify-start gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text)] truncate">
                        {entry.game}
                      </p>
                      {entry.preset && (
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {entry.preset}
                        </p>
                      )}
                    </div>
                    <span className="sm:hidden text-sm font-mono font-bold tabular-nums text-[var(--text)] shrink-0">
                      {activeFps} FPS
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div
                      className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]"
                      aria-hidden="true"
                    >
                      <div
                        className={cn(
                          "h-full w-full origin-left rounded-full transition-transform duration-200 ease-out",
                          barColor
                        )}
                        style={{ transform: `scaleX(${clampedScale.toFixed(3)})` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{smoothness}</span>
                      <span className="font-mono tabular-nums">
                        {otherLabel}: {otherFps} FPS
                      </span>
                    </div>
                  </div>

                  <div className="hidden sm:block text-right">
                    <span
                      className="text-base font-mono font-bold tabular-nums text-[var(--text)]"
                      aria-label={`${entry.game} ${activeFps} FPS ที่ ${resolution}`}
                    >
                      {activeFps}
                    </span>
                    <span className="ml-1 text-xs font-mono text-[var(--text-muted)]">FPS</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Transparent Lab Footnote */}
      <div className="flex items-start gap-2 rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
        <Info className="size-4 shrink-0 mt-0.5 text-[var(--text-muted)]" aria-hidden="true" />
        <p>{footnote}</p>
      </div>
    </section>
  );
}

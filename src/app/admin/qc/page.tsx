"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { ClipboardCheck, Flame, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatTHB } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface QcProduct {
  id: string;
  sku: string;
  name_th: string;
  brand: string;
  condition_type: "used_certified" | "clearance";
  condition_grade: "A" | "B" | "C" | "Clearance" | null;
  warranty_type: "official" | "shop" | "none";
  warranty_days: number;
  qc_passed: boolean;
  inspection_score: number | null;
  inspection_summary: string;
  test_results: {
    burn_in_hours?: number;
    max_temp_c?: number;
    time_spy?: number;
    lab_points_passed?: number;
    qc_inspector?: string;
  };
  sale_price: number;
  stock_qty: number;
  image_url: string;
}

export default function AdminQcPage() {
  const { t } = useApp();
  const [qcQueue, setQcQueue] = useState<QcProduct[]>([]);
  const [selected, setSelected] = useState<QcProduct | null>(null);
  const [grade, setGrade] = useState<"A" | "B" | "C" | "Clearance">("A");
  const [burnInHours, setBurnInHours] = useState(24);
  const [maxTempC, setMaxTempC] = useState(66);
  const [timeSpyScore, setTimeSpyScore] = useState(12500);
  const [pointsPassed, setPointsPassed] = useState(32);
  const [inspectionScore, setInspectionScore] = useState(96);
  const [qcPassed, setQcPassed] = useState(true);
  const [summary, setSummary] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    const res = await fetch("/api/admin/qc");
    if (res.ok) {
      const d = await res.json();
      setQcQueue(d.qcQueue || []);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/qc")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setQcQueue(d.qcQueue || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openEditor = (p: QcProduct) => {
    setSelected(p);
    setGrade(p.condition_grade || "A");
    setBurnInHours(Number(p.test_results?.burn_in_hours ?? 24));
    setMaxTempC(Number(p.test_results?.max_temp_c ?? 68));
    setTimeSpyScore(Number(p.test_results?.time_spy ?? 0));
    setPointsPassed(Number(p.test_results?.lab_points_passed ?? 32));
    setInspectionScore(Number(p.inspection_score ?? 95));
    setQcPassed(Boolean(p.qc_passed));
    setSummary(p.inspection_summary || "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/qc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selected.id,
          conditionGrade: grade,
          burnInHours: Number(burnInHours),
          maxTempC: Number(maxTempC),
          timeSpyScore: Number(timeSpyScore),
          pointsPassed: Number(pointsPassed),
          inspectionScore: Number(inspectionScore),
          qcPassed,
          inspectionSummary: summary,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "บันทึกไม่สำเร็จ");
      } else {
        toast.success(d.message);
        setSelected(null);
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <ClipboardCheck className="w-6 h-6 text-[var(--grade-a-text)]" />
          {t("คิว QC & บันทึกผลเทสต์ Lab 32 จุด", "Technician Lab 32-Point QC Queue")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t(
            "บันทึกผล Burn-in 24 ชม., อุณหภูมิสูงสุด, คะแนน Benchmark และจัดเกรดสินค้า LOOP Certified / Clearance",
            "Record 24h burn-in, max temp, benchmark scores, and assign LOOP Certified / Clearance grades"
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {qcQueue.map((item) => (
          <div
            key={item.id}
            className="loop-glass rounded-2xl p-4 flex flex-col justify-between gap-3 border border-[var(--border)]"
          >
            <div className="space-y-2.5">
              <div className="flex items-start gap-3">
                <Image
                  src={item.image_url}
                  alt={item.name_th}
                  width={160}
                  height={120}
                  unoptimized
                  className="w-14 h-14 rounded-xl bg-[var(--bg)] object-contain p-1 shrink-0"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[var(--grade-b-text)]">{item.sku}</span>
                    {item.qc_passed ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--grade-a-text)]">
                        <CheckCircle2 className="w-3 h-3" /> QC Passed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-400">
                        <XCircle className="w-3 h-3" /> Pending QC
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-sm text-[var(--text)] line-clamp-2">{item.name_th}</div>
                  <StatusBadge
                    conditionType={item.condition_type}
                    conditionGrade={item.condition_grade}
                    warrantyType={item.warranty_type}
                    warrantyDays={item.warranty_days}
                    compact
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3 grid grid-cols-3 gap-2 text-center font-mono text-xs">
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Burn-in</div>
                  <div className="font-bold text-[var(--text)]">{item.test_results?.burn_in_hours ?? 0}h</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Max Temp</div>
                  <div className="font-bold text-[var(--grade-c-text)]">{item.test_results?.max_temp_c ?? "-"}°C</div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--text-muted)]">Lab Score</div>
                  <div className="font-bold text-[var(--grade-a-text)]">{item.inspection_score ?? "-"}/100</div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
              <span className="font-mono text-sm font-bold text-[var(--price)]">
                {formatTHB(item.sale_price)}
              </span>
              <button
                type="button"
                onClick={() => openEditor(item)}
                className="px-3.5 py-2 rounded-xl bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                บันทึกผล Lab 32 จุด
              </button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]">
          <DialogHeader>
            <DialogTitle>
              บันทึกผล QC Lab 32 จุด: <span className="font-mono text-[var(--grade-a-text)]">{selected?.sku}</span>
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">เกรดสินค้า (Grade)</label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value as typeof grade)}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                  >
                    <option value="A">เกรด A (ประกันร้าน 90 วัน)</option>
                    <option value="B">เกรด B (ประกันร้าน 60 วัน)</option>
                    <option value="C">เกรด C (ประกันร้าน 30 วัน)</option>
                    <option value="Clearance">Clearance (ไม่มีประกัน)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">ผ่าน Lab (0–32 จุด)</label>
                  <input
                    type="number"
                    min={0}
                    max={32}
                    value={pointsPassed}
                    onChange={(e) => setPointsPassed(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">Burn-in (ชั่วโมง)</label>
                  <input
                    type="number"
                    min={0}
                    max={168}
                    value={burnInHours}
                    onChange={(e) => setBurnInHours(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">อุณหภูมิสูงสุด (°C)</label>
                  <input
                    type="number"
                    min={20}
                    max={110}
                    value={maxTempC}
                    onChange={(e) => setMaxTempC(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">Time Spy / Benchmark</label>
                  <input
                    type="number"
                    min={0}
                    value={timeSpyScore}
                    onChange={(e) => setTimeSpyScore(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">คะแนนสภาพรวม (0–100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={inspectionScore}
                    onChange={(e) => setInspectionScore(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={qcPassed}
                  onChange={(e) => setQcPassed(e.target.checked)}
                  className="accent-[var(--grade-a)]"
                />
                <span>ยืนยันผ่านเกณฑ์มาตรฐาน QC 24 ชม. ของ LOOPCORE</span>
              </label>

              <div>
                <label className="text-xs text-[var(--text-muted)]">สรุปผลตรวจสภาพจากช่าง</label>
                <textarea
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer"
              >
                {saving ? "กำลังบันทึก..." : "บันทึกผลเทสต์ QC & อัปเดตเกรด"}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

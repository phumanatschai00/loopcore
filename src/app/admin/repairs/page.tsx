"use client";

import React, { useEffect, useState } from "react";
import { Wrench, Printer, Cpu, Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import {
  formatDate,
  formatTHB,
  REPAIR_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
} from "@/lib/format";
import { WORK_STATUS_FULL_STEPS, WORK_STATUS_LABELS } from "@/lib/work-status";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminRepair {
  id: string;
  repair_code: string;
  customer_name: string;
  customer_phone: string;
  service_type: string;
  device_description: string;
  symptom_description: string;
  appointment_date: string;
  appointment_slot: string;
  assigned_technician_id: string | null;
  technician_name: string | null;
  parts_cost: number;
  labor_cost: number;
  quoted_total: number;
  status: string;
  technician_notes: string;
}

interface AdminClaim {
  id: string;
  claim_code: string;
  customer_name: string;
  customer_phone: string;
  product_name: string;
  serial_number?: string;
  issue_description: string;
  work_status: string;
  warranty_route?: string;
  resolution_type?: string | null;
  technician_notes?: string;
}

export default function AdminRepairsPage() {
  const { lang, t } = useApp();
  const [repairs, setRepairs] = useState<AdminRepair[]>([]);
  const [claims, setClaims] = useState<AdminClaim[]>([]);
  const [technicians, setTechnicians] = useState<Array<{ id: string; full_name: string }>>([]);
  const [builds, setBuilds] = useState<Array<{ id: string; build_name: string; customer_name: string; total_price: number; estimated_wattage: number; customer_notes: string }>>([]);
  const [selected, setSelected] = useState<AdminRepair | null>(null);
  const [selectedClaim, setSelectedClaim] = useState<AdminClaim | null>(null);
  const [claimWorkStatus, setClaimWorkStatus] = useState("inspecting");
  const [claimResolution, setClaimResolution] = useState<string>("repair");
  const [claimNotes, setClaimNotes] = useState("");

  const [status, setStatus] = useState("received");
  const [techId, setTechId] = useState("");
  const [partsCost, setPartsCost] = useState(0);
  const [laborCost, setLaborCost] = useState(0);
  const [techNotes, setTechNotes] = useState("");
  const [historyNote, setHistoryNote] = useState("");

  const loadData = async () => {
    const res = await fetch("/api/admin/repairs");
    if (res.ok) {
      const d = await res.json();
      setRepairs(d.repairs || []);
      setClaims(d.claims || []);
      setTechnicians(d.technicians || []);
      setBuilds(d.submittedBuilds || []);
    }
  };

  const openClaim = (c: AdminClaim) => {
    setSelectedClaim(c);
    setClaimWorkStatus(c.work_status || "inspecting");
    setClaimResolution(c.resolution_type || "repair");
    setClaimNotes(c.technician_notes || "");
  };

  const saveClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClaim) return;
    const res = await fetch("/api/claims", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        claimId: selectedClaim.id,
        workStatus: claimWorkStatus,
        resolutionType: claimResolution || null,
        technicianNotes: claimNotes,
        note: claimNotes || undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Failed");
    else {
      toast.success(d.message);
      setSelectedClaim(null);
      loadData();
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/repairs")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setRepairs(d.repairs || []);
        setClaims(d.claims || []);
        setTechnicians(d.technicians || []);
        setBuilds(d.submittedBuilds || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openRepair = (r: AdminRepair) => {
    setSelected(r);
    setStatus(r.status);
    setTechId(r.assigned_technician_id || technicians[0]?.id || "");
    setPartsCost(r.parts_cost);
    setLaborCost(r.labor_cost);
    setTechNotes(r.technician_notes || "");
    setHistoryNote("");
  };

  const saveRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await fetch("/api/admin/repairs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repairId: selected.id,
        status,
        assignedTechnicianId: techId || null,
        partsCost: Number(partsCost),
        laborCost: Number(laborCost),
        technicianNotes: techNotes,
        historyNote: historyNote || undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Failed");
    else {
      toast.success(d.message);
      setSelected(null);
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <Wrench className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการงานซ่อม & ประกอบคอมพิวเตอร์", "Repair Lab & Assembly Management")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("มอบหมายช่าง ประเมินค่าอะไหล่/ค่าแรง อัปเดตสถานะ 7 ขั้นตอน พร้อมแจ้งเตือนลูกค้าอัตโนมัติ", "Assign technicians, quote parts & labor, manage 7-stage repair workflow, and notify customers")}
        </p>
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--text-muted)] text-left">
              <tr>
                <th className="p-3.5">{t("รหัสงานซ่อม", "Repair Code")}</th>
                <th className="p-3.5">{t("ลูกค้า / อุปกรณ์", "Customer / Device")}</th>
                <th className="p-3.5">{t("บริการ", "Service")}</th>
                <th className="p-3.5">{t("ช่างผู้รับผิดชอบ", "Technician")}</th>
                <th className="p-3.5 text-right">{t("ประเมินราคา", "Quoted")}</th>
                <th className="p-3.5">{t("สถานะ", "Status")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {repairs.map((r) => {
                const st = REPAIR_STATUS_LABELS[r.status] || REPAIR_STATUS_LABELS.received;
                return (
                  <tr key={r.id} className="hover:bg-[var(--surface-elevated)]/60">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-[var(--grade-b-text)]">{r.repair_code}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{formatDate(r.appointment_date, lang)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[var(--text)]">{r.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">{r.device_description}</div>
                    </td>
                    <td className="p-3.5 text-xs text-[var(--text-muted)]">
                      {SERVICE_TYPE_LABELS[r.service_type]?.[lang] || r.service_type}
                    </td>
                    <td className="p-3.5 text-xs text-[var(--text)]">{r.technician_name || "-"}</td>
                    <td className="p-3.5 text-right font-mono font-bold text-[var(--price)]">
                      {formatTHB(r.quoted_total)}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}>
                        {st[lang]}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openRepair(r)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border-strong)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t("อัปเดตงาน", "Update")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Warranty Claims Queue (7-Step Shared Work Status) */}
      {claims.length > 0 && (
        <div className="loop-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-[var(--text)] text-base flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--grade-a-text)]" />
            {t("คิวเคลมประกัน (สถานะกลาง 7 ขั้น)", "Warranty Claims Queue (7-Step Status)")}
          </h2>
          <div className="space-y-2.5 text-xs">
            {claims.map((c) => (
              <div
                key={c.id}
                className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[var(--grade-b-text)]">{c.claim_code}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[10px] font-semibold">
                      {WORK_STATUS_LABELS[c.work_status]?.labelTh || c.work_status}
                    </span>
                    {c.warranty_route && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] text-[10px] font-mono">
                        {c.warranty_route}
                      </span>
                    )}
                  </div>
                  <div className="font-semibold text-[var(--text)]">
                    {c.customer_name} • {c.product_name}
                  </div>
                  <div className="text-[var(--text-muted)]">{c.issue_description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => openClaim(c)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 text-xs font-bold shrink-0 cursor-pointer"
                >
                  อัปเดตเคลม
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submitted PC Builder Reviews */}
      {builds.length > 0 && (
        <div className="loop-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-[var(--text)] text-base flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[var(--text)]" />
            {t("สเปก PC Builder ที่ลูกค้าส่งให้ประเมิน", "Customer PC Builds Submitted for Lab Review")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {builds.map((b) => (
              <div key={b.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 text-xs space-y-1">
                <div className="flex justify-between font-bold text-[var(--text)]">
                  <span>{b.build_name}</span>
                  <span className="font-mono text-[var(--price)]">{formatTHB(b.total_price)}</span>
                </div>
                <div className="text-[var(--text-muted)]">{b.customer_name} • {b.estimated_wattage}W</div>
                {b.customer_notes && <div className="text-[var(--text-muted)]">Note: {b.customer_notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Claim Update Dialog */}
      <Dialog open={Boolean(selectedClaim)} onOpenChange={(o) => !o && setSelectedClaim(null)}>
        <DialogContent className="max-w-md bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]">
          <DialogHeader>
            <DialogTitle>
              อัปเดตใบเคลม: <span className="font-mono text-[var(--grade-a-text)]">{selectedClaim?.claim_code}</span>
            </DialogTitle>
          </DialogHeader>
          {selectedClaim && (
            <form onSubmit={saveClaim} className="space-y-4 text-xs sm:text-sm pt-2">
              <div>
                <label className="text-xs text-[var(--text-muted)]">สถานะ 7 ขั้น</label>
                <select
                  value={claimWorkStatus}
                  onChange={(e) => setClaimWorkStatus(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                >
                  {WORK_STATUS_FULL_STEPS.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.step}. {st.labelTh}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">แนวทางแก้ไข (Resolution)</label>
                <select
                  value={claimResolution}
                  onChange={(e) => setClaimResolution(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none"
                >
                  <option value="repair">ซ่อมแซม (Repair)</option>
                  <option value="replace">เปลี่ยนตัวใหม่ (Replace)</option>
                  <option value="refund">คืนเงิน/เครดิต (Refund)</option>
                  <option value="rejected">ไม่อยู่ในเงื่อนไขประกัน</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--text-muted)]">บันทึกช่างแจ้งลูกค้า</label>
                <textarea
                  rows={2}
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs"
                />
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer">
                บันทึกสถานะเคลม & แจ้ง LINE/Email
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Repair Update Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-xl bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{t("อัปเดตงานซ่อม", "Update Repair Job")}: <span className="text-[var(--grade-b-text)] font-mono">{selected?.repair_code}</span></span>
              <button type="button" onClick={() => window.print()} className="text-xs px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> {t("พิมพ์ใบรับซ่อม", "Print Ticket")}
              </button>
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <form onSubmit={saveRepair} className="space-y-4 pt-2 text-xs sm:text-sm">
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                <div className="font-bold text-[var(--text)]">{selected.device_description}</div>
                <div className="text-xs text-[var(--text-muted)]">{selected.symptom_description}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">{t("สถานะงานซ่อม", "Repair Status")}</label>
                  <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none">
                    {Object.entries(REPAIR_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v.th} ({v.en})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">{t("ช่างผู้รับผิดชอบ", "Assigned Technician")}</label>
                  <select value={techId} onChange={(e) => setTechId(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none">
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>{tech.full_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">{t("ค่าอะไหล่ (฿)", "Parts Cost (฿)")}</label>
                  <input type="number" value={partsCost} onChange={(e) => setPartsCost(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">{t("ค่าแรง / บริการ (฿)", "Labor Cost (฿)")}</label>
                  <input type="number" value={laborCost} onChange={(e) => setLaborCost(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono" />
                </div>
              </div>

              <div className="text-right text-sm font-mono font-bold text-[var(--price)]">
                {t("ยอดประเมินรวม:", "Total Quote:")} {formatTHB(Number(partsCost) + Number(laborCost))}
              </div>

              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("บันทึกช่างเทคนิค", "Technician Notes")}</label>
                <textarea rows={2} value={techNotes} onChange={(e) => setTechNotes(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs" />
              </div>

              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("ข้อความแจ้งลูกค้าใน Timeline", "Status Log Note for Customer")}</label>
                <input value={historyNote} onChange={(e) => setHistoryNote(e.target.value)} placeholder="เช่น ตรวจพบ PSU จ่ายไฟไม่นิ่ง กำลังเปลี่ยนอะไหล่..." className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs" />
              </div>

              <button type="submit" className="w-full py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer">
                {t("บันทึก & ส่งแจ้งเตือนลูกค้า", "Save & Notify Customer")}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

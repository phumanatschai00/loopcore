"use client";

import React, { useEffect, useState } from "react";
import { Users, Award, Coins, Edit3 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface CustomerRow {
  id: string;
  member_code: string;
  full_name: string;
  email: string;
  phone: string;
  tier: string;
  points: number;
  trade_in_credit: number;
  total_spent: number;
  orders_count: number;
  repairs_count: number;
  trade_ins_count: number;
  notes: string;
}

export default function AdminCustomersPage() {
  const { t } = useApp();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [tier, setTier] = useState("Standard");
  const [points, setPoints] = useState(0);
  const [credit, setCredit] = useState(0);
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    const res = await fetch("/api/admin/customers");
    if (res.ok) {
      const d = await res.json();
      setCustomers(d.customers || []);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/customers")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setCustomers(d.customers || []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openEdit = (c: CustomerRow) => {
    setEditing(c);
    setTier(c.tier);
    setPoints(c.points);
    setCredit(c.trade_in_credit);
    setNotes(c.notes || "");
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: editing.id,
        tier,
        points: Number(points),
        tradeInCredit: Number(credit),
        notes,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      setEditing(null);
      loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <Users className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการลูกค้าและสมาชิก (CRM)", "Customer Management")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("ดูรายชื่อสมาชิก ระดับ Member Tier คะแนนสะสม ยอด Trade-in Credit ประวัติซื้อ-ซ่อม และหมายเหตุลูกค้า", "View members, loyalty tiers, points, trade-in credits, order/repair history, and CRM notes")}
        </p>
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--text-muted)] text-left">
              <tr>
                <th className="p-3.5">{t("สมาชิก", "Member")}</th>
                <th className="p-3.5">{t("ระดับ", "Tier")}</th>
                <th className="p-3.5 text-center">{t("ซื้อ / ซ่อม / เทิร์น", "Orders / Repairs / Trade")}</th>
                <th className="p-3.5 text-right">{t("คะแนน", "Points")}</th>
                <th className="p-3.5 text-right">Trade-in Credit</th>
                <th className="p-3.5 text-right">{t("ยอดซื้อสะสม", "Total Spent")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-elevated)]">
                  <td className="p-3.5">
                    <div className="font-semibold text-[var(--text)]">{c.full_name}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">{c.member_code} • {c.email}</div>
                  </td>
                  <td className="p-3.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] text-xs font-bold inline-flex items-center gap-1">
                      <Award className="w-3 h-3" /> {c.tier}
                    </span>
                  </td>
                  <td className="p-3.5 text-center font-mono text-xs">
                    {c.orders_count} / {c.repairs_count} / {c.trade_ins_count}
                  </td>
                  <td className="p-3.5 text-right font-mono">{c.points.toLocaleString()}</td>
                  <td className="p-3.5 text-right font-mono text-[var(--grade-a-text)]">{formatTHB(c.trade_in_credit)}</td>
                  <td className="p-3.5 text-right font-mono font-bold text-[var(--text)]">{formatTHB(c.total_spent)}</td>
                  <td className="p-3.5 text-right">
                    <button type="button" onClick={() => openEdit(c)} className="p-2 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--grade-b-text)] cursor-pointer">
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]">
          <DialogHeader>
            <DialogTitle>{t("แก้ไขข้อมูลสมาชิก CRM", "Edit Member CRM")}: {editing?.full_name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4 pt-2 text-xs sm:text-sm">
            <div>
              <label className="text-xs text-[var(--text-muted)]">Member Tier</label>
              <select value={tier} onChange={(e) => setTier(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]">
                {["Standard", "Silver", "Gold", "Platinum"].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[var(--text-muted)]">{t("คะแนนสะสม", "Points")}</label>
                <input type="number" value={points} onChange={(e) => setPoints(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono" />
              </div>
              <div>
                <label className="text-xs text-[var(--grade-a-text)] flex items-center gap-1"><Coins className="w-3 h-3" /> Credit (฿)</label>
                <input type="number" value={credit} onChange={(e) => setCredit(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--grade-a)]/40 focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono" />
              </div>
            </div>
            <div>
              <label className="text-xs text-[var(--text-muted)]">{t("หมายเหตุลูกค้า (Staff Note)", "Staff Notes")}</label>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] text-xs" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer">
              {t("บันทึกข้อมูลสมาชิก", "Save Customer CRM")}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

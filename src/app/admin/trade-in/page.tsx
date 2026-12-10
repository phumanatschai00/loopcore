"use client";

import React, { useEffect, useState } from "react";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  Coins,
  PackagePlus,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime, formatTHB, TRADE_IN_STATUS_LABELS } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminTradeIn {
  id: string;
  request_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  member_code: string;
  status: string;
  estimated_min_value: number;
  estimated_max_value: number;
  offered_cash_price: number | null;
  bonus_percent: number;
  offered_credit_price: number | null;
  payout_type: string;
  dropoff_method: string;
  inspection_notes: string;
  kyc_full_name?: string;
  kyc_national_id_masked?: string;
  kyc_phone?: string;
  pdpa_consent_accepted?: boolean;
  return_requested?: boolean;
  counter_offer_reason?: string;
  converted_product_id: string | null;
  created_at: string;
  items: Array<{
    device_category: string;
    brand: string;
    model: string;
    specs_text: string;
    condition_self_rating: string;
    condition_grade?: string;
    serial_number?: string;
    has_box: boolean;
    has_receipt: boolean;
    photos: string[];
  }>;
}

interface BasePriceRow {
  id: number;
  category: string;
  brand: string;
  model: string;
  base_buyback_price: number;
  credit_bonus_percent: number;
}

export default function AdminTradeInPage() {
  const { lang, t } = useApp();
  const [tradeIns, setTradeIns] = useState<AdminTradeIn[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; slug: string; name_th: string }>>([]);
  const [catalog, setCatalog] = useState<BasePriceRow[]>([]);
  const [selected, setSelected] = useState<AdminTradeIn | null>(null);

  const [cashPrice, setCashPrice] = useState(10000);
  const [bonusPct, setBonusPct] = useState(10);
  const [grade, setGrade] = useState<"A" | "B" | "C">("A");
  const [notes, setNotes] = useState("");
  const [counterOfferReason, setCounterOfferReason] = useState("");
  const [targetCategoryId, setTargetCategoryId] = useState<number>(1);
  const [resalePrice, setResalePrice] = useState(13500);
  const [warrantyDays, setWarrantyDays] = useState(60);

  const loadData = async () => {
    const res = await fetch("/api/admin/trade-ins");
    if (res.ok) {
      const d = await res.json();
      setTradeIns(d.tradeIns || []);
      setCategories(d.categories || []);
      setCatalog(d.catalog || []);
      if (d.categories?.[0]) setTargetCategoryId(d.categories[0].id);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/trade-ins")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setTradeIns(d.tradeIns || []);
        setCategories(d.categories || []);
        setCatalog(d.catalog || []);
        if (d.categories?.[0]) setTargetCategoryId(d.categories[0].id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const openModal = (ti: AdminTradeIn) => {
    setSelected(ti);
    const baseCash = ti.offered_cash_price ?? ti.estimated_min_value ?? 8000;
    setCashPrice(baseCash);
    setBonusPct(ti.bonus_percent ?? 10);
    setGrade((ti.items?.[0]?.condition_grade as "A" | "B" | "C") || "A");
    setNotes(ti.inspection_notes || "");
    setCounterOfferReason(ti.counter_offer_reason || "");
    setResalePrice(Math.round(baseCash * 1.3));
    setWarrantyDays(60);
  };

  const runAction = async (
    action: "mark_item_received" | "start_inspection" | "appraise" | "reject" | "complete_payout" | "convert_to_used_stock"
  ) => {
    if (!selected) return;
    const res = await fetch("/api/admin/trade-ins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tradeInId: selected.id,
        action,
        offeredCashPrice: Number(cashPrice),
        bonusPercent: Number(bonusPct),
        conditionGrade: grade,
        inspectionNotes: notes,
        counterOfferReason,
        targetCategoryId: Number(targetCategoryId),
        salePrice: Number(resalePrice),
        warrantyDays: Number(warrantyDays),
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

  const updateBasePrice = async (row: BasePriceRow, nextPrice: number) => {
    const res = await fetch("/api/admin/trade-ins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_base_price",
        catalogId: row.id,
        baseBuybackPrice: nextPrice,
        creditBonusPercent: row.credit_bonus_percent,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      loadData();
    } else {
      toast.error(d.error || "อัปเดตไม่สำเร็จ");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <RefreshCw className="w-6 h-6 text-[#FF842F]" />
          {t("จัดการระบบรับซื้อ & Trade-in", "Trade-in Appraisal & Intake")}
        </h1>
        <p className="text-xs text-[#8FA8C8]">
          {t("ตรวจรูปสินค้า เสนอราคารับซื้อ + โบนัส Credit 5–10% โอนเครดิตเข้าสมาชิก และนำสินค้าเข้าคลังมือสอง LOOP Certified", "Appraise hardware, quote Trade-in Credit bonuses (5–10%), payout credit, and intake into LOOP Certified stock")}
        </p>
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[#071D38] border-b border-white/10 text-[#8FA8C8] text-left">
              <tr>
                <th className="p-3.5">Request #</th>
                <th className="p-3.5">{t("ลูกค้า", "Customer")}</th>
                <th className="p-3.5">{t("อุปกรณ์", "Hardware")}</th>
                <th className="p-3.5">{t("ประเมิน / ข้อเสนอ", "Offer / Credit")}</th>
                <th className="p-3.5">{t("สถานะ", "Status")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {tradeIns.map((ti) => {
                const st = TRADE_IN_STATUS_LABELS[ti.status] || TRADE_IN_STATUS_LABELS.submitted;
                const item = ti.items?.[0];
                return (
                  <tr key={ti.id} className="hover:bg-white/4">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-[#FF842F]">{ti.request_number}</div>
                      <div className="text-[11px] text-[#7E98BB]">{formatDateTime(ti.created_at, lang)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-white">{ti.customer_name}</div>
                      <div className="text-[11px] text-[#8FA8C8]">{ti.member_code}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-white">{item?.device_category}: {item?.brand} {item?.model}</div>
                      <div className="text-[11px] text-[#8FA8C8] line-clamp-1">{item?.specs_text}</div>
                    </td>
                    <td className="p-3.5 font-mono text-xs">
                      {ti.offered_cash_price ? (
                        <div>
                          <div className="text-white">Cash: {formatTHB(ti.offered_cash_price)}</div>
                          <div className="text-[#13C879]">Credit (+{ti.bonus_percent}%): {formatTHB(ti.offered_credit_price)}</div>
                        </div>
                      ) : (
                        <span className="text-[#8FA8C8]">
                          Est: {formatTHB(ti.estimated_min_value)}–{formatTHB(ti.estimated_max_value)}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}>
                        {st[lang]}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openModal(ti)}
                        className="px-3 py-1.5 rounded-lg bg-[#168BFF]/20 hover:bg-[#168BFF]/35 text-[#62B2FF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t("ประเมิน / จัดการ", "Appraise")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Base Price Catalog Table */}
      {catalog.length > 0 && (
        <div className="loop-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-white text-sm">
            ตารางปรับราคารับซื้อพื้นฐานแต่ละรุ่น (Trade-in Base Prices)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {catalog.map((row) => (
              <div
                key={row.id}
                className="rounded-xl bg-[#07172D] border border-white/10 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white truncate">
                    {row.brand} {row.model}
                  </div>
                  <div className="text-[10px] text-[#8FA8C8]">
                    {row.category} • เครดิต +{row.credit_bonus_percent}%
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[#FF842F]">฿{row.base_buyback_price.toLocaleString()}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const val = window.prompt(
                        `แก้ไขราคารับซื้อพื้นฐาน (${row.brand} ${row.model})`,
                        String(row.base_buyback_price)
                      );
                      const num = Number(val);
                      if (val && Number.isFinite(num) && num > 0) {
                        updateBasePrice(row, num);
                      }
                    }}
                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] cursor-pointer"
                  >
                    แก้ราคา
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Appraisal Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl bg-[#071D38] border-white/15 text-white max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t("ประเมินราคา & รับเข้าคลังมือสอง:", "Trade-in Appraisal:")}{" "}
              <span className="text-[#FF842F] font-mono">{selected?.request_number}</span>
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 pt-2 text-xs sm:text-sm">
              {/* Customer Item & KYC */}
              <div className="rounded-xl bg-[#07172D] border border-white/10 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-white">
                    {selected.items?.[0]?.brand} {selected.items?.[0]?.model} ({selected.items?.[0]?.device_category})
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {selected.kyc_national_id_masked && (
                      <span className="px-2 py-0.5 rounded bg-[#13C879]/15 text-[#13C879] font-mono">
                        KYC: {selected.kyc_national_id_masked}
                      </span>
                    )}
                    {selected.return_requested && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                        ลูกค้าขอรับของคืน
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[#A5BCDA]">{selected.items?.[0]?.specs_text}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {selected.items?.[0]?.photos?.map((url, idx) => (
                    <img key={idx} src={url} alt="Trade-in device" className="w-24 h-24 rounded-lg object-cover border border-white/15" />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button type="button" onClick={() => runAction("mark_item_received")} className="py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer">
                    รับของเข้าจุดตรวจแล้ว
                  </button>
                  <button type="button" onClick={() => runAction("start_inspection")} className="py-1.5 rounded-lg bg-[#168BFF]/20 hover:bg-[#168BFF]/30 text-[#62B2FF] text-xs font-semibold cursor-pointer">
                    เริ่มตรวจสภาพจริง
                  </button>
                </div>
              </div>

              {/* Appraisal Quote Controls */}
              <div className="rounded-xl bg-[#07172D] border border-white/10 p-4 space-y-3">
                <div className="font-bold text-[#FF842F]">{t("1. เสนอราคาและเกรดสินค้า", "1. Offer Appraisal & Grade")}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-[#8FA8C8]">{t("ราคาเงินสด (฿)", "Cash Offer (฿)")}</label>
                    <input type="number" value={cashPrice} onChange={(e) => setCashPrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[#13C879]">{t("โบนัส Credit (%)", "Bonus (%)")}</label>
                    <input type="number" min={0} max={20} value={bonusPct} onChange={(e) => setBonusPct(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-[#13C879]/40 font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[#8FA8C8]">{t("เกรดประเมิน", "Grade")}</label>
                    <select value={grade} onChange={(e) => setGrade(e.target.value as "A" | "B" | "C")} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-white/15">
                      <option value="A">Grade A</option>
                      <option value="B">Grade B</option>
                      <option value="C">Grade C</option>
                    </select>
                  </div>
                </div>
                <div className="text-xs text-[#13C879] font-mono">
                  Trade-in Credit Offer: <strong>{formatTHB(Math.round(cashPrice * (1 + bonusPct / 100)))}</strong>
                </div>
                <input
                  value={counterOfferReason}
                  onChange={(e) => setCounterOfferReason(e.target.value)}
                  placeholder="เหตุผลปรับราคาสุดท้าย (ถ้าสภาพไม่ตรงตามที่ลูกค้าแจ้ง)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 text-xs"
                />
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("บันทึกผลการตรวจสอบ...", "Inspection notes...")} className="w-full px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 text-xs" />

                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => runAction("appraise")} className="py-2.5 rounded-xl bg-[#FF842F] text-[#07172D] font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer">
                    <CheckCircle2 className="w-4 h-4" />
                    {t("ส่งข้อเสนอราคาให้ลูกค้า", "Send Quote to Customer")}
                  </button>
                  <button type="button" onClick={() => runAction("reject")} className="py-2.5 rounded-xl bg-rose-500/20 text-rose-300 font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer">
                    <XCircle className="w-4 h-4" />
                    {t("ปฏิเสธรับซื้อ", "Reject")}
                  </button>
                </div>
              </div>

              {/* Payout & Convert to LOOP Certified Inventory */}
              <div className="rounded-xl bg-[#07172D] border border-[#13C879]/30 p-4 space-y-3">
                <div className="font-bold text-[#13C879]">{t("2. ปิดยอด Credit & นำสินค้าเข้าคลัง LOOP Certified", "2. Payout Credit & Intake to Used Stock")}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-[#8FA8C8]">{t("หมวดหมู่ที่จะวางขาย", "Target Category")}</label>
                    <select value={targetCategoryId} onChange={(e) => setTargetCategoryId(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 text-xs">
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[#8FA8C8]">{t("ราคาขายมือสอง (฿)", "Resale Price (฿)")}</label>
                    <input type="number" value={resalePrice} onChange={(e) => setResalePrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 font-mono text-xs" />
                  </div>
                  <div>
                    <label className="text-xs text-[#8FA8C8]">{t("ประกัน (7-90 วัน)", "Warranty (Days)")}</label>
                    <input type="number" min={7} max={90} value={warrantyDays} onChange={(e) => setWarrantyDays(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[#071D38] border border-white/15 font-mono text-xs" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button type="button" onClick={() => runAction("complete_payout")} className="py-2.5 rounded-xl bg-[#168BFF] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Coins className="w-4 h-4" />
                    {t("ยืนยันรับเครื่อง & โอน Credit ให้ลูกค้า", "Complete & Issue Credit")}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(selected.converted_product_id)}
                    onClick={() => runAction("convert_to_used_stock")}
                    className="py-2.5 rounded-xl bg-[#13C879] disabled:opacity-40 text-[#051B11] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PackagePlus className="w-4 h-4" />
                    {selected.converted_product_id
                      ? t("นำเข้าคลังมือสองแล้ว ✓", "Already in Used Stock ✓")
                      : t("นำเข้าคลังมือสอง LOOP Certified", "Intake to Certified Stock")}
                  </button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

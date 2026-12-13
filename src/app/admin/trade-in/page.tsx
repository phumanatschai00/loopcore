"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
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
  kyc_crypto_status?: "aes_gcm_v1" | "legacy_hmac_only" | "missing";
  kyc_duplicate_count?: number;
  kyc_phone?: string;
  kyc_id_photo_url?: string;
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
  const { lang, t, user } = useApp();
  const [tradeIns, setTradeIns] = useState<AdminTradeIn[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; slug: string; name_th: string }>>([]);
  const [catalog, setCatalog] = useState<BasePriceRow[]>([]);
  const [selected, setSelected] = useState<AdminTradeIn | null>(null);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const [revealReason, setRevealReason] = useState<"onsite_verification" | "dispute" | "police_request">("onsite_verification");
  const [revealing, setRevealing] = useState(false);
  const [kycPhotoUrl, setKycPhotoUrl] = useState<string | null>(null);
  const [loadingKycPhoto, setLoadingKycPhoto] = useState(false);
  const [upgradeNationalId, setUpgradeNationalId] = useState("");
  const [upgradingKyc, setUpgradingKyc] = useState(false);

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

  useEffect(() => {
    if (!revealedId) return;
    const timer = window.setTimeout(() => {
      setRevealedId(null);
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [revealedId]);

  useEffect(() => {
    if (!kycPhotoUrl) return;
    const timer = window.setTimeout(() => {
      setKycPhotoUrl(null);
    }, 60000);
    return () => window.clearTimeout(timer);
  }, [kycPhotoUrl]);

  const openModal = (ti: AdminTradeIn) => {
    setSelected(ti);
    setRevealedId(null);
    setKycPhotoUrl(null);
    setUpgradeNationalId("");
    const baseCash = ti.offered_cash_price ?? ti.estimated_min_value ?? 8000;
    setCashPrice(baseCash);
    setBonusPct(ti.bonus_percent ?? 10);
    setGrade((ti.items?.[0]?.condition_grade as "A" | "B" | "C") || "A");
    setNotes(ti.inspection_notes || "");
    setCounterOfferReason(ti.counter_offer_reason || "");
    setResalePrice(Math.round(baseCash * 1.3));
    setWarrantyDays(60);
  };

  const canRevealKyc = Boolean(user?.permissions?.includes("kyc.reveal"));
  const canViewKycPhoto = Boolean(user?.permissions?.includes("kyc.view"));

  const handleViewKycPhoto = async () => {
    if (!selected) return;
    setLoadingKycPhoto(true);
    try {
      const res = await fetch(`/api/admin/trade-ins/${selected.id}/kyc-photo-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: revealReason }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "ไม่สามารถขอดูรูปภาพบัตรประชาชนได้");
      } else {
        setKycPhotoUrl(d.signedUrl);
        toast.success("แสดงรูปภาพบัตรประชาชน (ลิงก์หมดอายุและซ่อนใน 60 วินาที)");
      }
    } finally {
      setLoadingKycPhoto(false);
    }
  };

  const handleRevealKyc = async () => {
    if (!selected) return;
    setRevealing(true);
    try {
      const res = await fetch(`/api/admin/trade-ins/${selected.id}/reveal-kyc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: revealReason }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "ไม่สามารถเปิดดูเลขบัตรประชาชนได้");
      } else {
        setRevealedId(d.nationalId);
        toast.success("แสดงเลขบัตรประชาชนเต็ม (จะซ่อนอัตโนมัติใน 30 วินาที)");
      }
    } finally {
      setRevealing(false);
    }
  };

  const handleUpgradeLegacyKyc = async () => {
    if (!selected) return;
    setUpgradingKyc(true);
    try {
      const res = await fetch("/api/admin/trade-ins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tradeInId: selected.id,
          action: "upgrade_legacy_kyc",
          kycNationalId: upgradeNationalId,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast.error(d.error || "อัปเกรด KYC ไม่สำเร็จ");
      } else {
        toast.success(d.message || "อัปเกรด KYC เป็น AES-256-GCM แล้ว");
        setUpgradeNationalId("");
        setSelected((prev) =>
          prev
            ? {
                ...prev,
                kyc_crypto_status: "aes_gcm_v1",
                kyc_national_id_masked: d.kyc_national_id_masked,
              }
            : prev
        );
        loadData();
      }
    } finally {
      setUpgradingKyc(false);
    }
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
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <RefreshCw className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการระบบรับซื้อ & Trade-in", "Trade-in Appraisal & Intake")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("ตรวจรูปสินค้า เสนอราคารับซื้อ + โบนัส Credit 5–10% โอนเครดิตเข้าสมาชิก และนำสินค้าเข้าคลังมือสอง LOOP Certified", "Appraise hardware, quote Trade-in Credit bonuses (5–10%), payout credit, and intake into LOOP Certified stock")}
        </p>
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--text-muted)] text-left">
              <tr>
                <th className="p-3.5">Request #</th>
                <th className="p-3.5">{t("ลูกค้า", "Customer")}</th>
                <th className="p-3.5">{t("อุปกรณ์", "Hardware")}</th>
                <th className="p-3.5">{t("ประเมิน / ข้อเสนอ", "Offer / Credit")}</th>
                <th className="p-3.5">{t("สถานะ", "Status")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {tradeIns.map((ti) => {
                const st = TRADE_IN_STATUS_LABELS[ti.status] || TRADE_IN_STATUS_LABELS.submitted;
                const item = ti.items?.[0];
                return (
                  <tr key={ti.id} className="hover:bg-[var(--surface-elevated)]">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-[var(--price)]">{ti.request_number}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{formatDateTime(ti.created_at, lang)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[var(--text)]">{ti.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{ti.member_code}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[var(--text)]">{item?.device_category}: {item?.brand} {item?.model}</div>
                      <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">{item?.specs_text}</div>
                    </td>
                    <td className="p-3.5 font-mono text-xs">
                      {ti.offered_cash_price ? (
                        <div>
                          <div className="text-[var(--text)]">Cash: {formatTHB(ti.offered_cash_price)}</div>
                          <div className="text-[var(--grade-a-text)]">Credit (+{ti.bonus_percent}%): {formatTHB(ti.offered_credit_price)}</div>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">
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
                        className="px-3 py-1.5 rounded-lg bg-[var(--grade-b-bg)] hover:bg-[var(--grade-b)]/25 text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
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
          <h2 className="font-bold text-[var(--text)] text-sm">
            ตารางปรับราคารับซื้อพื้นฐานแต่ละรุ่น (Trade-in Base Prices)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {catalog.map((row) => (
              <div
                key={row.id}
                className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--text)] truncate">
                    {row.brand} {row.model}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {row.category} • เครดิต +{row.credit_bonus_percent}%
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-[var(--price)]">฿{row.base_buyback_price.toLocaleString()}</span>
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
                    className="px-2 py-1 rounded bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border-strong)] text-[10px] cursor-pointer"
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
        <DialogContent className="max-w-2xl bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {t("ประเมินราคา & รับเข้าคลังมือสอง:", "Trade-in Appraisal:")}{" "}
              <span className="text-[var(--price)] font-mono">{selected?.request_number}</span>
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 pt-2 text-xs sm:text-sm">
              {/* Customer Item & KYC */}
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[var(--text)]">
                    {selected.items?.[0]?.brand} {selected.items?.[0]?.model} ({selected.items?.[0]?.device_category})
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {selected.kyc_national_id_masked && (
                      <span className="px-2 py-0.5 rounded bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] font-mono">
                        KYC: {selected.kyc_national_id_masked}
                      </span>
                    )}
                    {selected.kyc_crypto_status && (
                      <span className="px-2 py-0.5 rounded bg-[var(--surface-elevated)] text-[var(--text-muted)] border border-[var(--border)] font-mono">
                        {selected.kyc_crypto_status}
                      </span>
                    )}
                    {(selected.kyc_duplicate_count ?? 0) > 1 && (
                      <span className="px-2 py-0.5 rounded bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] font-mono">
                        พบข้อมูลบัตรซ้ำ {selected.kyc_duplicate_count} คำขอ
                      </span>
                    )}
                    {selected.return_requested && (
                      <span className="px-2 py-0.5 rounded bg-[var(--danger-bg)] text-[var(--danger-text)] font-bold">
                        ลูกค้าขอรับของคืน
                      </span>
                    )}
                  </div>
                </div>
                {(canRevealKyc || (canViewKycPhoto && selected.kyc_id_photo_url)) && (
                  <div className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={revealReason}
                        onChange={(e) =>
                          setRevealReason(
                            e.target.value as "onsite_verification" | "dispute" | "police_request"
                          )
                        }
                        className="px-2.5 py-1.5 rounded bg-[var(--bg)] border border-[var(--border-strong)] text-[var(--text)]"
                      >
                        <option value="onsite_verification">onsite_verification (ตรวจยืนยันหน้างาน)</option>
                        <option value="dispute">dispute (ตรวจสอบข้อพิพาท)</option>
                        <option value="police_request">police_request (หมายเรียก/ตำรวจ)</option>
                      </select>
                      {canRevealKyc && selected.kyc_crypto_status === "aes_gcm_v1" && (
                        <button
                          type="button"
                          disabled={revealing}
                          onClick={handleRevealKyc}
                          className="px-3 py-1.5 rounded bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {revealing ? "กำลังถอดรหัส..." : "เปิดดูเลขบัตรเต็ม (ซ่อนใน 30 วิ)"}
                        </button>
                      )}
                      {canViewKycPhoto && selected.kyc_id_photo_url && (
                        <button
                          type="button"
                          disabled={loadingKycPhoto}
                          onClick={handleViewKycPhoto}
                          className="px-3 py-1.5 rounded bg-[var(--grade-b-bg)] hover:bg-[var(--grade-b)]/25 text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 font-bold cursor-pointer disabled:opacity-50"
                        >
                          {loadingKycPhoto ? "กำลังสร้างลิงก์..." : "ดูรูปบัตร KYC (ซ่อนใน 60 วิ)"}
                        </button>
                      )}
                      {revealedId && (
                        <button
                          type="button"
                          onClick={() => setRevealedId(null)}
                          className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] text-[var(--text-muted)] cursor-pointer"
                        >
                          ซ่อนเลขบัตร
                        </button>
                      )}
                      {kycPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setKycPhotoUrl(null)}
                          className="px-2.5 py-1.5 rounded border border-[var(--border-strong)] text-[var(--text-muted)] cursor-pointer"
                        >
                          ซ่อนรูปบัตร
                        </button>
                      )}
                    </div>
                    {revealedId && (
                      <div className="font-mono text-sm font-bold text-[var(--grade-a-text)]">
                        เลขบัตรประชาชนเต็ม: {revealedId}
                      </div>
                    )}
                    {kycPhotoUrl && (
                      <div className="pt-1 space-y-1">
                        <div className="text-[11px] text-[var(--text-muted)]">
                          เอกสารบัตรประชาชน KYC (Signed URL 60 วินาที):
                        </div>
                        <Image
                          src={kycPhotoUrl}
                          alt="Trade-in KYC ID Document"
                          width={360}
                          height={220}
                          unoptimized
                          className="max-w-full h-auto max-h-56 rounded-lg object-contain border border-[var(--border-strong)] bg-[var(--bg)]"
                        />
                      </div>
                    )}
                  </div>
                )}
                {selected.kyc_crypto_status === "legacy_hmac_only" && (
                  <div className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--grade-c)]/40 p-3 space-y-2 text-xs">
                    <div className="text-[var(--grade-c-text)] font-semibold">
                      ข้อมูลเดิม (legacy_hmac_only): กรอกเลขบัตร 13 หลักหน้างานเพื่อเทียบ HMAC และเข้ารหัส AES-256-GCM
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        maxLength={17}
                        value={upgradeNationalId}
                        onChange={(e) => setUpgradeNationalId(e.target.value)}
                        placeholder="กรอกเลขบัตรประชาชน 13 หลัก"
                        className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded bg-[var(--bg)] border border-[var(--border-strong)] font-mono text-[var(--text)]"
                      />
                      <button
                        type="button"
                        disabled={upgradingKyc || !upgradeNationalId.trim()}
                        onClick={handleUpgradeLegacyKyc}
                        className="px-3 py-1.5 rounded bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 font-bold cursor-pointer disabled:opacity-50"
                      >
                        {upgradingKyc ? "กำลังตรวจสอบ..." : "ยืนยัน & เข้ารหัส KYC"}
                      </button>
                    </div>
                  </div>
                )}
                <p className="text-xs text-[var(--text-muted)]">{selected.items?.[0]?.specs_text}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {selected.items?.[0]?.photos?.map((url, idx) => (
                    <Image key={idx} src={url} alt="Trade-in device" width={96} height={96} unoptimized className="w-24 h-24 rounded-lg object-cover border border-[var(--border-strong)]" />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button type="button" onClick={() => runAction("mark_item_received")} className="py-1.5 rounded-lg bg-[var(--surface-elevated)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border-strong)] text-xs font-semibold cursor-pointer">
                    รับของเข้าจุดตรวจแล้ว
                  </button>
                  <button type="button" onClick={() => runAction("start_inspection")} className="py-1.5 rounded-lg bg-[var(--grade-b-bg)] hover:bg-[var(--grade-b)]/25 text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 text-xs font-semibold cursor-pointer">
                    เริ่มตรวจสภาพจริง
                  </button>
                </div>
              </div>

              {/* Appraisal Quote Controls */}
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                <div className="font-bold text-[var(--text)]">{t("1. เสนอราคาและเกรดสินค้า", "1. Offer Appraisal & Grade")}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("ราคาเงินสด (฿)", "Cash Offer (฿)")}</label>
                    <input type="number" value={cashPrice} onChange={(e) => setCashPrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--grade-a-text)]">{t("โบนัส Credit (%)", "Bonus (%)")}</label>
                    <input type="number" min={0} max={20} value={bonusPct} onChange={(e) => setBonusPct(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--grade-a)]/40 focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono" />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("เกรดประเมิน", "Grade")}</label>
                    <select value={grade} onChange={(e) => setGrade(e.target.value as "A" | "B" | "C")} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]">
                      <option value="A">Grade A</option>
                      <option value="B">Grade B</option>
                      <option value="C">Grade C</option>
                    </select>
                  </div>
                </div>
                <div className="text-xs text-[var(--grade-a-text)] font-mono">
                  Trade-in Credit Offer: <strong>{formatTHB(Math.round(cashPrice * (1 + bonusPct / 100)))}</strong>
                </div>
                <input
                  value={counterOfferReason}
                  onChange={(e) => setCounterOfferReason(e.target.value)}
                  placeholder="เหตุผลปรับราคาสุดท้าย (ถ้าสภาพไม่ตรงตามที่ลูกค้าแจ้ง)..."
                  className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] text-xs"
                />
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("บันทึกผลการตรวจสอบ...", "Inspection notes...")} className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] text-xs" />

                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => runAction("appraise")} className="py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer">
                    <CheckCircle2 className="w-4 h-4" />
                    {t("ส่งข้อเสนอราคาให้ลูกค้า", "Send Quote to Customer")}
                  </button>
                  <button type="button" onClick={() => runAction("reject")} className="py-2.5 rounded-xl bg-[var(--danger-bg)] text-[var(--danger-text)] font-bold text-xs inline-flex items-center justify-center gap-1 cursor-pointer">
                    <XCircle className="w-4 h-4" />
                    {t("ปฏิเสธรับซื้อ", "Reject")}
                  </button>
                </div>
              </div>

              {/* Payout & Convert to LOOP Certified Inventory */}
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--grade-a)]/30 p-4 space-y-3">
                <div className="font-bold text-[var(--grade-a-text)]">{t("2. ปิดยอด Credit & นำสินค้าเข้าคลัง LOOP Certified", "2. Payout Credit & Intake to Used Stock")}</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("หมวดหมู่ที่จะวางขาย", "Target Category")}</label>
                    <select value={targetCategoryId} onChange={(e) => setTargetCategoryId(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] text-xs">
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("ราคาขายมือสอง (฿)", "Resale Price (฿)")}</label>
                    <input type="number" value={resalePrice} onChange={(e) => setResalePrice(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono text-xs" />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">{t("ประกัน (7-90 วัน)", "Warranty (Days)")}</label>
                    <input type="number" min={7} max={90} value={warrantyDays} onChange={(e) => setWarrantyDays(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)] font-mono text-xs" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button type="button" onClick={() => runAction("complete_payout")} className="py-2.5 rounded-xl bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 hover:bg-[var(--grade-b)]/25 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                    <Coins className="w-4 h-4" />
                    {t("ยืนยันรับเครื่อง & โอน Credit ให้ลูกค้า", "Complete & Issue Credit")}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(selected.converted_product_id)}
                    onClick={() => runAction("convert_to_used_stock")}
                    className="py-2.5 rounded-xl bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 disabled:opacity-40 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {selected.converted_product_id ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        {t("นำเข้าคลังมือสองแล้ว", "Already in Used Stock")}
                      </>
                    ) : (
                      <>
                        <PackagePlus className="w-4 h-4" />
                        {t("นำเข้าคลังมือสอง LOOP Certified", "Intake to Certified Stock")}
                      </>
                    )}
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

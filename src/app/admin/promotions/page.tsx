"use client";

import React, { useEffect, useState } from "react";
import { TicketPercent, Plus, Sparkles, Tag } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDate, formatTHB } from "@/lib/format";

export default function AdminPromotionsPage() {
  const { lang, t } = useApp();
  const [promotions, setPromotions] = useState<Array<{
    id: string;
    name_th: string;
    promo_type: string;
    discount_percent: number;
    trade_in_bonus_percent: number;
    ends_at: string;
    is_active: boolean;
  }>>([]);
  const [coupons, setCoupons] = useState<Array<{
    id: string;
    code: string;
    description: string;
    discount_type: string;
    discount_value: number;
    min_order_amount: number;
    usage_limit: number;
    used_count: number;
    is_active: boolean;
  }>>([]);

  // New Promo state
  const [promoName, setPromoName] = useState("");
  const [promoType, setPromoType] = useState("trade_in_bonus");
  const [promoDiscountPct, setPromoDiscountPct] = useState(0);
  const [tradeInBonusPct, setTradeInBonusPct] = useState(10);

  // New Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [couponDesc, setCouponDesc] = useState("");
  const [couponType, setCouponType] = useState<"percentage" | "fixed">("percentage");
  const [couponVal, setCouponVal] = useState(10);
  const [couponMin, setCouponMin] = useState(2000);

  const loadData = async () => {
    const res = await fetch("/api/admin/promotions");
    if (res.ok) {
      const d = await res.json();
      setPromotions(d.promotions || []);
      setCoupons(d.coupons || []);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/promotions")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setPromotions(d.promotions || []);
        setCoupons(d.coupons || []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "promotion",
        nameTh: promoName,
        promoType,
        discountPercent: Number(promoDiscountPct),
        tradeInBonusPercent: Number(tradeInBonusPct),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      setPromoName("");
      loadData();
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "coupon",
        code: couponCode,
        description: couponDesc,
        discountType: couponType,
        discountValue: Number(couponVal),
        minOrderAmount: Number(couponMin),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      setCouponCode("");
      setCouponDesc("");
      loadData();
    }
  };

  const toggleActive = async (kind: "promotion" | "coupon", id: string, current: boolean) => {
    await fetch("/api/admin/promotions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, isActive: !current }),
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <TicketPercent className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการโปรโมชั่น แคมเปญ Trade-in และคูปอง", "Promotions & Coupons")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("ตั้งค่าแคมเปญ Trade-in Bonus 5–10% โปรโมชั่นประจำเดือน และรหัสคูปองส่วนลด", "Manage Trade-in 5–10% bonus campaigns, seasonal discounts, and coupon codes")}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Promotions */}
        <div className="loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-[var(--text)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--grade-b-text)]" />
            {t("แคมเปญโปรโมชั่น & Trade-in Bonus", "Promotions & Trade-in Boost")}
          </h2>

          <form onSubmit={createPromo} className="space-y-3 bg-[var(--bg)] p-4 rounded-xl border border-[var(--border)] text-xs">
            <input required value={promoName} onChange={(e) => setPromoName(e.target.value)} placeholder={t("ชื่อโปรโมชั่น เช่น Trade-in Boost 10%", "Promotion title...")} className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
            <div className="grid grid-cols-3 gap-2">
              <select value={promoType} onChange={(e) => setPromoType(e.target.value)} className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]">
                <option value="trade_in_bonus">Trade-in Bonus</option>
                <option value="category_discount">Category Discount</option>
                <option value="flash_sale">Flash Sale</option>
              </select>
              <input type="number" value={promoDiscountPct} onChange={(e) => setPromoDiscountPct(Number(e.target.value))} placeholder="Discount %" className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)]" />
              <input type="number" min={0} max={20} value={tradeInBonusPct} onChange={(e) => setTradeInBonusPct(Number(e.target.value))} placeholder="Trade-in +%" className="px-2.5 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--grade-a)]/40 focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)]" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {t("สร้างแคมเปญ", "Add Promotion")}
            </button>
          </form>

          <div className="space-y-2.5">
            {promotions.map((p) => (
              <div key={p.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-[var(--text)]">{p.name_th}</div>
                  <div className="text-[var(--text-muted)]">
                    {p.promo_type} • Bonus +{p.trade_in_bonus_percent}% • {t("หมดเขต", "Ends")}: {formatDate(p.ends_at, lang)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive("promotion", p.id, p.is_active)}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                    p.is_active ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {p.is_active ? "ACTIVE" : "PAUSED"}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Coupons */}
        <div className="loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-[var(--text)] flex items-center gap-2">
            <Tag className="w-4 h-4 text-[var(--grade-b-text)]" />
            {t("คูปองส่วนลด (Coupons)", "Discount Coupons")}
          </h2>

          <form onSubmit={createCoupon} className="space-y-3 bg-[var(--bg)] p-4 rounded-xl border border-[var(--border)] text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input required value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="CODE (e.g. CYBER15)" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono uppercase text-[var(--text)]" />
              <select value={couponType} onChange={(e) => setCouponType(e.target.value as "percentage" | "fixed")} className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (฿)</option>
              </select>
            </div>
            <input value={couponDesc} onChange={(e) => setCouponDesc(e.target.value)} placeholder={t("รายละเอียดคูปอง", "Description")} className="w-full px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[var(--text)]" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" required value={couponVal} onChange={(e) => setCouponVal(Number(e.target.value))} placeholder="Value" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)]" />
              <input type="number" value={couponMin} onChange={(e) => setCouponMin(Number(e.target.value))} placeholder="Min Order (฿)" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none font-mono text-[var(--text)]" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold inline-flex items-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> {t("สร้างคูปอง", "Create Coupon")}
            </button>
          </form>

          <div className="space-y-2.5">
            {coupons.map((c) => (
              <div key={c.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-bold text-[var(--price)]">{c.code}</div>
                  <div className="text-[var(--text-muted)]">{c.description}</div>
                  <div className="text-[var(--text-muted)]">Min {formatTHB(c.min_order_amount)} • Used {c.used_count}/{c.usage_limit}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive("coupon", c.id, c.is_active)}
                  className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                    c.is_active ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]" : "bg-[var(--surface-elevated)] text-[var(--text-muted)]"
                  }`}
                >
                  {c.is_active ? "ACTIVE" : "OFF"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

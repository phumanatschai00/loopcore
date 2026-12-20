"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Box,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Coins,
  FileText,
  HardDriveDownload,
  IdCard,
  Package,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StatusTimeline, type WorkHistoryEntry } from "@/components/shared/StatusTimeline";
import { ConsentCheckbox } from "@/components/shared/ConsentCheckbox";
import { AlertBox } from "@/components/shared/AlertBox";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime, formatTHB, TRADE_IN_STATUS_LABELS } from "@/lib/format";
import {
  calculateTradeInEstimate,
  TRADE_IN_CONDITION_RULES,
  validateThaiNationalId,
  type TradeInCatalogItem,
  type TradeInCondition,
} from "@/lib/trade-in-pricing";

interface TradeInRecord {
  id: string;
  request_number: string;
  status: string;
  work_status: string;
  estimated_min_value: number;
  estimated_max_value: number;
  offered_cash_price: number | null;
  bonus_percent: number;
  offered_credit_price: number | null;
  payout_type: "store_credit" | "cash_transfer";
  dropoff_method: string;
  inspection_notes: string;
  counter_offer_reason?: string;
  return_requested?: boolean;
  kyc_national_id_masked?: string;
  created_at: string;
  items: Array<{
    device_category: string;
    brand: string;
    model: string;
    specs_text: string;
    serial_number?: string;
    photos: string[];
  }>;
  history?: WorkHistoryEntry[];
}

const CATEGORIES = ["GPU", "CPU", "Mainboard", "RAM", "SSD", "Monitor", "Notebook", "Gaming PC"];

const CATEGORY_DEFAULT_BASE: Record<string, number> = {
  GPU: 12000,
  CPU: 6500,
  Mainboard: 4200,
  RAM: 1800,
  SSD: 2100,
  Monitor: 6800,
  Notebook: 18500,
  "Gaming PC": 22000,
};

const TRADE_IN_PREVIEW_STEPS = [
  {
    step: "01",
    title: "ส่งข้อมูล",
    description: "กรอกรุ่น สภาพ และ Serial Number พร้อมรูปอุปกรณ์",
    icon: FileText,
    highlight: false,
  },
  {
    step: "02",
    title: "ประเมินราคาเบื้องต้น",
    description: "ดูช่วงราคารับซื้อและโบนัสเครดิตร้านทันที",
    icon: Calculator,
    highlight: false,
  },
  {
    step: "03",
    title: "ส่งของ / นัดรับ",
    description: "ส่งพัสดุ มาส่งหน้าร้าน หรือเรียกแมสเซนเจอร์ (กทม.)",
    icon: Truck,
    highlight: false,
  },
  {
    step: "04",
    title: "ตรวจ Lab 32 จุด",
    description: "ทีมช่างทดสอบสภาพจริงและเช็กความสมบูรณ์",
    icon: ShieldCheck,
    highlight: false,
  },
  {
    step: "05",
    title: "ยืนยันราคาจริง",
    description: "ตกลงรับราคาสุดท้าย หรือปฏิเสธขอรับของคืนได้ฟรี",
    icon: CheckCircle2,
    highlight: false,
  },
  {
    step: "06",
    title: "รับเงินโอน / เครดิตส่วนลด",
    description: "โอนเงินหรือรับเครดิต +โบนัสสูงสุด 10%",
    icon: Wallet,
    highlight: true,
  },
] as const;

const TRADE_IN_PREP_TIPS = [
  {
    text: "สำรองข้อมูลและล้างข้อมูลส่วนตัวออกจาก SSD / โน้ตบุ๊กก่อนส่ง",
    icon: HardDriveDownload,
  },
  {
    text: "แพ็กกันกระแทกและห่อซองกันไฟฟ้าสถิตให้แน่นหนา",
    icon: PackageCheck,
  },
  {
    text: "แนบกล่องเดิม ใบเสร็จ หรืออุปกรณ์เสริมเพื่อรับโบนัสมูลค่าเพิ่ม",
    icon: Box,
  },
  {
    text: "เตรียมบัตรประชาชนตัวจริงสำหรับยืนยันตัวตน KYC ตาม พ.ร.บ. ค้าของเก่า",
    icon: IdCard,
  },
] as const;

function TradeInGuidePanels({ nested = false }: { nested?: boolean }) {
  const panelSurface = nested
    ? "bg-[var(--bg)] border border-[var(--border)]"
    : "bg-[var(--surface)] border border-[var(--border)]";

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="trade-in-preview-timeline-heading"
        className={`rounded-[var(--radius-card)] p-5 space-y-4 ${panelSurface}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3
            id="trade-in-preview-timeline-heading"
            className="text-sm font-semibold text-[var(--text)]"
          >
            Preview ไทม์ไลน์ 6 ขั้นตอน
          </h3>
          <span className="font-mono text-xs text-[var(--text-muted)]">
            01–06
          </span>
        </div>

        <ol className="m-0 p-0 list-none">
          {TRADE_IN_PREVIEW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            const isLast = idx === TRADE_IN_PREVIEW_STEPS.length - 1;
            return (
              <li
                key={item.step}
                className={`relative flex items-start gap-3.5 ${isLast ? "" : "pb-5"}`}
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[18px] top-9 bottom-0 w-px -translate-x-1/2 bg-[var(--border)]"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                    item.highlight
                      ? "bg-[var(--grade-a-bg)] border-[var(--grade-a)]/40 text-[var(--grade-a-text)]"
                      : "bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 pt-0.5 space-y-0.5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      {item.step}
                    </span>
                    <span
                      className={`text-sm font-semibold leading-snug ${
                        item.highlight
                          ? "text-[var(--grade-a-text)]"
                          : "text-[var(--text)]"
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section
        aria-labelledby="trade-in-prep-tips-heading"
        className={`rounded-[var(--radius-card)] p-5 space-y-3.5 ${panelSurface}`}
      >
        <h3
          id="trade-in-prep-tips-heading"
          className="text-sm font-semibold text-[var(--text)]"
        >
          ข้อแนะนำก่อนส่งของ
        </h3>
        <ul className="m-0 p-0 list-none space-y-3">
          {TRADE_IN_PREP_TIPS.map((tip) => {
            const Icon = tip.icon;
            return (
              <li key={tip.text} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-btn)] bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--grade-a-text)]"
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed pt-1">
                  {tip.text}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export interface TradeInClientProps {
  initialCatalog: TradeInCatalogItem[];
  initialBonusPercent: number;
  initialCampaignTitle?: string;
}

export function TradeInClient({
  initialCatalog,
  initialBonusPercent,
  initialCampaignTitle = "",
}: TradeInClientProps) {
  const { lang, t, user, refreshAuth } = useApp();
  const [bonusPercent, setBonusPercent] = useState(initialBonusPercent);
  const [campaignTitle, setCampaignTitle] = useState(initialCampaignTitle);
  const [catalog, setCatalog] = useState<TradeInCatalogItem[]>(initialCatalog);
  const [tradeIns, setTradeIns] = useState<TradeInRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Step 1-2: Category, Model, Condition
  const [deviceCategory, setDeviceCategory] = useState("GPU");
  const [selectedCatalogId, setSelectedCatalogId] = useState<number | "custom">("custom");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [specsText, setSpecsText] = useState("");
  const [conditionRating, setConditionRating] = useState<TradeInCondition>("excellent");
  const [hasBox, setHasBox] = useState(true);
  const [hasReceipt, setHasReceipt] = useState(false);

  // Step 3: Photos & Serial
  const [serialNumber, setSerialNumber] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  // Step 4: P0 KYC + PDPA
  const [kycFullName, setKycFullName] = useState("");
  const [kycNationalId, setKycNationalId] = useState("");
  const [kycPhone, setKycPhone] = useState("");
  const [kycIdPhotoUrl, setKycIdPhotoUrl] = useState("");
  const [pdpaConsentAccepted, setPdpaConsentAccepted] = useState(false);

  // Step 5: Dropoff & Payout
  const [payoutType, setPayoutType] = useState<"store_credit" | "cash_transfer">("store_credit");
  const [dropoffMethod, setDropoffMethod] = useState<
    "parcel_shipping" | "store_dropoff" | "courier_pickup"
  >("parcel_shipping");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!user && catalog.length > 0 && refreshTick === 0) return;
    let active = true;
    fetch("/api/trade-ins")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        if (typeof d.bonusPercent === "number") setBonusPercent(d.bonusPercent);
        if (d.campaignTitle) setCampaignTitle(d.campaignTitle);
        if (Array.isArray(d.catalog) && d.catalog.length > 0) setCatalog(d.catalog);
        setTradeIns(d.tradeIns || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, refreshTick, catalog.length]);

  const categoryModels = useMemo(
    () => catalog.filter((c) => c.category.toLowerCase() === deviceCategory.toLowerCase()),
    [catalog, deviceCategory]
  );

  const selectedCatalogItem = useMemo(
    () =>
      selectedCatalogId === "custom"
        ? null
        : catalog.find((c) => c.id === selectedCatalogId) ?? null,
    [catalog, selectedCatalogId]
  );

  const liveEstimate = useMemo(() => {
    const base =
      selectedCatalogItem?.base_buyback_price ??
      CATEGORY_DEFAULT_BASE[deviceCategory] ??
      6000;
    const bonus = selectedCatalogItem?.credit_bonus_percent ?? bonusPercent;
    return calculateTradeInEstimate({
      baseBuybackPrice: base,
      conditionRating,
      hasBox,
      hasReceipt,
      bonusPercent: bonus,
    });
  }, [selectedCatalogItem, deviceCategory, conditionRating, hasBox, hasReceipt, bonusPercent]);

  const idDigits = kycNationalId.replace(/\D/g, "");
  const isNationalIdValid = idDigits.length === 13 && validateThaiNationalId(idDigits);

  const handleSelectModel = (val: string) => {
    if (val === "custom") {
      setSelectedCatalogId("custom");
      return;
    }
    const idNum = Number(val);
    const found = catalog.find((c) => c.id === idNum);
    if (found) {
      setSelectedCatalogId(found.id);
      setBrand(found.brand);
      setModel(found.model);
    }
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "device" | "kyc"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      toast.error(t("กรุณาเข้าสู่ระบบก่อนอัปโหลดรูป", "Please sign in first"));
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", target === "kyc" ? "kyc" : "trade-ins");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) toast.error(json.error || "Upload failed");
      else if (target === "kyc") {
        setKycIdPhotoUrl(json.url);
        toast.success("อัปโหลดรูปเอกสารยืนยันตัวตนสำเร็จ");
      } else {
        setPhotos((prev) => [...prev, json.url]);
        toast.success(t("อัปโหลดรูปอุปกรณ์สำเร็จ", "Photo uploaded"));
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error(t("กรุณาเข้าสู่ระบบก่อนส่งคำขอเทิร์นของเก่า", "Please sign in to submit"));
      return;
    }
    if (!pdpaConsentAccepted) {
      toast.error("กรุณายอมรับนโยบาย PDPA และเงื่อนไขการรับซื้อก่อนส่งคำขอ");
      return;
    }
    if (!isNationalIdValid) {
      toast.error("กรุณากรอกเลขบัตรประชาชน 13 หลักให้ถูกต้อง");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/trade-ins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogId: selectedCatalogId === "custom" ? null : selectedCatalogId,
          deviceCategory,
          brand: brand || selectedCatalogItem?.brand || "",
          model: model || selectedCatalogItem?.model || "",
          specsText,
          conditionRating,
          serialNumber,
          hasBox,
          hasReceipt,
          payoutType,
          dropoffMethod,
          appointmentDate: appointmentDate || null,
          photos,
          kycFullName: kycFullName || user.fullName,
          kycNationalId: idDigits,
          kycPhone: kycPhone || user.phone || "",
          kycIdPhotoUrl,
          pdpaConsentAccepted,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Failed");
      } else {
        toast.success(json.message);
        setBrand("");
        setModel("");
        setSelectedCatalogId("custom");
        setSpecsText("");
        setSerialNumber("");
        setPhotos([]);
        setKycNationalId("");
        setKycIdPhotoUrl("");
        setPdpaConsentAccepted(false);
        setRefreshTick((n) => n + 1);
        refreshAuth();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const respondQuote = async (
    tradeInId: string,
    decision: "customer_accepted" | "customer_rejected"
  ) => {
    const res = await fetch("/api/trade-ins", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tradeInId, decision }),
    });
    const json = await res.json();
    if (res.ok) {
      toast.success(json.message);
      setRefreshTick((n) => n + 1);
    } else {
      toast.error(json.error || "อัปเดตไม่สำเร็จ");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Campaign Banner */}
        <section className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full badge-grade-a text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              {campaignTitle || `เทิร์นของเก่า รู้ราคาทันที รับเครดิตเพิ่มสูงสุด +${bonusPercent}%`}
            </span>
            <h1 className="type-h1 text-[var(--text)]">
              {t(
                "เทิร์นของเก่าแบบผสม — เห็นช่วงราคาทันที ยืนยันราคาสุดท้ายหลังตรวจจริง",
                "Hybrid Trade-in — Instant Estimate & Verified Lab Payout"
              )}
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              {t(
                `เลือกรุ่นและสภาพเพื่อดูช่วงราคาเบื้องต้นทันที หากรับเป็นเครดิตร้านได้เพิ่มสูงสุด ${bonusPercent}% พร้อมระบบยืนยันตัวตน (KYC) และติดตามสถานะ 6 ขั้น`,
                `See instant buyback range with up to +${bonusPercent}% Store Credit bonus, backed by verified lab inspection and 6-step status tracking.`
              )}
            </p>
          </div>
          {user && (
            <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--grade-a)]/40 px-5 py-4 shrink-0">
              <div className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-[var(--grade-a-text)]" />
                {t("ยอดเครดิตร้านของคุณ", "Available Store Credit")}
              </div>
              <div className="text-2xl font-bold text-[var(--grade-a-text)] font-mono mt-1">
                {formatTHB(user.tradeInCredit)}
              </div>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: 8-Step Hybrid Trade-in Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-[var(--text)]" />
                {t("ขั้นตอนส่งเทิร์นของเก่า", "Trade-in Submission Form")}
              </h2>
              <span className="text-xs font-mono text-[var(--text-muted)]">ขั้นตอน 1–5</span>
            </div>

            {!user && (
              <AlertBox variant="info" title="เข้าสู่ระบบเพื่อบันทึกคำขอและรับเครดิตร้าน">
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs">ใช้บัญชีลูกค้าเพื่อติดตามสถานะและรับเครดิตร้านทันทีหลังตรวจจบ</span>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/account">เข้าสู่ระบบ / สมัครสมาชิก</Link>
                  </Button>
                </div>
              </AlertBox>
            )}

            {/* Step 1-2: Category -> Model -> Condition + Instant Estimate */}
            <div className="space-y-4">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                1. เลือกหมวด → รุ่น → สภาพสินค้า
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">หมวดหมู่สินค้า</label>
                  <select
                    value={deviceCategory}
                    onChange={(e) => {
                      setDeviceCategory(e.target.value);
                      setSelectedCatalogId("custom");
                    }}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-[var(--text-muted)]">รุ่นอ้างอิงในระบบ</label>
                  <select
                    value={selectedCatalogId === "custom" ? "custom" : String(selectedCatalogId)}
                    onChange={(e) => handleSelectModel(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  >
                    <option value="custom">-- ระบุรุ่นเอง --</option>
                    {categoryModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.brand} {m.model} (ฐาน ฿{m.base_buyback_price.toLocaleString()})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-[var(--text-muted)]">ยี่ห้อ (Brand)</label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="เช่น ASUS, NVIDIA, AMD"
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>

                <div>
                  <label className="text-xs text-[var(--text-muted)]">ชื่อรุ่น (Model)</label>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="เช่น ROG Strix RTX 3080 10GB"
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">สภาพสินค้าจริง</label>
                  <select
                    value={conditionRating}
                    onChange={(e) => setConditionRating(e.target.value as TradeInCondition)}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  >
                    {Object.entries(TRADE_IN_CONDITION_RULES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {lang === "th" ? v.labelTh : v.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-end gap-2 text-xs text-[var(--text)] pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasBox}
                      onChange={(e) => setHasBox(e.target.checked)}
                      className="accent-[var(--primary)]"
                    />
                    <span>มีกล่องเดิม (+5% มูลค่า)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasReceipt}
                      onChange={(e) => setHasReceipt(e.target.checked)}
                      className="accent-[var(--primary)]"
                    />
                    <span>มีใบเสร็จ / ประกันเหลือ (+3%)</span>
                  </label>
                </div>
              </div>

              {/* Instant Price Range Preview */}
              <div
                key={`${liveEstimate.estimatedMin}-${liveEstimate.creditMax}`}
                className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border-strong)] p-4 space-y-2"
              >
                <div className="text-xs font-semibold text-[var(--text-muted)]">
                  2. ช่วงราคาประเมินเบื้องต้นทันที
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">รับเป็นเงินโอน</div>
                    <div className="font-mono text-lg font-bold text-[var(--text)]">
                      {formatTHB(liveEstimate.estimatedMin)}–{formatTHB(liveEstimate.estimatedMax)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--grade-a-text)]">
                      รับเป็นเครดิตร้าน (+{liveEstimate.bonusPercent}% สูงสุด 10%)
                    </div>
                    <div className="font-mono text-lg font-bold text-[var(--grade-a-text)]">
                      {formatTHB(liveEstimate.creditMin)}–{formatTHB(liveEstimate.creditMax)}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  * ราคาสุดท้ายยืนยันหลังร้านตรวจสภาพจริง หากไม่ตรงตามที่แจ้ง ร้านจะเสนอราคาใหม่ให้คุณเลือกยอมรับหรือขอรับของคืนได้
                  {" • "}
                  <Link href="/services?tab=booking&service=bios_flash" className="text-[var(--text)] underline hover:text-[var(--primary)]">
                    ต้องการซ่อมหรือแฟลช BIOS เมนบอร์ด? ไปที่หน้าบริการซ่อม
                  </Link>
                </p>
              </div>
            </div>

            {/* Step 3: Specs, Serial Number, Photos */}
            <div className="space-y-4 border-t border-[var(--border)] pt-4">
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                3. รายละเอียดสเปก Serial Number และรูปสินค้าจริง
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">Serial Number (จำเป็น)</label>
                  <input
                    type="text"
                    required
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    placeholder="เช่น N8C0YZ123456"
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">วันที่สะดวกส่งมอบ / ส่งพัสดุ</label>
                  <input
                    type="date"
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[var(--text-muted)]">รายละเอียดสเปก / ประกันเหลือ / ตำหนิ</label>
                <textarea
                  required
                  rows={2}
                  value={specsText}
                  onChange={(e) => setSpecsText(e.target.value)}
                  placeholder="เช่น ใช้งานปกติ ไม่เคยแกะซ่อม มีประกันศูนย์เหลือ 1 ปี 3 เดือน"
                  className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="px-4 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-dashed border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[var(--text)]" />
                  <span>{uploading ? "กำลังอัปโหลด..." : "อัปโหลดรูปอุปกรณ์จริง"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, "device")}
                    className="hidden"
                  />
                </label>
                {photos.map((url, idx) => (
                  <Image
                    key={idx}
                    src={url}
                    alt="Uploaded device"
                    width={96}
                    height={96}
                    unoptimized
                    className="w-12 h-12 rounded-[var(--radius-btn)] object-cover border border-[var(--border)]"
                  />
                ))}
              </div>
            </div>

            {/* Step 4: P0 KYC + PDPA */}
            <div className="space-y-4 border-t border-[var(--border)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--grade-a-text)]" />
                  <span>4. ยืนยันตัวตนผู้ขาย (P0 ตามกฎหมายค้าของเก่า) และยินยอม PDPA</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">ชื่อ-นามสกุลตามบัตรประชาชน</label>
                  <input
                    type="text"
                    required
                    value={kycFullName}
                    onChange={(e) => setKycFullName(e.target.value)}
                    placeholder={user?.fullName || "ชื่อ-นามสกุลจริง"}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <label className="text-xs text-[var(--text-muted)]">เบอร์โทรศัพท์ติดต่อ</label>
                  <input
                    type="tel"
                    required
                    value={kycPhone}
                    onChange={(e) => setKycPhone(e.target.value)}
                    placeholder={user?.phone || "08X-XXX-XXXX"}
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] font-mono"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label className="text-[var(--text-muted)]">เลขบัตรประชาชน 13 หลัก (เข้ารหัสและปกปิดอัตโนมัติ)</label>
                  {idDigits.length > 0 && (
                    <span className={isNationalIdValid ? "text-[var(--grade-a-text)]" : "text-[var(--danger-text)]"}>
                      {isNationalIdValid ? "เลขบัตรถูกต้อง" : "กรุณากรอกให้ครบ 13 หลักที่ถูกต้อง"}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  required
                  maxLength={17}
                  value={kycNationalId}
                  onChange={(e) => setKycNationalId(e.target.value)}
                  placeholder="1-XXXX-XXXXX-XX-X"
                  className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] font-mono"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="px-3.5 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--text-muted)] inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{kycIdPhotoUrl ? "อัปโหลดรูปบัตรแล้ว" : "แนบรูปบัตรประชาชน (ถ้ามี)"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoUpload(e, "kyc")}
                    className="hidden"
                  />
                </label>
              </div>
              <ConsentCheckbox
                id="trade-in-pdpa-consent"
                checked={pdpaConsentAccepted}
                onChange={setPdpaConsentAccepted}
                required
                label="ยินยอมให้นำข้อมูลบัตรประชาชนและรายการสินค้าใช้ยืนยันตัวตนตามกฎหมายค้าของเก่า (PDPA) และยอมรับเงื่อนไขการตรวจรับซื้อของ LOOPCORE"
                description="ระบบจัดเก็บเฉพาะเลขที่ปิดบังบางส่วนและค่าแฮชเพื่อความปลอดภัย ไม่แสดงเลขเต็มบนหน้าเว็บ"
              />
            </div>

            {/* Step 5: Dropoff & Payout Method */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[var(--border)] pt-4">
              <div>
                <label className="text-xs text-[var(--text-muted)]">5. วิธีส่งมอบเครื่อง</label>
                <select
                  value={dropoffMethod}
                  onChange={(e) => setDropoffMethod(e.target.value as typeof dropoffMethod)}
                  className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                >
                  <option value="parcel_shipping">ส่งพัสดุมาที่ร้าน (Parcel Shipping)</option>
                  <option value="store_dropoff">นำมาส่งที่หน้าร้าน LOOPCORE Lab</option>
                  <option value="courier_pickup">เรียกแมสเซนเจอร์เข้ารับ (กทม.)</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-[var(--text-muted)]">รูปแบบรับเงิน / เครดิตร้าน</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setPayoutType("store_credit")}
                    className={`p-2.5 rounded-[var(--radius-btn)] border text-xs font-semibold cursor-pointer ${
                      payoutType === "store_credit"
                        ? "badge-grade-a border-[var(--grade-a)]"
                        : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]"
                    }`}
                  >
                    เครดิตร้าน (+{bonusPercent}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutType("cash_transfer")}
                    className={`p-2.5 rounded-[var(--radius-btn)] border text-xs font-semibold cursor-pointer ${
                      payoutType === "cash_transfer"
                        ? "border-[var(--border-strong)] text-[var(--text)] bg-[var(--surface-elevated)]"
                        : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]"
                    }`}
                  >
                    รับเงินโอน
                  </button>
                </div>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={submitting || !user}
              className="w-full h-11 cursor-pointer"
            >
              <span>{submitting ? "กำลังส่งคำขอ..." : "ส่งคำขอเทิร์นของเก่า"}</span>
              <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </form>

          {/* Right: Customer Trade-in Timeline & Final Offer Confirmation */}
          <div className="lg:col-span-5 space-y-4">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <Package className="w-5 h-5 text-[var(--text)]" />
              <span>สถานะเทิร์นของเก่า (6 ขั้นตอน)</span>
            </h2>

            {!user ? (
              <>
                <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">
                  เข้าสู่ระบบเพื่อดูสถานะ 6 ขั้นตอนและยืนยันราคาสุดท้าย
                </div>
                <TradeInGuidePanels />
              </>
            ) : tradeIns.length === 0 ? (
              <>
                <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-8 text-center text-sm text-[var(--text-muted)]">
                  ยังไม่มีคำขอเทิร์นของเก่าในบัญชีของคุณ
                </div>
                <TradeInGuidePanels />
              </>
            ) : (
              <>
                {tradeIns.map((ti) => {
                const st = TRADE_IN_STATUS_LABELS[ti.status] || TRADE_IN_STATUS_LABELS.submitted;
                const item = ti.items?.[0];
                return (
                  <div
                    key={ti.id}
                    className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--grade-b-text)]">
                        {ti.request_number}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${st.color}`}>
                        {lang === "th" ? st.th : st.en}
                      </span>
                    </div>

                    {item && (
                      <div>
                        <div className="font-semibold text-[var(--text)] text-sm">
                          {item.device_category}: {item.brand} {item.model}
                        </div>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">{item.specs_text}</p>
                        {item.serial_number && (
                          <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                            S/N: {item.serial_number}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 6-Step Shared Trade-in Timeline */}
                    <StatusTimeline
                      mode="trade_in"
                      currentStatus={ti.work_status || "received_request"}
                      history={ti.history || []}
                    />

                    <div className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-3 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">ช่วงราคาประเมินเบื้องต้น</span>
                        <span className="font-mono text-[var(--text)]">
                          {formatTHB(ti.estimated_min_value)}–{formatTHB(ti.estimated_max_value)}
                        </span>
                      </div>
                      {ti.offered_cash_price && (
                        <>
                          <div className="flex justify-between">
                            <span className="text-[var(--text-muted)]">ราคาสุดท้าย (เงินโอน)</span>
                            <span className="font-mono font-bold text-[var(--price)]">
                              {formatTHB(ti.offered_cash_price)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[var(--text-muted)]">
                              เครดิตร้าน (+{ti.bonus_percent}%)
                            </span>
                            <span className="font-mono font-bold text-[var(--grade-a-text)]">
                              {formatTHB(ti.offered_credit_price)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {ti.counter_offer_reason && (
                      <AlertBox variant="warning" title="หมายเหตุการตรวจสภาพ / ราคาเสนอใหม่">
                        <p className="text-xs">{ti.counter_offer_reason}</p>
                      </AlertBox>
                    )}

                    {ti.return_requested && (
                      <AlertBox variant="info" title="ขอรับอุปกรณ์คืนแล้ว">
                        <p className="text-xs">ทีมงานกำลังเตรียมจัดส่งอุปกรณ์คืนให้คุณ</p>
                      </AlertBox>
                    )}

                    {ti.status === "quoted" && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => respondQuote(ti.id, "customer_accepted")}
                          className="cursor-pointer text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          ยืนยันราคาสุดท้าย
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => respondQuote(ti.id, "customer_rejected")}
                          className="cursor-pointer text-xs text-[var(--danger-text)]"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          ขอรับของคืน
                        </Button>
                      </div>
                    )}

                    <div className="text-[11px] text-[var(--text-muted)] font-mono">
                      {formatDateTime(ti.created_at, lang)}
                    </div>
                  </div>
                );
              })}

                <details className="group rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                  <summary className="flex items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-[var(--text)] list-none [&::-webkit-details-marker]:hidden hover:bg-[var(--surface-elevated)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)]">
                    <span className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
                      <span>Preview ไทม์ไลน์ 6 ขั้นตอนและข้อแนะนำก่อนส่งของ</span>
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 group-open:rotate-180"
                    />
                  </summary>
                  <div className="border-t border-[var(--border)] p-4">
                    <TradeInGuidePanels nested />
                  </div>
                </details>
              </>
            )}
          </div>
        </div>
      </main>

      <StoreFooter />
    </div>
  );
}

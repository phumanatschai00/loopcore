"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  CreditCard,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Star,
} from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import { CompareBar } from "@/components/product/CompareBar";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import { GRADE_STANDARDS, type ProductGrade } from "@/lib/standards";
import type { HomePageData } from "@/lib/store-queries";

const BUDGET_TIERS = [
  { amount: 15000, label: "15K", usage: "ทำงาน / เรียน / เกมเบาๆ" },
  { amount: 25000, label: "25K", usage: "เกม Full HD ลื่นไหล" },
  { amount: 35000, label: "35K", usage: "เกม 2K + ตัดต่อวิดีโอ" },
  { amount: 50000, label: "50K", usage: "สตรีม + เกม AAA ปรับสุด" },
  { amount: 80000, label: "80K+", usage: "4K Ultra + งาน AI / 3D" },
];

const QUICK_TRADE_IN_MODELS: Record<
  string,
  Array<{ label: string; min: number; max: number }>
> = {
  GPU: [
    { label: "RTX 3070 / 3070 Ti", min: 7500, max: 10500 },
    { label: "RTX 3080 10GB", min: 10500, max: 13500 },
    { label: "RTX 4070 / 4070 SUPER", min: 15500, max: 19500 },
    { label: "RX 6700 XT 12GB", min: 6000, max: 8000 },
  ],
  CPU: [
    { label: "Intel Core i5-13400F / 13600K", min: 4000, max: 6500 },
    { label: "Intel Core i7-14700K", min: 8500, max: 11000 },
    { label: "AMD Ryzen 5 7500F / 7600", min: 3800, max: 5200 },
    { label: "AMD Ryzen 7 7800X3D", min: 9500, max: 12000 },
  ],
  Notebook: [
    { label: "โน้ตบุ๊กเกมมิ่ง RTX 3060 / 4050", min: 12000, max: 18000 },
    { label: "โน้ตบุ๊กเกมมิ่ง RTX 4060 / 4070", min: 20000, max: 32000 },
  ],
};

const CONDITION_MULT: Record<string, number> = {
  excellent: 1.0,
  good: 0.85,
  fair: 0.65,
};

const BRAND_PARTNERS: Array<{
  name: string;
  wordmarkClass: string;
  mark: React.ReactNode;
}> = [
  {
    name: "AMD",
    wordmarkClass: "font-bold tracking-wider uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M3 3h18v18l-5.2-5.2V8.2H8.2L3 3Z" />
        <path d="M3 13.4 8.2 8.2v7.6h7.6L10.6 21H3v-7.6Z" />
      </svg>
    ),
  },
  {
    name: "Intel",
    wordmarkClass: "font-semibold tracking-tight",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor" aria-hidden="true">
        <rect x="3" y="3" width="4.5" height="4.5" />
        <rect x="10" y="7" width="11" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="13.5" y="10.5" width="4" height="7" rx="0.5" />
      </svg>
    ),
  },
  {
    name: "NVIDIA",
    wordmarkClass: "font-bold tracking-wider uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 12C5 7.5 8.5 5.5 12 5.5c4.5 0 8 2.8 9.5 6.5-1.5 3.7-5 6.5-9.5 6.5-3.5 0-7-2-9.5-6.5Z" />
        <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    name: "ASUS",
    wordmarkClass: "font-bold tracking-[0.14em] uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
        <path d="M4 18 11.5 5 16 12.5M9 18h11l-3-5" />
      </svg>
    ),
  },
  {
    name: "MSI",
    wordmarkClass: "font-bold tracking-[0.16em] uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 20 6.5v6c0 4.2-3.4 7.4-8 8.5-4.6-1.1-8-4.3-8-8.5v-6L12 3Z" />
        <path d="M8.5 14V9.5L12 12.5l3.5-3V14" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    name: "Corsair",
    wordmarkClass: "font-semibold tracking-[0.12em] uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M5 18.5c2-4 2.5-8 1-12 3.5 2 5 6.5 4.2 12H5Z" />
        <path d="M10.5 18.5c1.8-4.6 2-9.2.2-13.5 4 2.4 5.6 7.5 4.6 13.5h-4.8Z" />
        <path d="M16 18.5c1.4-3.6 1.5-7 .2-10 3 1.8 4.2 5.4 3.4 10H16Z" />
      </svg>
    ),
  },
  {
    name: "Samsung",
    wordmarkClass: "font-bold tracking-[0.12em] uppercase",
    mark: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="9.5" ry="5" transform="rotate(-14 12 12)" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

function ReadyToShipPcCard({ pc }: { pc: ProductCardData }) {
  const { lang, t, addToCart } = useApp();
  const [imgError, setImgError] = useState(false);

  const imageSrc = imgError || !pc.image_url ? "/images/hero-pc.jpg" : pc.image_url;
  const isClearance =
    pc.condition_type === "clearance" || pc.condition_grade === "Clearance";
  const displayName = lang === "th" ? pc.name_th : pc.name;
  const hasComparePrice =
    typeof pc.compare_at_price === "number" && pc.compare_at_price > pc.sale_price;

  return (
    <article className="group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] overflow-hidden grid grid-cols-1 sm:grid-cols-12">
      <Link
        href={`/product/${pc.slug}`}
        className="relative block sm:col-span-5 aspect-[4/3] sm:aspect-auto sm:h-full sm:min-h-[220px] bg-[var(--bg)] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
      >
        <Image
          src={imageSrc}
          alt={displayName}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 42vw, 22vw"
          unoptimized={imageSrc.startsWith("data:") || imageSrc.startsWith("/api/")}
          onError={() => setImgError(true)}
          className="object-cover transition-transform duration-200 ease-[var(--ease-smooth)] group-hover:scale-[1.03]"
        />
      </Link>

      <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <StatusBadge
            conditionType={pc.condition_type}
            conditionGrade={pc.condition_grade}
            warrantyType={pc.warranty_type}
            warrantyDays={pc.warranty_days}
            compact={false}
            className="max-w-full overflow-hidden text-ellipsis"
          />

          <h3 className="text-base sm:text-lg font-semibold leading-snug">
            <Link
              href={`/product/${pc.slug}`}
              className="text-[var(--text)] hover:text-[var(--primary)] transition-colors duration-150 line-clamp-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              {displayName}
            </Link>
          </h3>

          {pc.short_description && (
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed line-clamp-2">
              {pc.short_description}
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--border)] space-y-3">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="font-mono tabular-nums text-xl font-bold text-[var(--price)]">
              {formatTHB(pc.sale_price)}
            </span>
            {hasComparePrice && (
              <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] line-through">
                {t("ราคาปกติ", "Ref.")} {formatTHB(pc.compare_at_price as number)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild variant="outline" size="sm" className="flex-1 min-w-[110px] h-9">
              <Link href={`/product/${pc.slug}`}>
                {t("ดูสเปค", "View Specs")}
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={pc.stock_qty <= 0}
              onClick={() =>
                addToCart({
                  productId: pc.id,
                  slug: pc.slug,
                  sku: pc.sku,
                  name: pc.name,
                  nameTh: pc.name_th,
                  salePrice: pc.sale_price,
                  imageUrl: pc.image_url,
                  conditionType: pc.condition_type,
                  conditionGrade: pc.condition_grade,
                  warrantyDays: pc.warranty_days,
                  requiresConsent: pc.requires_consent ?? isClearance,
                  stockQty: pc.stock_qty,
                })
              }
              className="flex-1 min-w-[130px] h-9"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>
                {pc.stock_qty > 0
                  ? t("เพิ่มลงตะกร้า", "Add to Cart")
                  : t("สินค้าหมดชั่วคราว", "Out of Stock")}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HomeClient({ initialData }: { initialData: HomePageData }) {
  const { t } = useApp();

  // Quick 30-sec Trade-in estimator state (Section 6)
  const [tiCategory, setTiCategory] = useState<"GPU" | "CPU" | "Notebook">("GPU");
  const [tiModelIdx, setTiModelIdx] = useState(0);
  const [tiCondition, setTiCondition] = useState<"excellent" | "good" | "fair">("excellent");

  const models = QUICK_TRADE_IN_MODELS[tiCategory] || QUICK_TRADE_IN_MODELS.GPU;
  const selectedModel = models[tiModelIdx] || models[0];
  const mult = CONDITION_MULT[tiCondition] ?? 0.85;
  const estMin = Math.round((selectedModel.min * mult) / 100) * 100;
  const estMax = Math.round((selectedModel.max * mult) / 100) * 100;
  const creditMax = Math.round((estMax * 1.1) / 100) * 100;
  const heroPcSlug =
    initialData.gamingPcs.find((p) => p.sku === "LC-PC-APEX-LOOP")?.slug ||
    "loopcore-apex-rtx4080s-9800x3d-rig";

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1">
        {/* 1. HERO SECTION */}
        <section data-section="hero" className="border-b border-[var(--border)] bg-[var(--bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 loop-hero-enter">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--grade-a-text)]" />
                <span>อุปกรณ์คอมมือสองผ่านตรวจ Lab 32 จุด</span>
              </div>

              <div className="space-y-3">
                <h1 className="type-display text-[var(--text)]">
                  {initialData.settings?.homepage_copy?.hero_title_th || "อัปเกรดได้ ไม่ต้องทิ้ง"}
                </h1>
                <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-xl flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="whitespace-nowrap">
                    {t("ของใหม่ประกันศูนย์", "Official-warranty new parts")}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="whitespace-nowrap">
                    {t("มือสองผ่าน Lab 32 จุด", "32-point Lab Certified used gear")}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="whitespace-nowrap">
                    {t("เทิร์นของเก่าเป็นเครดิต", "Trade-in store credit")}
                  </span>
                </p>
              </div>

              {/* Strictly 1 Orange Primary CTA + 1 Outline Secondary CTA */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg" className="h-11 px-6 group">
                  <Link href="/pc-builder">
                    {t("จัดสเปกคอม", "PC Builder")}
                    <ArrowRight className="w-4 h-4 ml-1 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="h-11 px-5">
                  <Link href="/certified">
                    {t("ดูสินค้า LOOP Certified", "Browse LOOP Certified")}
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-6 loop-hero-enter loop-hero-delay">
              <Link
                href={`/product/${heroPcSlug}`}
                className="group block loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] p-4 sm:p-5 space-y-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
              >
                <div className="relative rounded-[var(--radius-card)] overflow-hidden aspect-[16/10] bg-[var(--bg)]">
                  <Image
                    src="/images/hero-pc.jpg"
                    alt="LOOPCORE APEX X1 คอมเซ็ตสเปกเรือธง"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover transition-transform duration-250 ease-[var(--ease-smooth)] group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <div className="text-xs text-[var(--text-muted)]">
                      คอมเซ็ตพร้อมส่ง • ประกอบและเทสต์ 24 ชม.
                    </div>
                    <div className="text-base sm:text-lg font-semibold text-[var(--text)]">
                      LOOPCORE APEX X1 (Ryzen 7 9800X3D + RTX 4080 SUPER)
                    </div>
                  </div>
                  <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-start sm:justify-end gap-x-4 gap-y-1 sm:gap-1 shrink-0 pr-12 sm:pr-0">
                    <span className="font-mono tabular-nums text-lg font-bold text-[var(--price)] whitespace-nowrap">
                      ฿89,900
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] group-hover:text-[var(--text)] transition-colors duration-150 whitespace-nowrap">
                      <span>{t("ดูสเปคเต็ม", "View full specs")}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* 2. 4 TRUST PILLARS (No orange accents) */}
        <section data-section="trust-pillars" className="border-b border-[var(--border)] bg-[var(--surface)]/50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Clock, title: "ทดสอบ 24 ชม.", sub: "Stress Test เต็มโหลดก่อนส่ง" },
              { icon: ShieldCheck, title: "ประกันทุกชิ้น", sub: "ศูนย์ 3 ปี หรือร้านสูงสุด 90 วัน" },
              { icon: CreditCard, title: "ผ่อน 0%", sub: "รองรับบัตรเครดิตและ PromptPay" },
              { icon: PackageCheck, title: "ส่งด้วยกล่องกันกระแทก", sub: "แพ็กโฟมกันกระแทกแยกชิ้นใหญ่" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 p-3 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)]"
                >
                  <Icon className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--text)]">{item.title}</div>
                    <div className="text-xs text-[var(--text-muted)]">{item.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2.5 MONOCHROME BRAND PARTNER STRIP */}
        <section
          data-section="brand-partners"
          aria-label="แบรนด์พาร์ทเนอร์ฮาร์ดแวร์"
          className="border-b border-[var(--border)] bg-[var(--bg)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
            <ul className="flex flex-wrap items-center justify-center lg:justify-between gap-x-8 gap-y-4">
              {BRAND_PARTNERS.map((brand) => (
                <li
                  key={brand.name}
                  className="inline-flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)] transition-colors duration-150 select-none"
                >
                  {brand.mark}
                  <span className={brand.wordmarkClass}>{brand.name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3. BUDGET SELECTOR: 15K | 25K | 35K | 50K | 80K+ */}
        <section data-section="budget-selector" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-6">
          <SectionHeader
            title="เลือกสเปกตามงบประมาณ"
            description="กดเลือกงบเพื่อเข้าหน้าจัดสเปกคอมพร้อมตั้งงบประมาณให้อัตโนมัติ"
            action={
              <Link
                href="/pc-builder"
                className="btn-tertiary text-sm inline-flex items-center gap-1"
              >
                จัดสเปกเองทุกชิ้น
                <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {BUDGET_TIERS.map((tier) => (
              <Link
                key={tier.label}
                href={`/pc-builder?budget=${tier.amount}`}
                className="group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] p-5 flex flex-col justify-between gap-2"
              >
                <div className="font-mono tabular-nums text-2xl font-bold text-[var(--text)]">
                  งบ {tier.label}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{tier.usage}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* 4. LOOP CERTIFIED NEW ARRIVALS */}
        <section data-section="certified-new-arrivals" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <SectionHeader
            title="LOOP Certified มาใหม่"
            description="สินค้ามือสองผ่านการตรวจ Lab 32 จุด พร้อมผลเทสจริงและประกันร้านตามเกรด"
            action={
              <Link
                href="/certified"
                className="btn-tertiary text-sm inline-flex items-center gap-1"
              >
                ดูสินค้า LOOP Certified ทั้งหมด
                <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {initialData.certified.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>

        {/* 5. READY-TO-SHIP GAMING PCS */}
        <section data-section="ready-to-ship-pcs" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <SectionHeader
            title="คอมเซ็ตพร้อมส่ง"
            description="ประกอบ จัดสาย และทดสอบความเสถียร 24 ชม. พร้อมใบผลเทสประจำเครื่อง"
            action={
              <Link
                href="/shop?category=gaming-pc"
                className="btn-tertiary text-sm inline-flex items-center gap-1"
              >
                ดูคอมเซ็ตทั้งหมด
                <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {initialData.gamingPcs.map((pc) => (
              <ReadyToShipPcCard key={pc.id} pc={pc} />
            ))}
          </div>
        </section>

        {/* 6. เทิร์นของเก่าใน 30 วินาที */}
        <section data-section="trade-in-estimator" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)]">
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--grade-a-text)]">
                <RefreshCw className="w-4 h-4" />
                <span>เทิร์นของเก่า รู้ราคาทันที</span>
              </div>
              <h2 className="type-h1 text-[var(--text)]">เทิร์นของเก่าใน 30 วินาที</h2>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed">
                เลือกรุ่นและสภาพเพื่อดูช่วงราคารับซื้อเบื้องต้นทันที หากเลือกรับเป็นเครดิตร้านจะได้โบนัสเพิ่มสูงสุด 10%
              </p>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="home-ti-category" className="block text-xs text-[var(--text-muted)] mb-1">หมวดอุปกรณ์</label>
                  <select
                    id="home-ti-category"
                    value={tiCategory}
                    onChange={(e) => {
                      setTiCategory(e.target.value as "GPU" | "CPU" | "Notebook");
                      setTiModelIdx(0);
                    }}
                    className="w-full px-3 h-11 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
                  >
                    <option value="GPU">การ์ดจอ (GPU)</option>
                    <option value="CPU">ซีพียู (CPU)</option>
                    <option value="Notebook">โน้ตบุ๊ก (Notebook)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="home-ti-model" className="block text-xs text-[var(--text-muted)] mb-1">รุ่นอุปกรณ์</label>
                  <select
                    id="home-ti-model"
                    value={tiModelIdx}
                    onChange={(e) => setTiModelIdx(Number(e.target.value))}
                    className="w-full px-3 h-11 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
                  >
                    {models.map((m, i) => (
                      <option key={m.label} value={i}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="home-ti-condition" className="block text-xs text-[var(--text-muted)] mb-1">สภาพ</label>
                  <select
                    id="home-ti-condition"
                    value={tiCondition}
                    onChange={(e) => setTiCondition(e.target.value as "excellent" | "good" | "fair")}
                    className="w-full px-3 h-11 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
                  >
                    <option value="excellent">สวยครบกล่อง</option>
                    <option value="good">ใช้งานปกติ ไม่มีกล่อง</option>
                    <option value="fair">มีรอยใช้งานชัดเจน</option>
                  </select>
                </div>
              </div>

              <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-[var(--text-muted)]">ช่วงราคาประเมินเบื้องต้น</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-[var(--price)]">
                    {formatTHB(estMin)} – {formatTHB(estMax)}
                  </div>
                  <div className="text-xs text-[var(--grade-a-text)]">
                    เลือกรับเครดิตร้านได้สูงสุด <span className="font-mono tabular-nums">{formatTHB(creditMax)}</span> (+10% โบนัส)
                  </div>
                </div>
                <Button asChild size="lg" className="shrink-0">
                  <Link href="/trade-in">ส่งประเมินละเอียด</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 7. GRADE A / B / C / CLEARANCE STANDARD */}
        <section data-section="grade-standards" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <SectionHeader
            title="มาตรฐานเกรดสินค้ามือสอง"
            description="เกณฑ์ตรวจสอบเดียวกันทั้งเว็บไซต์ ชัดเจนทั้งสภาพภายนอกและระยะประกันร้าน"
            action={
              <Link
                href="/certified"
                className="btn-tertiary text-sm inline-flex items-center gap-1"
              >
                ดูรายละเอียดมาตรฐาน Lab 32 จุด
                <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(["A", "B", "C", "Clearance"] as ProductGrade[]).map((gKey) => {
              const spec = GRADE_STANDARDS[gKey];
              return (
                <div
                  key={gKey}
                  className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-[var(--text)]">
                      {spec.shortLabelTh}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {spec.conditionRange}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[var(--text)]">
                    {spec.warrantyDays > 0 ? `ประกันร้าน ${spec.warrantyDays} วัน` : "ไม่มีประกันร้าน"}
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {spec.inspectionNoteTh}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. CUSTOMER REVIEWS */}
        <section data-section="reviews" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <SectionHeader
            title="รีวิวจากลูกค้าที่สั่งซื้อจริง"
            description="ความเห็นจากผู้ซื้อสินค้าใหม่ มือสอง LOOP Certified และผู้ประกอบคอมกับเรา"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {initialData.reviews.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3"
              >
                <div className="flex items-center gap-1 text-[var(--grade-c-text)]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <div className="font-semibold text-sm text-[var(--text)]">{r.title}</div>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{r.comment}</p>
                <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="text-[var(--text)] font-medium">{r.reviewer_name}</span>
                  <span className="text-[var(--grade-a-text)]">สั่งซื้อจริง</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <CompareBar />
      {/* 9. FOOTER */}
      <StoreFooter />
    </div>
  );
}

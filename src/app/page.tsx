"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  CreditCard,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import { CompareBar } from "@/components/product/CompareBar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import { GRADE_STANDARDS, type ProductGrade } from "@/lib/standards";

interface HomePayload {
  certified: ProductCardData[];
  gamingPcs: ProductCardData[];
  reviews: Array<{
    id: string;
    reviewer_name: string;
    rating: number;
    title: string;
    comment: string;
    product_name_th: string;
    product_slug: string;
  }>;
  settings: {
    homepage_copy?: {
      hero_title_th?: string;
      hero_subtitle_th?: string;
    };
  };
}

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

export default function HomePage() {
  const { t } = useApp();
  const [data, setData] = useState<HomePayload | null>(null);

  // Quick 30-sec Trade-in estimator state (Section 6)
  const [tiCategory, setTiCategory] = useState<"GPU" | "CPU" | "Notebook">("GPU");
  const [tiModelIdx, setTiModelIdx] = useState(0);
  const [tiCondition, setTiCondition] = useState<"excellent" | "good" | "fair">("excellent");

  useEffect(() => {
    let active = true;
    fetch("/api/home")
      .then((r) => r.json())
      .then((d) => {
        if (active) setData(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const models = QUICK_TRADE_IN_MODELS[tiCategory] || QUICK_TRADE_IN_MODELS.GPU;
  const selectedModel = models[tiModelIdx] || models[0];
  const mult = CONDITION_MULT[tiCondition] ?? 0.85;
  const estMin = Math.round((selectedModel.min * mult) / 100) * 100;
  const estMax = Math.round((selectedModel.max * mult) / 100) * 100;
  const creditMax = Math.round((estMax * 1.1) / 100) * 100;

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1">
        {/* 1. HERO SECTION */}
        <section className="border-b border-[var(--border)] bg-[var(--bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 loop-fade-up">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium text-[var(--text-muted)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--grade-a-text)]" />
                <span>อุปกรณ์คอมมือสองผ่านตรวจ Lab 32 จุด</span>
              </div>

              <div className="space-y-3">
                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text)] leading-[1.15]">
                  {data?.settings?.homepage_copy?.hero_title_th || "อัปเกรดได้ ไม่ต้องทิ้ง"}
                </h1>
                <p className="text-base text-[var(--text-muted)] leading-relaxed max-w-xl">
                  {t(
                    "ของใหม่ประกันศูนย์ • มือสองผ่าน Lab 32 จุด • เทิร์นของเก่าเป็นเครดิต",
                    "Official-warranty new parts • 32-point Lab Certified used gear • Trade-in store credit"
                  )}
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

            <div className="lg:col-span-6 loop-fade-up loop-stagger-2">
              <div className="group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--text-muted)]/50 p-4 sm:p-5 space-y-3">
                <div className="relative rounded-[var(--radius-card)] overflow-hidden aspect-[16/10] bg-[var(--bg)]">
                  <img
                    src="/images/hero-pc.jpg"
                    alt="LOOPCORE APEX X1 คอมเซ็ตสเปกเรือธง"
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">
                      คอมเซ็ตพร้อมส่ง • ประกอบและเทสต์ 24 ชม.
                    </div>
                    <div className="text-base sm:text-lg font-semibold text-[var(--text)]">
                      LOOPCORE APEX X1 (Ryzen 7 9800X3D + RTX 4080 SUPER)
                    </div>
                  </div>
                  <span className="font-mono text-lg font-bold text-[var(--price)]">
                    ฿89,900
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. 4 TRUST PILLARS (No orange accents) */}
        <section className="border-b border-[var(--border)] bg-[var(--surface)]/50">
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

        {/* 3. BUDGET SELECTOR: 15K | 25K | 35K | 50K | 80K+ */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="type-h1 text-[var(--text)]">เลือกสเปกตามงบประมาณ</h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                กดเลือกงบเพื่อเข้าหน้าจัดสเปกคอมพร้อมตั้งงบประมาณให้อัตโนมัติ
              </p>
            </div>
            <Link
              href="/pc-builder"
              className="btn-tertiary text-sm inline-flex items-center gap-1"
            >
              จัดสเปกเองทุกชิ้น
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {BUDGET_TIERS.map((tier) => (
              <Link
                key={tier.label}
                href={`/pc-builder?budget=${tier.amount}`}
                className="group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] p-5 flex flex-col justify-between gap-2"
              >
                <div className="font-mono text-2xl font-bold text-[var(--text)]">
                  งบ {tier.label}
                </div>
                <div className="text-xs text-[var(--text-muted)]">{tier.usage}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* 4. LOOP CERTIFIED NEW ARRIVALS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="type-h1 text-[var(--text)]">LOOP Certified มาใหม่</h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                สินค้ามือสองผ่านการตรวจ Lab 32 จุด พร้อมผลเทสจริงและประกันร้านตามเกรด
              </p>
            </div>
            <Link
              href="/certified"
              className="btn-tertiary text-sm inline-flex items-center gap-1"
            >
              ดูสินค้า LOOP Certified ทั้งหมด
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {!data ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] h-80 motion-safe:animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {data.certified.slice(0, 4).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>

        {/* 5. READY-TO-SHIP GAMING PCS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="type-h1 text-[var(--text)]">คอมเซ็ตพร้อมส่ง</h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                ประกอบ จัดสาย และทดสอบความเสถียร 24 ชม. พร้อมใบผลเทสประจำเครื่อง
              </p>
            </div>
            <Link
              href="/shop?category=gaming-pc"
              className="btn-tertiary text-sm inline-flex items-center gap-1"
            >
              ดูคอมเซ็ตทั้งหมด
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {(data?.gamingPcs ?? []).map((pc) => (
              <ProductCard key={pc.id} product={pc} />
            ))}
          </div>
        </section>

        {/* 6. เทิร์นของเก่าใน 30 วินาที */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)]">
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
                  <label className="block text-xs text-[var(--text-muted)] mb-1">หมวดอุปกรณ์</label>
                  <select
                    value={tiCategory}
                    onChange={(e) => {
                      setTiCategory(e.target.value as "GPU" | "CPU" | "Notebook");
                      setTiModelIdx(0);
                    }}
                    className="w-full px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  >
                    <option value="GPU">การ์ดจอ (GPU)</option>
                    <option value="CPU">ซีพียู (CPU)</option>
                    <option value="Notebook">โน้ตบุ๊ก (Notebook)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">รุ่นอุปกรณ์</label>
                  <select
                    value={tiModelIdx}
                    onChange={(e) => setTiModelIdx(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  >
                    {models.map((m, i) => (
                      <option key={m.label} value={i}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">สภาพ</label>
                  <select
                    value={tiCondition}
                    onChange={(e) => setTiCondition(e.target.value as "excellent" | "good" | "fair")}
                    className="w-full px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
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
                  <div className="font-mono text-xl font-bold text-[var(--price)]">
                    {formatTHB(estMin)} – {formatTHB(estMax)}
                  </div>
                  <div className="text-xs text-[var(--grade-a-text)]">
                    เลือกรับเครดิตร้านได้สูงสุด {formatTHB(creditMax)} (+10% โบนัส)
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
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="type-h1 text-[var(--text)]">มาตรฐานเกรดสินค้ามือสอง</h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                เกณฑ์ตรวจสอบเดียวกันทั้งเว็บไซต์ ชัดเจนทั้งสภาพภายนอกและระยะประกันร้าน
              </p>
            </div>
            <Link
              href="/certified"
              className="btn-tertiary text-sm inline-flex items-center gap-1"
            >
              ดูรายละเอียดมาตรฐาน Lab 32 จุด
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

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
                    <span className="font-mono text-xs text-[var(--text-muted)]">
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
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-[var(--border)] space-y-6">
          <div>
            <h2 className="type-h1 text-[var(--text)]">รีวิวจากลูกค้าที่สั่งซื้อจริง</h2>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              ความเห็นจากผู้ซื้อสินค้าใหม่ มือสอง LOOP Certified และผู้ประกอบคอมกับเรา
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(data?.reviews ?? []).slice(0, 3).map((r) => (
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

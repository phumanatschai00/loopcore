"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Heart,
  Package,
  Scale,
  ShoppingCart,
  Star,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import { CompareBar } from "@/components/product/CompareBar";
import { ProductRichOverview } from "@/components/product/ProductRichOverview";
import { ProductPrebuiltSpecs } from "@/components/product/ProductPrebuiltSpecs";
import { ProductBenchmarkPanel } from "@/components/product/ProductBenchmarkPanel";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AlertBox } from "@/components/shared/AlertBox";
import { StickyCtaBar, type StickyCtaBadgeVariant } from "@/components/shared/StickyCtaBar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatDate, formatTHB } from "@/lib/format";
import type {
  PrebuiltComponentSpec,
  ProductBenchmarkData,
  RichOverviewItem,
} from "@/lib/product-schema";

interface ProductImageItem {
  id: string;
  url: string;
  alt_text: string;
  is_actual_photo: boolean;
  serial_number?: string | null;
  is_defect_photo?: boolean;
  defect_location?: string | null;
  defect_note?: string | null;
}

interface ProductDetailPayload {
  product: ProductCardData & {
    model: string;
    description: string;
    inspection_summary?: string;
    test_results?: Record<string, unknown>;
    shipping?: { weight_kg: number; dimensions_cm: string; fragile: boolean };
    warehouse_location?: string;
    category_slug: string;
    official_url?: string;
    rich_overview?: RichOverviewItem[];
    prebuilt_components?: PrebuiltComponentSpec[];
    benchmarks?: ProductBenchmarkData | null;
  };
  images: ProductImageItem[];
  specs: Array<{ id: string; spec_label: string; spec_value: string }>;
  reviews: Array<{
    id: string;
    reviewer_name: string;
    rating: number;
    title: string;
    comment: string;
    is_verified_purchase: boolean;
    created_at: string;
  }>;
  related: ProductCardData[];
}

export function ProductDetailClient() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const {
    lang,
    t,
    user,
    addToCart,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
  } = useApp();

  const [data, setData] = useState<ProductDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [brokenImageKeys, setBrokenImageKeys] = useState<string[]>([]);
  const markImageBroken = useCallback(
    (url: string) => {
      const normalized = url.trim();
      if (!normalized) return;
      const key = `${slug}::${normalized}`;
      setBrokenImageKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    },
    [slug]
  );
  const [qty, setQty] = useState(1);
  const [labExpanded, setLabExpanded] = useState(false);
  const [clearanceAckSlug, setClearanceAckSlug] = useState<string | null>(null);
  const [stickyVisible, setStickyVisible] = useState(false);
  const heroCtaRef = useRef<HTMLDivElement | null>(null);
  const clearanceAckRef = useRef<HTMLInputElement | null>(null);

  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [submittingRev, setSubmittingRev] = useState(false);

  const productId = data?.product?.id;

  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      return;
    }
    const target = heroCtaRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setStickyVisible(!entry.isIntersecting);
      },
      { threshold: 0 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [productId]);

  const reloadProduct = useCallback(async () => {
    const res = await fetch(`/api/products/${slug}`);
    if (res.ok) {
      const d = await res.json();
      setData(d);
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    fetch(`/api/products/${slug}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error(t("กรุณาเข้าสู่ระบบก่อนเขียนรีวิว", "Please sign in to submit a review"));
      return;
    }
    setSubmittingRev(true);
    try {
      const res = await fetch(`/api/products/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Error");
      } else {
        toast.success(t("ส่งรีวิวเรียบร้อยแล้ว", "Review published"));
        setRevTitle("");
        setRevComment("");
        await reloadProduct();
      }
    } finally {
      setSubmittingRev(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <StoreNavbar />
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] h-96 motion-safe:animate-pulse" />
        </div>
        <StoreFooter />
      </div>
    );
  }

  if (!data?.product) {
    return (
      <div className="min-h-screen flex flex-col">
        <StoreNavbar />
        <div className="flex-1 max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
          <h1 className="type-h1 text-[var(--text)]">{t("ไม่พบสินค้า", "Product Not Found")}</h1>
          <Button asChild>
            <Link href="/shop">{t("กลับไปหน้ารายการสินค้า", "Back to Marketplace")}</Link>
          </Button>
        </div>
        <StoreFooter />
      </div>
    );
  }

  const p = data.product;
  const seenImageUrls = new Set<string>();
  const validImages = data.images.filter((img) => {
    if (typeof img?.url !== "string") return false;
    const trimmed = img.url.trim();
    if (!trimmed) return false;
    if (brokenImageKeys.includes(`${slug}::${trimmed}`)) return false;
    if (seenImageUrls.has(trimmed)) return false;
    seenImageUrls.add(trimmed);
    return true;
  });
  const gallery: ProductImageItem[] =
    validImages.length > 0
      ? validImages.map((img) => ({ ...img, url: img.url.trim() }))
      : [{ id: "0", url: "/images/hardware/cpu.jpg", alt_text: p.name_th, is_actual_photo: false }];
  const safeActiveImage = activeImage < gallery.length ? activeImage : 0;

  const isClearance = p.condition_type === "clearance" || p.condition_grade === "Clearance";
  const clearanceAck = clearanceAckSlug === slug;
  const isUsed = isClearance || p.condition_type === "used_certified" || p.is_loop_certified;
  const isWishlisted = wishlistIds.includes(p.id);
  const isCompared = compareIds.includes(p.id);

  const buildCartPayload = () => ({
    productId: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    nameTh: p.name_th,
    salePrice: p.sale_price,
    imageUrl: gallery[0].url,
    conditionType: p.condition_type,
    conditionGrade: p.condition_grade,
    warrantyDays: p.warranty_days,
    requiresConsent: p.requires_consent ?? isClearance,
    stockQty: p.stock_qty,
  });

  const ensureClearanceAck = () => {
    if (isClearance && !clearanceAck) {
      toast.error(
        t(
          "กรุณากดยืนยันรับทราบสภาพสินค้า Clearance ก่อนเพิ่มลงตะกร้าหรือสั่งซื้อ",
          "Please acknowledge the Clearance condition before proceeding"
        )
      );
      clearanceAckRef.current?.focus();
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (p.stock_qty <= 0 || !ensureClearanceAck()) return;
    addToCart(buildCartPayload(), qty);
  };

  const handleBuyNow = () => {
    if (p.stock_qty <= 0 || !ensureClearanceAck()) return;
    addToCart(buildCartPayload(), qty);
    router.push("/cart");
  };

  const stickyBadgeVariant: StickyCtaBadgeVariant =
    p.stock_qty <= 0
      ? "error"
      : isClearance || (p.condition_type === "used_certified" && p.condition_grade === "C")
        ? "warning"
        : "pass";
  const stickyBadgeText =
    p.stock_qty <= 0
      ? "สินค้าหมด"
      : isClearance
        ? "Clearance"
        : p.condition_type === "used_certified" && p.condition_grade
          ? `เกรด ${p.condition_grade}`
          : "มือหนึ่ง";

  const activePhoto = gallery[safeActiveImage] || gallery[0];
  const activeUrl = activePhoto?.url || "/images/hardware/cpu.jpg";
  const isStudioImage = activeUrl.startsWith("/images/hardware/");
  const isOfficialBrandPhoto = activeUrl.startsWith("/images/products/");
  const isHardwareWebp =
    activeUrl.startsWith("/images/hardware/") &&
    !activeUrl.startsWith("/images/hardware/used/") &&
    activeUrl.endsWith(".webp");
  const isContainMainImage = isOfficialBrandPhoto || activeUrl.endsWith(".svg") || isHardwareWebp;
  const isActualLabPhoto = Boolean(activePhoto?.is_actual_photo) && !isStudioImage && !isOfficialBrandPhoto;
  const hasSerialPill = Boolean(activePhoto?.serial_number?.trim());
  const hasDefectBadge = Boolean(activePhoto?.is_defect_photo && activePhoto?.defect_location?.trim());
  const hasRichOverview = Boolean(p.rich_overview && p.rich_overview.length > 0);
  const hasPrebuiltComponents = Boolean(p.prebuilt_components && p.prebuilt_components.length > 0);
  const hasBenchmarks = Boolean(p.benchmarks);
  const primitiveTestResults = p.test_results
    ? Object.entries(p.test_results).filter(
        ([, v]) => v === null || (typeof v !== "object" && typeof v !== "function")
      )
    : [];
  const fallbackHighlights = data.specs.slice(0, 4).map((s) => ({
    label: s.spec_label,
    value: s.spec_value,
  }));
  const hasRichDetails =
    hasRichOverview ||
    Boolean(p.official_url) ||
    Boolean(
      p.description &&
        p.description.trim() &&
        p.description.trim() !== (p.short_description || "").trim()
    );
  const showConditionCaption =
    p.condition_type === "used_certified" || p.condition_type === "clearance";
  const conditionLocationText =
    p.condition_type === "clearance" || p.condition_grade === "Clearance"
      ? "ตำแหน่งจุดสังเกตตำหนิ: พบรอยใช้งานบริเวณกรอบภายนอกและพอร์ตเชื่อมต่อ (ไม่มีกล่องเดิม)"
      : p.condition_grade === "A"
        ? "ตำแหน่งตรวจสภาพ: สภาพนางฟ้า ไร้รอยขีดข่วนเด่นชัดทุกมุม (มุมเฟรม/พอร์ต/ฝาหลัง)"
        : p.condition_grade === "B"
          ? "ตำแหน่งจุดสังเกตตำหนิ: พบรอยขนแมวเล็กน้อยบริเวณขอบเฟรมด้านข้าง (ไม่มีผลต่อการใช้งาน)"
          : "ตำแหน่งจุดสังเกตตำหนิ: พบรอยถลอก/รอยใช้งานบริเวณฝาหลังและขอบมุมชัดเจน";

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 pb-28 lg:pb-24 space-y-12">
        <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <Link href="/shop" className="hover:text-[var(--text)] inline-flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" />
            {t("สินค้าทั้งหมด", "Shop")}
          </Link>
          <span>/</span>
          <Link href={`/shop?category=${p.category_slug}`} className="hover:text-[var(--text)]">
            {p.category_name_th}
          </Link>
          <span>/</span>
          <span className="text-[var(--text)] truncate">{p.brand} {p.model}</span>
        </div>

        <div id="overview" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-20">
          <div className="lg:col-span-6 space-y-3">
            <figure className="space-y-2">
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] overflow-hidden aspect-[4/3] relative">
                <Image
                  key={activeUrl || safeActiveImage}
                  src={activeUrl}
                  alt={activePhoto?.alt_text || p.name_th}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  unoptimized={activeUrl.startsWith("data:") || activeUrl.startsWith("/api/")}
                  onError={() => markImageBroken(activeUrl)}
                  className={
                    isContainMainImage
                      ? "loop-image-swap object-contain p-4"
                      : "loop-image-swap object-cover"
                  }
                />
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveImage((i) => ((i < gallery.length ? i : 0) - 1 + gallery.length) % gallery.length)}
                      aria-label={t("ภาพก่อนหน้า", "Previous image")}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[var(--surface)]/85 hover:bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center shadow-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveImage((i) => ((i < gallery.length ? i : 0) + 1) % gallery.length)}
                      aria-label={t("ภาพถัดไป", "Next image")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[var(--surface)]/85 hover:bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center shadow-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
                {(isActualLabPhoto || hasSerialPill || hasDefectBadge) && (
                  <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
                    {isActualLabPhoto && (
                      <span className="px-3 py-1 rounded-full badge-grade-a text-xs font-medium">
                        รูปถ่ายสินค้าจริงจาก Lab
                      </span>
                    )}
                    {hasSerialPill && (
                      <span className="px-3 py-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text)] text-xs font-mono font-medium">
                        S/N: {activePhoto.serial_number}
                      </span>
                    )}
                    {hasDefectBadge && (
                      <span className="px-3 py-1 rounded-full badge-grade-c text-xs font-medium">
                        ตำแหน่งตำหนิ: {activePhoto.defect_location}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {(showConditionCaption || isStudioImage || isActualLabPhoto || hasDefectBadge || (isOfficialBrandPhoto && !isActualLabPhoto)) && (
                <figcaption className="rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2.5 text-xs text-[var(--text-muted)] space-y-0.5">
                  {isStudioImage ? (
                    <>
                      <div className="font-medium text-[var(--text)]">
                        ภาพสตูดิโออ้างอิงรุ่นสินค้า: {activePhoto?.alt_text || p.name_th}
                      </div>
                      <div>ภาพตัวอย่างจากสตูดิโอเพื่อแสดงรุ่นสินค้า ไม่ใช่ภาพถ่ายเครื่องจริงรายตัว</div>
                    </>
                  ) : isOfficialBrandPhoto && !isActualLabPhoto ? (
                    <>
                      <div className="font-medium text-[var(--text)]">
                        ภาพสินค้าอย่างเป็นทางการจาก {p.brand}
                      </div>
                      <div>{activePhoto?.alt_text || p.name_th}</div>
                    </>
                  ) : (
                    <>
                      <div className="font-medium text-[var(--text)]">
                        มุมภาพ: {activePhoto?.alt_text || p.name_th}
                        {hasSerialPill ? ` · S/N: ${activePhoto.serial_number}` : ""}
                      </div>
                      {hasDefectBadge ? (
                        <div>
                          ตำแหน่งตำหนิ: {activePhoto.defect_location}
                          {activePhoto.defect_note ? ` — ${activePhoto.defect_note}` : ""}
                        </div>
                      ) : showConditionCaption ? (
                        <div>{conditionLocationText}</div>
                      ) : null}
                    </>
                  )}
                </figcaption>
              )}
            </figure>

            {gallery.length > 1 && (
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                {gallery.map((img, i) => {
                  const isOfficialCutout = img.url.startsWith("/images/products/");
                  const isContainThumb =
                    isOfficialCutout ||
                    img.url.endsWith(".svg") ||
                    (img.url.startsWith("/images/hardware/") &&
                      !img.url.startsWith("/images/hardware/used/") &&
                      img.url.endsWith(".webp"));
                  return (
                    <button
                      key={img.id || img.url}
                      type="button"
                      onClick={() => setActiveImage(i)}
                      aria-label={t(`ดูภาพที่ ${i + 1}: ${img.alt_text || p.name_th}`, `View image ${i + 1}: ${img.alt_text || p.name}`)}
                      aria-pressed={safeActiveImage === i}
                      className={`relative loop-press w-20 h-16 rounded-[var(--radius-btn)] overflow-hidden border-2 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                        isOfficialCutout ? "bg-[var(--surface-elevated)]" : "bg-[var(--surface)]"
                      } ${
                        safeActiveImage === i
                          ? "border-[var(--border-strong)] scale-[1.03]"
                          : "border-[var(--border)] opacity-80 hover:opacity-100 hover:scale-[1.02]"
                      }`}
                    >
                      <Image
                        src={img.url}
                        alt={img.alt_text}
                        fill
                        loading="eager"
                        sizes="80px"
                        unoptimized={img.url.startsWith("data:") || img.url.startsWith("/api/")}
                        onError={() => markImageBroken(img.url)}
                        className={isContainThumb ? "object-contain p-1" : "object-cover"}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge
                  conditionType={p.condition_type}
                  conditionGrade={p.condition_grade}
                  warrantyType={p.warranty_type}
                  warrantyDays={p.warranty_days}
                />
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  SKU: {p.sku}
                  {p.serial_masked ? ` · S/N: ${p.serial_masked}` : ""}
                </span>
              </div>

              <h1 className="type-h1 text-[var(--text)] leading-snug">
                {lang === "th" ? p.name_th : p.name}
              </h1>
              {p.short_description && (
                <p className="text-sm text-[var(--text-muted)] leading-relaxed line-clamp-2">
                  {p.short_description}
                </p>
              )}
            </div>

            {isClearance && (
              <AlertBox variant="warning" title="เงื่อนไขสินค้า Clearance">
                สินค้าสภาพตามจริง มีตำหนิหรืออุปกรณ์ไม่ครบ ไม่มีประกันร้าน (คืนได้ภายใน 7 วันหากใช้งานไม่ได้) ต้องกดยืนยันเงื่อนไขในหน้าชำระเงิน
              </AlertBox>
            )}

            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 space-y-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-mono tabular-nums text-3xl font-bold text-[var(--price)]">
                  {formatTHB(p.sale_price)}
                </span>
                {p.compare_at_price && p.compare_at_price > p.sale_price && (
                  <span className="text-sm text-[var(--text-muted)] line-through font-mono tabular-nums">
                    ราคามือหนึ่ง {formatTHB(p.compare_at_price)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Package className="w-4 h-4 text-[var(--grade-b)] shrink-0" />
                <span className={p.stock_qty > 0 ? "text-[var(--grade-a-text)] font-medium" : "text-[var(--danger-text)] font-medium"}>
                  {p.stock_qty > 0 ? `พร้อมส่ง ${p.stock_qty} ชิ้น` : "สินค้าหมดชั่วคราว"}
                </span>
              </div>

              {isClearance && (
                <label
                  htmlFor="clearance-ack-checkbox"
                  className="flex items-start gap-3 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] p-3 cursor-pointer"
                >
                  <input
                    ref={clearanceAckRef}
                    id="clearance-ack-checkbox"
                    type="checkbox"
                    checked={clearanceAck}
                    onChange={(e) => setClearanceAckSlug(e.target.checked ? slug : null)}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--border-strong)] accent-[var(--ring)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
                  />
                  <span className="text-xs text-[var(--text)] leading-relaxed">
                    ข้าพเจ้ารับทราบสภาพสินค้า Clearance ตามจริง ตำหนิ/อุปกรณ์ไม่ครบ และไม่มีประกันร้าน (คืนได้ภายใน 7 วันหากใช้งานไม่ได้)
                  </span>
                </label>
              )}

              <div ref={heroCtaRef} className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)]">
                    <button
                      type="button"
                      aria-label={t("ลดจำนวนสินค้า", "Decrease quantity")}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer rounded-l-[var(--radius-btn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      -
                    </button>
                    <span className="px-3 font-mono tabular-nums text-sm font-bold">{qty}</span>
                    <button
                      type="button"
                      aria-label={t("เพิ่มจำนวนสินค้า", "Increase quantity")}
                      onClick={() => setQty((q) => Math.min(Math.max(1, p.stock_qty), q + 1))}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer rounded-r-[var(--radius-btn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      +
                    </button>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    disabled={p.stock_qty <= 0}
                    onClick={handleBuyNow}
                    className="flex-1 min-w-[140px] h-11 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                  >
                    <Zap className="w-4 h-4 mr-1.5" />
                    {t("ซื้อเลย", "Buy Now")}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={p.stock_qty <= 0}
                    onClick={handleAddToCart}
                    className="flex-1 min-w-[150px] h-11 border-[var(--border-strong)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]"
                  >
                    <ShoppingCart className="w-4 h-4 mr-1.5" />
                    {t("เพิ่มลงตะกร้า", "Add to Cart")}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    onClick={() => toggleWishlist(p.id)}
                    aria-label="รายการโปรด"
                    className={
                      isWishlisted
                        ? "border-[var(--danger)] text-[var(--danger-text)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        : "cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    }
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    onClick={() => toggleCompare(p.id)}
                    aria-label="เปรียบเทียบ"
                    className={
                      isCompared
                        ? "border-[var(--grade-b)] text-[var(--grade-b-text)] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        : "cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    }
                  >
                    <Scale className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>

            {isUsed && (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3">
                <button
                  type="button"
                  onClick={() => setLabExpanded((v) => !v)}
                  className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-sm text-[var(--text)]">
                      ผลเทสต์ Lab 32 จุด {p.inspection_score ? `(${p.inspection_score}/100 คะแนน)` : ""}
                    </div>
                    <div className="font-mono tabular-nums text-xs text-[var(--grade-a-text)]">
                      {p.qc?.burn_in_hours ? `Burn-in ${p.qc.burn_in_hours} ชม.` : "Burn-in 24 ชม."}
                      {p.qc?.max_temp_c ? ` · อุณหภูมิสูงสุด ${p.qc.max_temp_c}°C` : ""}
                      {p.qc?.time_spy ? ` · Time Spy ${p.qc.time_spy.toLocaleString()} คะแนน` : ""}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] shrink-0">
                    {labExpanded ? "ย่อ" : "ดูรายละเอียด"}
                    {labExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>

                {labExpanded && (
                  <div className="pt-3 border-t border-[var(--border)] space-y-3">
                    {p.inspection_summary && (
                      <p className="text-xs text-[var(--text-muted)]">{p.inspection_summary}</p>
                    )}
                    {primitiveTestResults.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {primitiveTestResults.map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] px-3 py-2 text-xs flex justify-between gap-2"
                          >
                            <span className="text-[var(--text-muted)] capitalize">{k.replace(/_/g, " ")}</span>
                            <span className="font-mono tabular-nums font-semibold text-[var(--text)]">
                              {v === null ? "-" : String(v)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <nav
          aria-label={t("หมวดหมู่รายละเอียดสินค้า", "Product sections")}
          className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-[var(--border)] pb-3 text-sm"
        >
          <a
            href="#overview"
            className="px-3.5 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            ภาพรวม
          </a>
          <a
            href="#specs"
            className="px-3.5 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            คุณสมบัติสินค้า
          </a>
          {hasBenchmarks && (
            <a
              href="#benchmarks"
              className="px-3.5 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              ผลเทสต์ &amp; FPS
            </a>
          )}
          {hasRichDetails && (
            <a
              href="#details"
              className="px-3.5 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              รายละเอียดสินค้า
            </a>
          )}
          <a
            href="#reviews"
            className="px-3.5 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            รีวิว
          </a>
        </nav>

        <section id="specs" className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-6 scroll-mt-20">
          {hasPrebuiltComponents && (
            <ProductPrebuiltSpecs
              components={p.prebuilt_components!}
              productName={lang === "th" ? p.name_th : p.name}
            />
          )}
          <div className="space-y-4">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <Cpu className="w-5 h-5 text-[var(--text-muted)]" />
              รายละเอียดสเปกทางเทคนิค
            </h2>
            <div className="divide-y divide-[var(--border)] text-sm rounded-[var(--radius-btn)] border border-[var(--border)] overflow-hidden">
              {data.specs.length === 0 ? (
                <p className="text-[var(--text-muted)] py-3 px-4">สเปกมาตรฐานจากผู้ผลิต</p>
              ) : (
                data.specs.map((s) => (
                  <div
                    key={s.id}
                    className="py-3 px-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 even:bg-[var(--bg)]/60"
                  >
                    <span className="sm:col-span-5 text-[var(--text-muted)]">{s.spec_label}</span>
                    <span className="sm:col-span-7 text-[var(--text)] font-mono tabular-nums sm:text-right break-words">
                      {s.spec_value}
                    </span>
                  </div>
                ))
              )}
              {p.shipping && (
                <div className="py-3 px-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 even:bg-[var(--bg)]/60">
                  <span className="sm:col-span-5 text-[var(--text-muted)]">ข้อมูลจัดส่ง (น้ำหนัก / ขนาดกล่อง)</span>
                  <span className="sm:col-span-7 text-[var(--text)] font-mono tabular-nums sm:text-right">
                    {p.shipping.weight_kg} กก. / {p.shipping.dimensions_cm} ซม.
                    {p.shipping.fragile ? " (แพ็กกันกระแทกพิเศษ)" : ""}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {hasBenchmarks && (
          <section id="benchmarks" className="scroll-mt-20">
            <ProductBenchmarkPanel
              benchmarks={p.benchmarks!}
              productName={lang === "th" ? p.name_th : p.name}
              categorySlug={p.category_slug}
            />
          </section>
        )}

        {hasRichDetails && (
          <section id="details" className="scroll-mt-20">
            <ProductRichOverview
              brand={p.brand}
              description={p.description}
              richOverview={p.rich_overview}
              officialUrl={p.official_url}
              fallbackHighlights={fallbackHighlights}
            />
          </section>
        )}

        {data.related.length > 0 && (
          <section className="space-y-5">
            <h2 className="type-h2 text-[var(--text)]">สินค้าที่ใช้คู่กันได้ในหมวดเดียวกัน</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {data.related.map((rel) => (
                <ProductCard key={rel.id} product={rel} />
              ))}
            </div>
          </section>
        )}

        <section id="reviews" className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5 scroll-mt-20">
          <h2 className="type-h2 text-[var(--text)]">
            รีวิวจากผู้ซื้อ ({data.reviews.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[var(--grade-c-text)]">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{formatDate(r.created_at, lang)}</span>
                </div>
                <div className="font-semibold text-sm text-[var(--text)]">{r.title}</div>
                <p className="text-xs text-[var(--text-muted)]">{r.comment}</p>
                <div className="text-[11px] text-[var(--grade-a-text)]">{r.reviewer_name} • สั่งซื้อจริง</div>
              </div>
            ))}
          </div>

          <form onSubmit={submitReview} className="border-t border-[var(--border)] pt-4 space-y-3 max-w-xl">
            <div className="text-sm font-semibold text-[var(--text)]">เขียนรีวิวสินค้านี้</div>
            <fieldset>
              <legend className="sr-only">ให้คะแนนสินค้า</legend>
              <div className="flex items-center gap-1">
                <span className="text-xs text-[var(--text-muted)] mr-1" aria-hidden="true">คะแนน:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} ดาว`}
                    aria-pressed={revRating === star}
                    onClick={() => setRevRating(star)}
                    className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer ${star <= revRating ? "text-[var(--grade-c-text)]" : "text-[var(--border)]"}`}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="review-title" className="sr-only">
                หัวข้อรีวิว
              </label>
              <input
                id="review-title"
                type="text"
                required
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="หัวข้อรีวิว..."
                className="w-full px-3 py-2 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="review-comment" className="sr-only">
                รายละเอียดรีวิว
              </label>
              <textarea
                id="review-comment"
                required
                rows={2}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="เล่าประสบการณ์การใช้งาน..."
                className="w-full px-3 py-2.5 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:border-[var(--ring)] focus:outline-none"
              />
            </div>
            <Button type="submit" variant="outline" disabled={submittingRev} className="cursor-pointer">
              {submittingRev ? "กำลังบันทึก..." : "ส่งรีวิว"}
            </Button>
          </form>
        </section>
      </main>

      <StickyCtaBar
        showOnDesktop
        visible={stickyVisible}
        title={lang === "th" ? p.name_th : p.name}
        priceLabel="ราคาสินค้า"
        price={p.sale_price}
        badgeText={stickyBadgeText}
        badgeVariant={stickyBadgeVariant}
        sublabel={p.stock_qty > 0 ? `พร้อมส่ง ${p.stock_qty} ชิ้น` : "สินค้าหมดชั่วคราว"}
        ctaLabel={p.stock_qty > 0 ? "ซื้อเลย" : "สินค้าหมด"}
        onCtaClick={handleBuyNow}
        secondaryLabel="เพิ่มลงตะกร้า"
        onSecondaryClick={handleAddToCart}
        disabled={p.stock_qty <= 0}
        secondaryDisabled={p.stock_qty <= 0}
      />

      <CompareBar />
      <StoreFooter />
    </div>
  );
}

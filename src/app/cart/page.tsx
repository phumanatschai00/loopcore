"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CreditCard,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ConsentCheckbox } from "@/components/shared/ConsentCheckbox";
import { AlertBox } from "@/components/shared/AlertBox";
import { ProductCard, type ProductCardData } from "@/components/product/ProductCard";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { calculateShippingQuote, FREE_SHIPPING_THRESHOLD } from "@/lib/checkout-rules";
import {
  evaluateCartCouponPreview,
  type CartCouponPreviewInput,
  type CouponCartItem,
} from "@/lib/coupon-rules";
import { formatDate, formatTHB } from "@/lib/format";

interface CartProductMeta {
  id: string;
  category_slug?: string | null;
  inspection_summary?: string | null;
  photos?: string[];
  shipping?: { weight_kg?: number; fragile?: boolean };
  shipping_meta?: { weight_kg?: number; fragile?: boolean } | null;
}

type CouponInfo = CartCouponPreviewInput;

type PaymentPreviewMode = "standard" | "installment_0";

const CHECKOUT_STEPS = [
  {
    id: 1,
    labelTh: "1. ตะกร้าสินค้า",
    labelEn: "1. Cart",
    icon: ShoppingCart,
    active: true,
  },
  {
    id: 2,
    labelTh: "2. ที่อยู่และจัดส่ง",
    labelEn: "2. Shipping",
    icon: Truck,
    active: false,
  },
  {
    id: 3,
    labelTh: "3. ชำระเงิน",
    labelEn: "3. Payment",
    icon: CreditCard,
    active: false,
  },
] as const;

export default function CartPage() {
  const { lang, t, user, cart, updateCartQty, removeFromCart, cartSubtotal } = useApp();
  const [couponCode, setCouponCode] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState<CouponInfo[]>([]);
  const [allowCouponWithInstallment0, setAllowCouponWithInstallment0] = useState(false);
  const [previewPaymentMode, setPreviewPaymentMode] =
    useState<PaymentPreviewMode>("standard");
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    discountAmount: number;
    conditionLabel: string;
    expiresAt: string;
  } | null>(null);
  const [couponError, setCouponError] = useState("");
  const [clearanceAccepted, setClearanceAccepted] = useState(false);
  const [clearanceAcceptedAt, setClearanceAcceptedAt] = useState<string | null>(null);
  const [cartMetaMap, setCartMetaMap] = useState<Record<string, CartProductMeta>>({});
  const [recommended, setRecommended] = useState<ProductCardData[]>([]);

  const cartIdsParam = cart.map((c) => c.productId).filter(Boolean).join(",");

  useEffect(() => {
    if (!cartIdsParam) return;
    let active = true;
    fetch(`/api/products?ids=${encodeURIComponent(cartIdsParam)}&limit=50`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.products) return;
        const map: Record<string, CartProductMeta> = {};
        for (const p of d.products as CartProductMeta[]) {
          map[p.id] = p;
        }
        setCartMetaMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cartIdsParam]);

  useEffect(() => {
    let active = true;
    fetch("/api/coupons/validate")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.coupons) setAvailableCoupons(d.coupons);
      })
      .catch(() => {});

    fetch("/api/store-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && typeof d?.checkoutPolicy?.allow_coupon_with_installment_0 === "boolean") {
          setAllowCouponWithInstallment0(d.checkoutPolicy.allow_coupon_with_installment_0);
        }
      })
      .catch(() => {});

    fetch("/api/products?limit=4&inStock=true")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.products) setRecommended(d.products);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const couponCartItems = useMemo<CouponCartItem[]>(
    () =>
      cart.map((c) => ({
        productId: c.productId,
        conditionType: c.conditionType,
        categorySlug: cartMetaMap[c.productId]?.category_slug ?? "",
        lineTotal: c.salePrice * c.quantity,
      })),
    [cart, cartMetaMap]
  );

  const previewPaymentMethod =
    previewPaymentMode === "installment_0" ? "installment_0" : null;

  const isGuest = !user?.customerId;

  const evaluatedCoupons = useMemo(
    () =>
      availableCoupons.map((coupon) => ({
        coupon,
        evaluation: evaluateCartCouponPreview({
          coupon,
          items: couponCartItems,
          fallbackSubtotal: cartSubtotal,
          customerOrderCount: 0,
          isGuest,
          paymentMethod: previewPaymentMethod,
          allowCouponWithInstallment0,
        }),
      })),
    [
      availableCoupons,
      couponCartItems,
      cartSubtotal,
      isGuest,
      previewPaymentMethod,
      allowCouponWithInstallment0,
    ]
  );

  const appliedCouponStatus = useMemo(() => {
    if (!appliedDiscount) return null;
    if (previewPaymentMethod === "installment_0" && !allowCouponWithInstallment0) {
      return {
        valid: false as const,
        error: "ไม่สามารถใช้คูปองส่วนลดร่วมกับการผ่อนชำระ 0% ได้",
        shortReasonTh: "ใช้ไม่ได้ร่วมกับผ่อน 0%",
      };
    }
    const matched = evaluatedCoupons.find(
      (entry) => entry.coupon.code.toUpperCase() === appliedDiscount.code.toUpperCase()
    );
    if (!matched) {
      return {
        valid: true as const,
        discountAmount: appliedDiscount.discountAmount,
      };
    }
    if (!matched.evaluation.valid) {
      return matched.evaluation;
    }
    return {
      valid: true as const,
      discountAmount: matched.evaluation.discountAmount,
    };
  }, [appliedDiscount, previewPaymentMethod, allowCouponWithInstallment0, evaluatedCoupons]);

  const effectiveAppliedDiscount =
    appliedDiscount && appliedCouponStatus?.valid
      ? {
          ...appliedDiscount,
          discountAmount: appliedCouponStatus.discountAmount,
        }
      : null;

  const appliedCouponWarning =
    appliedDiscount && appliedCouponStatus && !appliedCouponStatus.valid
      ? appliedCouponStatus
      : null;

  const clearanceItems = cart.filter(
    (c) => c.conditionType === "clearance" || c.requiresConsent
  );
  const hasClearanceItem = clearanceItems.length > 0;
  const netSubtotalAfterCoupon = Math.max(
    0,
    cartSubtotal - (effectiveAppliedDiscount?.discountAmount ?? 0)
  );
  const shippingQuote = calculateShippingQuote(
    cart.map((c) => {
      const meta = cartMetaMap[c.productId];
      return {
        weightKg: Number(meta?.shipping?.weight_kg ?? meta?.shipping_meta?.weight_kg ?? 1.5),
        fragile: Boolean(meta?.shipping?.fragile ?? meta?.shipping_meta?.fragile ?? false),
        categorySlug: meta?.category_slug ?? null,
        quantity: c.quantity,
      };
    }),
    netSubtotalAfterCoupon,
    "กรุงเทพมหานคร"
  );
  const recommendedShippingOpt =
    shippingQuote.options.find((o) => o.id === shippingQuote.recommendedMethod) ||
    shippingQuote.options[0];
  const freeShippingThreshold = FREE_SHIPPING_THRESHOLD;
  const shippingFee = netSubtotalAfterCoupon === 0 ? 0 : recommendedShippingOpt.fee;
  const freeShipPct = Math.min(
    100,
    Math.round((netSubtotalAfterCoupon / freeShippingThreshold) * 100)
  );
  const finalTotal = netSubtotalAfterCoupon + shippingFee;

  const validateCouponCode = async (targetCode: string) => {
    setCouponError("");
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: targetCode,
        subtotal: cartSubtotal,
        paymentMethod: previewPaymentMethod,
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAppliedDiscount(null);
      setCouponError(d.error || "คูปองไม่สามารถใช้งานได้");
      toast.error(d.error || "คูปองใช้ไม่ได้");
    } else {
      setCouponCode(d.code);
      setAppliedDiscount(d);
      toast.success(`ใช้คูปอง ${d.code} ลด ${formatTHB(d.discountAmount)}`);
    }
  };

  const handleCouponSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await validateCouponCode(couponCode);
  };

  const checkoutHref = (() => {
    const qs = new URLSearchParams();
    if (effectiveAppliedDiscount) qs.set("coupon", effectiveAppliedDiscount.code);
    if (hasClearanceItem && clearanceAccepted) {
      qs.set("clearanceAccepted", "1");
      if (clearanceAcceptedAt) qs.set("clearanceAcceptedAt", clearanceAcceptedAt);
    }
    const s = qs.toString();
    return s ? `/checkout?${s}` : "/checkout";
  })();

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* 3-Step Visual Checkout Stepper */}
        <nav
          aria-label="ขั้นตอนการสั่งซื้อ"
          className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-3 sm:p-4"
        >
          <ol className="flex items-center justify-between gap-2 sm:gap-4">
            {CHECKOUT_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <React.Fragment key={step.id}>
                  <li
                    aria-current={step.active ? "step" : undefined}
                    className={`flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 min-w-0 flex-1 sm:flex-initial rounded-[var(--radius-btn)] px-2 py-2 sm:px-3 border text-center sm:text-left ${
                      step.active
                        ? "bg-[var(--grade-a-bg)] border-[var(--ring)] text-[var(--grade-a-text)]"
                        : "bg-transparent border-transparent text-[var(--text-muted)]"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full border shrink-0 ${
                        step.active
                          ? "bg-[var(--bg)] border-[var(--ring)] text-[var(--grade-a-text)]"
                          : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                    </span>
                    <span
                      className={`text-xs sm:text-sm leading-tight ${
                        step.active ? "font-semibold text-[var(--text)]" : "font-medium text-[var(--text-muted)]"
                      }`}
                    >
                      {lang === "th" ? step.labelTh : step.labelEn}
                    </span>
                  </li>
                  {idx < CHECKOUT_STEPS.length - 1 && (
                    <li
                      aria-hidden="true"
                      className="hidden sm:block flex-1 h-px bg-[var(--border)] min-w-4"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="type-h1 text-[var(--text)] flex items-center gap-2.5">
              <ShoppingCart className="w-6 h-6 text-[var(--text)]" aria-hidden="true" />
              {t("ขั้นที่ 1: ตะกร้าสินค้าและคูปอง", "Step 1: Cart & Coupons")}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              ตรวจสอบสภาพสินค้าและเลือกใช้คูปองส่วนลด 1 ใบต่อคำสั่งซื้อ
            </p>
          </div>
          <Link
            href="/shop"
            className="btn-tertiary text-sm rounded-[var(--radius-btn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {t("เลือกซื้อสินค้าเพิ่มเติม", "Continue Shopping")}
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-12 text-center space-y-4">
            <ShoppingCart className="w-12 h-12 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
            <h2 className="type-h2 text-[var(--text)]">
              {t("ยังไม่มีสินค้าในตะกร้า", "Your cart is currently empty")}
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              เลือกซื้อสินค้าใหม่ มือสอง LOOP Certified หรือจัดสเปกคอมใน PC Builder
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Button asChild>
                <Link href="/shop">เลือกซื้อสินค้า</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/pc-builder">จัดสเปกคอม</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Cart Items */}
            <div className="lg:col-span-8 space-y-3">
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 text-[var(--text)] font-medium">
                    <Truck className="w-4 h-4 text-[var(--grade-a-text)]" aria-hidden="true" />
                    {shippingQuote.requiresFragile
                      ? "คำสั่งซื้อมีหมวด GPU / จอ / คอมประกอบ — ใช้ขนส่งพิเศษกันกระแทก (ส่งฟรีเมื่อยอดหลังหักคูปองครบ ฿15,000)"
                      : netSubtotalAfterCoupon >= freeShippingThreshold
                        ? "ได้รับสิทธิ์จัดส่งมาตรฐานฟรีทั่วประเทศ (คิดจากยอดหลังหักคูปอง)"
                        : `ช้อปเพิ่มอีก ${formatTHB(freeShippingThreshold - netSubtotalAfterCoupon)} หลังหักคูปอง เพื่อรับสิทธิ์ส่งมาตรฐานฟรี`}
                  </span>
                  <span className="font-mono tabular-nums text-[var(--grade-a-text)]">
                    {freeShipPct}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg)] overflow-hidden">
                  <div className="h-full w-full origin-left bg-[var(--grade-a)] transition-transform duration-180 ease-[var(--ease-emil)]" style={{ transform: `scaleX(${Math.max(0, Math.min(1, freeShipPct / 100))})` }} />
                </div>
              </div>

              {cart.map((item) => (
                <div
                  key={item.productId}
                  className="loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--text-muted)]/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Image
                      src={item.imageUrl}
                      alt={item.nameTh}
                      width={80}
                      height={80}
                      unoptimized={item.imageUrl.startsWith("data:") || item.imageUrl.startsWith("/api/")}
                      className="w-20 h-20 rounded-[var(--radius-btn)] object-contain p-1.5 shrink-0 bg-[var(--bg)] border border-[var(--border)]"
                    />
                    <div className="min-w-0 space-y-1.5">
                      <StatusBadge
                        conditionType={item.conditionType}
                        conditionGrade={item.conditionGrade}
                        warrantyDays={item.warrantyDays}
                        compact
                      />
                      <Link
                        href={`/product/${item.slug}`}
                        className="block font-semibold text-[var(--text)] hover:text-[var(--primary)] text-sm sm:text-base line-clamp-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      >
                        {lang === "th" ? item.nameTh : item.name}
                      </Link>
                      <div className="text-sm font-bold text-[var(--price)] font-mono tabular-nums">
                        {formatTHB(item.salePrice)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="flex items-center rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        aria-label={`ลดจำนวน ${item.nameTh}`}
                        className="px-3 py-1.5 text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer rounded-l-[var(--radius-btn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      >
                        -
                      </button>
                      <span className="px-3 font-mono tabular-nums text-sm font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        aria-label={`เพิ่มจำนวน ${item.nameTh}`}
                        className="px-3 py-1.5 text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer rounded-r-[var(--radius-btn)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      >
                        +
                      </button>
                    </div>

                    <div className="text-right min-w-[90px]">
                      <div className="font-bold text-[var(--text)] font-mono tabular-nums">
                        {formatTHB(item.salePrice * item.quantity)}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label="ลบสินค้า"
                      className="cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}

              {hasClearanceItem && (
                <div className="space-y-3">
                  <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2.5">
                    <div className="text-xs font-semibold text-[var(--grade-c-text)]">
                      รายการตำหนิสินค้า Clearance ที่ต้องรับทราบ ({clearanceItems.length} รายการ)
                    </div>
                    {clearanceItems.map((ci) => {
                      const meta = cartMetaMap[ci.productId];
                      const defectImg =
                        meta?.photos?.find((u) => u.includes("defect")) ||
                        meta?.photos?.[0] ||
                        ci.imageUrl;
                      const defectText =
                        meta?.inspection_summary ||
                        "สินค้า Clearance มีตำหนิภายนอกหรืออุปกรณ์ไม่ครบ (คืนสินค้าได้ภายใน 7 วัน)";
                      return (
                        <div
                          key={ci.productId}
                          className="flex items-start gap-3 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-2.5 text-xs"
                        >
                          <Image
                            src={defectImg}
                            alt={`ตำหนิ ${ci.nameTh}`}
                            width={56}
                            height={56}
                            unoptimized={defectImg.startsWith("data:") || defectImg.startsWith("/api/")}
                            className="w-14 h-14 rounded-[var(--radius-btn)] object-cover shrink-0 bg-[var(--surface)] border border-[var(--border)]"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-semibold text-[var(--text)]">{ci.nameTh}</div>
                            <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                              SKU: {ci.sku} • จำนวน {ci.quantity}
                            </div>
                            <div className="text-[11px] text-[var(--grade-c-text)]">{defectText}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <ConsentCheckbox
                    id="cart-clearance-consent"
                    variant="clearance"
                    checked={clearanceAccepted}
                    onChange={(next) => {
                      setClearanceAccepted(next);
                      setClearanceAcceptedAt(next ? new Date().toISOString() : null);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Summary & Coupons (1 coupon per order + explicit conditions) */}
            <aside className="lg:col-span-4 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5">
              <h2 className="type-h2 text-[var(--text)]">สรุปยอดและคูปอง (ใช้ได้ 1 ใบ)</h2>

              {/* Payment-mode preview toggle */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  ดูสิทธิ์คูปองตามรูปแบบการชำระเงิน
                </div>
                <div
                  role="group"
                  aria-label="รูปแบบการชำระเงินสำหรับตรวจสอบคูปอง"
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)]"
                >
                  <button
                    type="button"
                    aria-pressed={previewPaymentMode === "standard"}
                    onClick={() => {
                      setPreviewPaymentMode("standard");
                      setCouponError("");
                    }}
                    className={`rounded-[calc(var(--radius-btn)-2px)] px-2.5 py-1.5 text-xs font-medium border transition-colors duration-150 ease-[var(--ease-emil)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                      previewPaymentMode === "standard"
                        ? "bg-[var(--surface-elevated)] border-[var(--ring)] text-[var(--text)]"
                        : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    ชำระปกติ
                  </button>
                  <button
                    type="button"
                    aria-pressed={previewPaymentMode === "installment_0"}
                    onClick={() => {
                      setPreviewPaymentMode("installment_0");
                      setCouponError("");
                    }}
                    className={`rounded-[calc(var(--radius-btn)-2px)] px-2.5 py-1.5 text-xs font-medium border transition-colors duration-150 ease-[var(--ease-emil)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                      previewPaymentMode === "installment_0"
                        ? "bg-[var(--surface-elevated)] border-[var(--ring)] text-[var(--text)]"
                        : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    วางแผนผ่อน 0%
                  </button>
                </div>
              </div>

              <form onSubmit={handleCouponSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="กรอกโค้ดคูปอง"
                    className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs font-mono text-[var(--text)] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  />
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  className="cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  ใช้โค้ด
                </Button>
              </form>

              {couponError && <AlertBox variant="error">{couponError}</AlertBox>}

              {appliedCouponWarning && appliedDiscount && (
                <AlertBox
                  variant="warning"
                  title={`คูปอง ${appliedDiscount.code} ไม่เข้าเงื่อนไขปัจจุบัน`}
                >
                  <div className="text-xs space-y-2">
                    <div>{appliedCouponWarning.error}</div>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedDiscount(null);
                        setCouponCode("");
                        setCouponError("");
                      }}
                      className="text-xs font-medium underline underline-offset-4 text-[var(--text)] hover:text-[var(--grade-c-text)] cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      ล้างคูปองที่เลือกไว้
                    </button>
                  </div>
                </AlertBox>
              )}

              {effectiveAppliedDiscount && (
                <AlertBox
                  variant="success"
                  title={`ใช้คูปอง ${effectiveAppliedDiscount.code} สำเร็จ`}
                >
                  <div className="text-xs space-y-0.5">
                    <div>{effectiveAppliedDiscount.conditionLabel}</div>
                    <div className="text-[var(--text-muted)]">
                      หมดอายุ: {formatDate(effectiveAppliedDiscount.expiresAt, "th")}
                    </div>
                  </div>
                </AlertBox>
              )}

              {/* Explicit coupon list with live eligibility & inline reason micro-labels */}
              {evaluatedCoupons.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-muted)]">
                    คูปองโปรโมชัน (ตรวจสอบสิทธิ์จากตะกร้าอัตโนมัติ)
                  </div>
                  {evaluatedCoupons.map(({ coupon: c, evaluation }) => {
                    const isApplied =
                      effectiveAppliedDiscount?.code.toUpperCase() ===
                      c.code.toUpperCase();

                    if (!evaluation.valid) {
                      return (
                        <button
                          key={c.code}
                          type="button"
                          disabled
                          aria-disabled="true"
                          className="w-full text-left rounded-[var(--radius-btn)] bg-[var(--bg)]/60 border border-[var(--border)] text-[var(--text-muted)] p-2.5 space-y-1 cursor-not-allowed"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                              {c.code}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                              หมดอายุ {formatDate(c.ends_at, "th")}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {c.rules?.condition_label_th || c.description}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--grade-c-text)] pt-0.5">
                            <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{evaluation.shortReasonTh}</span>
                          </div>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => validateCouponCode(c.code)}
                        aria-pressed={isApplied}
                        className={`w-full text-left rounded-[var(--radius-btn)] border p-2.5 space-y-1 transition-colors duration-150 ease-[var(--ease-emil)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                          isApplied
                            ? "border-[var(--ring)] bg-[var(--grade-a-bg)]"
                            : "bg-[var(--bg)] border-[var(--border-strong)] hover:border-[var(--ring)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-[var(--text)] font-semibold">
                            {c.code}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--grade-a-text)] shrink-0">
                            ลด {formatTHB(evaluation.discountAmount)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {c.rules?.condition_label_th || c.description}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          หมดอายุ {formatDate(c.ends_at, "th")}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2.5 text-sm border-t border-[var(--border)] pt-4">
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>ยอดรวมสินค้า</span>
                  <span className="font-mono tabular-nums text-[var(--text)]">
                    {formatTHB(cartSubtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>{recommendedShippingOpt.labelTh}</span>
                  <span className="font-mono tabular-nums text-[var(--grade-a-text)]">
                    {shippingFee === 0 ? "ฟรี" : formatTHB(shippingFee)}
                  </span>
                </div>
                {effectiveAppliedDiscount && (
                  <div className="flex justify-between text-[var(--grade-a-text)]">
                    <span>ส่วนลด ({effectiveAppliedDiscount.code})</span>
                    <span className="font-mono tabular-nums">
                      -{formatTHB(effectiveAppliedDiscount.discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold text-[var(--text)] border-t border-[var(--border)] pt-3">
                  <span>ยอดชำระโดยประมาณ</span>
                  <span className="font-mono tabular-nums text-[var(--price)]">
                    {formatTHB(finalTotal)}
                  </span>
                </div>
              </div>

              {hasClearanceItem && !clearanceAccepted ? (
                <Button type="button" disabled className="w-full h-11">
                  กรุณาติ๊กยอมรับเงื่อนไข Clearance ก่อนไปต่อ
                </Button>
              ) : (
                <Button
                  asChild
                  size="lg"
                  className="w-full h-11 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <Link href={checkoutHref}>
                    ดำเนินการไปขั้นที่ 2 (ที่อยู่และจัดส่ง)
                    <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </aside>
          </div>
        )}

        {/* Recommended add-ons */}
        {recommended.length > 0 && (
          <section className="pt-6 border-t border-[var(--border)] space-y-4">
            <h2 className="type-h2 text-[var(--text)]">สินค้าแนะนำเพิ่มเติม</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {recommended.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>

      <StoreFooter />
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShoppingCart, Tag, Trash2, Truck } from "lucide-react";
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
import { formatDate, formatTHB } from "@/lib/format";

interface CartProductMeta {
  id: string;
  category_slug?: string | null;
  inspection_summary?: string | null;
  photos?: string[];
  shipping?: { weight_kg?: number; fragile?: boolean };
  shipping_meta?: { weight_kg?: number; fragile?: boolean } | null;
}

interface CouponInfo {
  code: string;
  description: string;
  min_order_amount: number;
  ends_at: string;
  rules?: { condition_label_th?: string };
}

export default function CartPage() {
  const { lang, t, cart, updateCartQty, removeFromCart, cartSubtotal } = useApp();
  const [couponCode, setCouponCode] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState<CouponInfo[]>([]);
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

  const clearanceItems = cart.filter(
    (c) => c.conditionType === "clearance" || c.requiresConsent
  );
  const hasClearanceItem = clearanceItems.length > 0;
  const netSubtotalAfterCoupon = Math.max(
    0,
    cartSubtotal - (appliedDiscount?.discountAmount ?? 0)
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
    if (appliedDiscount) qs.set("coupon", appliedDiscount.code);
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h1 className="type-h1 text-[var(--text)] flex items-center gap-2.5">
              <ShoppingCart className="w-6 h-6 text-[var(--text)]" />
              {t("ขั้นที่ 1: ตะกร้าสินค้าและคูปอง", "Step 1: Cart & Coupons")}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              ตรวจสอบสภาพสินค้าและเลือกใช้คูปองส่วนลด 1 ใบต่อคำสั่งซื้อ
            </p>
          </div>
          <Link href="/shop" className="btn-tertiary text-sm">
            {t("เลือกซื้อสินค้าเพิ่มเติม", "Continue Shopping")}
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-12 text-center space-y-4">
            <ShoppingCart className="w-12 h-12 text-[var(--text-muted)] mx-auto" />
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
                    <Truck className="w-4 h-4 text-[var(--grade-a-text)]" />
                    {shippingQuote.requiresFragile
                      ? "คำสั่งซื้อมีหมวด GPU / จอ / คอมประกอบ — ใช้ขนส่งพิเศษกันกระแทก (ส่งฟรีเมื่อยอดหลังหักคูปองครบ ฿15,000)"
                      : netSubtotalAfterCoupon >= freeShippingThreshold
                        ? "ได้รับสิทธิ์จัดส่งมาตรฐานฟรีทั่วประเทศ (คิดจากยอดหลังหักคูปอง)"
                        : `ช้อปเพิ่มอีก ${formatTHB(freeShippingThreshold - netSubtotalAfterCoupon)} หลังหักคูปอง เพื่อรับสิทธิ์ส่งมาตรฐานฟรี`}
                  </span>
                  <span className="font-mono text-[var(--grade-a-text)]">{freeShipPct}%</span>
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
                        className="block font-semibold text-[var(--text)] hover:text-[var(--primary)] text-sm sm:text-base line-clamp-1"
                      >
                        {lang === "th" ? item.nameTh : item.name}
                      </Link>
                      <div className="text-sm font-bold text-[var(--price)] font-mono">
                        {formatTHB(item.salePrice)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="flex items-center rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        className="px-3 py-1.5 text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-3 font-mono text-sm font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        className="px-3 py-1.5 text-[var(--text)] hover:text-[var(--primary)] font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="text-right min-w-[90px]">
                      <div className="font-bold text-[var(--text)] font-mono">
                        {formatTHB(item.salePrice * item.quantity)}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label="ลบสินค้า"
                      className="cursor-pointer"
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
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">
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

              <form onSubmit={handleCouponSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="กรอกโค้ดคูปอง"
                    className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs font-mono text-[var(--text)] uppercase"
                  />
                </div>
                <Button type="submit" variant="outline" className="cursor-pointer">
                  ใช้โค้ด
                </Button>
              </form>

              {couponError && <AlertBox variant="error">{couponError}</AlertBox>}

              {appliedDiscount && (
                <AlertBox variant="success" title={`ใช้คูปอง ${appliedDiscount.code} สำเร็จ`}>
                  <div className="text-xs space-y-0.5">
                    <div>{appliedDiscount.conditionLabel}</div>
                    <div className="text-[var(--text-muted)]">
                      หมดอายุ: {formatDate(appliedDiscount.expiresAt, "th")}
                    </div>
                  </div>
                </AlertBox>
              )}

              {/* Explicit coupon list with conditions & expiry */}
              {availableCoupons.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[var(--text-muted)]">
                    คูปองที่ใช้ได้ (คลิกเพื่อตรวจสอบเงื่อนไขและใช้)
                  </div>
                  {availableCoupons.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => validateCouponCode(c.code)}
                      className="w-full text-left rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] p-2.5 space-y-1 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs text-[var(--text)] font-semibold">
                          {c.code}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          หมดอายุ {formatDate(c.ends_at, "th")}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {c.rules?.condition_label_th || c.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2.5 text-sm border-t border-[var(--border)] pt-4">
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>ยอดรวมสินค้า</span>
                  <span className="font-mono text-[var(--text)]">{formatTHB(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>{recommendedShippingOpt.labelTh}</span>
                  <span className="font-mono text-[var(--grade-a-text)]">
                    {shippingFee === 0 ? "ฟรี" : formatTHB(shippingFee)}
                  </span>
                </div>
                {appliedDiscount && (
                  <div className="flex justify-between text-[var(--grade-a-text)]">
                    <span>ส่วนลด ({appliedDiscount.code})</span>
                    <span className="font-mono">-{formatTHB(appliedDiscount.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold text-[var(--text)] border-t border-[var(--border)] pt-3">
                  <span>ยอดชำระโดยประมาณ</span>
                  <span className="font-mono text-[var(--price)]">{formatTHB(finalTotal)}</span>
                </div>
              </div>

              {hasClearanceItem && !clearanceAccepted ? (
                <Button type="button" disabled className="w-full h-11">
                  กรุณาติ๊กยอมรับเงื่อนไข Clearance ก่อนไปต่อ
                </Button>
              ) : (
                <Button asChild size="lg" className="w-full h-11">
                  <Link href={checkoutHref}>
                    ดำเนินการไปขั้นที่ 2 (ที่อยู่และจัดส่ง)
                    <ArrowRight className="w-4 h-4 ml-1.5" />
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

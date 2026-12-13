"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Landmark,
  Printer,
  QrCode,
  Tag,
  Truck,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { LoopcoreLogo } from "@/components/brand/LoopcoreLogo";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ConsentCheckbox } from "@/components/shared/ConsentCheckbox";
import { AlertBox } from "@/components/shared/AlertBox";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime, formatTHB } from "@/lib/format";
import { buildPromptPayPayload, canDisplayPromptPayQr } from "@/lib/promptpay";
import { PAYMENT_ACCOUNT_DEFAULTS, type PaymentAccountConfig } from "@/lib/standards";
import {
  calculateInstallmentSchedule,
  calculateShippingQuote,
  COD_MAX_AMOUNT,
  formatInstallmentDisplayTh,
  formatSatangThb,
  INSTALLMENT_MIN_AMOUNT,
  type ShippingMethodId,
} from "@/lib/checkout-rules";

interface CheckoutProductMeta {
  id: string;
  category_slug?: string | null;
  inspection_summary?: string | null;
  photos?: string[];
  shipping?: { weight_kg?: number; fragile?: boolean };
  shipping_meta?: { weight_kg?: number; fragile?: boolean } | null;
}

interface Address {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  address_line: string;
  district: string;
  province: string;
  postal_code: string;
  is_default: boolean;
}

interface OrderReceipt {
  order: {
    order_number: string;
    is_guest?: boolean;
    guest_email?: string | null;
    subtotal: number;
    shipping_fee: number;
    discount_amount: number;
    trade_in_credit_used: number;
    total_amount: number;
    order_status: string;
    payment_status: string;
    shipping_method?: string;
    shipping_address_snapshot: Record<string, string>;
    clearance_consent_accepted?: boolean;
    clearance_consented_at?: string | null;
    clearance_accepted_defects?: Array<{
      product_id: string;
      sku: string;
      name_th: string;
      quantity: number;
      defect_summary: string;
      defect_image_url: string;
      accepted_at?: string | null;
    }>;
    created_at: string;
  };
  items: Array<{
    id: string;
    product_name_snapshot: string;
    sku_snapshot: string;
    condition_type: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    warranty_days: number;
    serial_number?: string;
  }>;
  payments?: Array<{
    payment_method: string;
    slip_image_url: string | null;
    transfer_reference: string | null;
    status: string;
  }>;
}

function CheckoutContent() {
  const sp = useSearchParams();
  const { lang, user, refreshAuth, cart, cartSubtotal, clearCart } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Coupon, Clearance, Trade-in Credit
  const [couponCode, setCouponCode] = useState(sp.get("coupon") || "");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponConditionLabel, setCouponConditionLabel] = useState("");
  const [couponError, setCouponError] = useState("");
  const [useTradeInCredit, setUseTradeInCredit] = useState(false);
  const [clearanceConsentAccepted, setClearanceConsentAccepted] = useState(
    sp.get("clearanceAccepted") === "1"
  );
  const [clearanceConsentedAt, setClearanceConsentedAt] = useState<string | null>(() =>
    sp.get("clearanceAccepted") === "1"
      ? sp.get("clearanceAcceptedAt") || new Date().toISOString()
      : null
  );
  const [cartMetaMap, setCartMetaMap] = useState<Record<string, CheckoutProductMeta>>({});
  const [allowCouponWithInstallment0, setAllowCouponWithInstallment0] = useState(false);

  // Step 2: Guest / Member + Shipping Address + Shipping Method
  const [guestEmail, setGuestEmail] = useState("");
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [district, setDistrict] = useState("");
  const [province, setProvince] = useState("กรุงเทพมหานคร");
  const [postalCode, setPostalCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>("standard");

  // Quick member login (optional inside Step 2)
  const [loginEmail, setLoginEmail] = useState("member@loopcore.th");
  const [loginPassword, setLoginPassword] = useState("Loop@2026!");

  // Step 3: Payment + PDPA
  const [paymentMethod, setPaymentMethod] = useState<
    "promptpay_qr" | "credit_card_gateway" | "installment_0" | "bank_transfer" | "cod"
  >("promptpay_qr");
  const [installmentMonths, setInstallmentMonths] = useState<3 | 6 | 10>(6);
  const [slipImageUrl, setSlipImageUrl] = useState("");
  const [transferReference, setTransferReference] = useState("");
  const [customerNotes, setCustomerNotes] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      const saved = window.localStorage.getItem("loopcore_builder_addons_v1");
      if (!saved) return "";
      const parsed = JSON.parse(saved) as { summaryText?: string };
      return parsed.summaryText || "";
    } catch {
      return "";
    }
  });
  const [pdpaConsentAccepted, setPdpaConsentAccepted] = useState(false);
  const [paymentAccounts, setPaymentAccounts] = useState<PaymentAccountConfig>(
    PAYMENT_ACCOUNT_DEFAULTS
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Post-order confirmation & Guest-to-Member conversion
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [convertPassword, setConvertPassword] = useState("");
  const [convertPdpa, setConvertPdpa] = useState(true);
  const [convertedDone, setConvertedDone] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/store-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        if (d.paymentAccounts) {
          setPaymentAccounts({ ...PAYMENT_ACCOUNT_DEFAULTS, ...d.paymentAccounts });
        }
        if (d.checkoutPolicy) {
          setAllowCouponWithInstallment0(
            Boolean(d.checkoutPolicy.allow_coupon_with_installment_0)
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const cartIdsParam = cart.map((c) => c.productId).filter(Boolean).join(",");
  useEffect(() => {
    if (!cartIdsParam) return;
    let active = true;
    fetch(`/api/products?ids=${encodeURIComponent(cartIdsParam)}&limit=50`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.products) return;
        const map: Record<string, CheckoutProductMeta> = {};
        for (const p of d.products as CheckoutProductMeta[]) {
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
    if (!user) return;
    let active = true;
    fetch("/api/account/overview")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const list: Address[] = d.addresses || [];
        setAddresses(list);
        const def = list.find((a) => a.is_default) || list[0];
        if (def) {
          setRecipientName(def.recipient_name);
          setPhone(def.phone);
          setAddressLine(def.address_line);
          setDistrict(def.district);
          setProvince(def.province);
          setPostalCode(def.postal_code);
        } else {
          setRecipientName(user.fullName);
          setPhone(user.phone || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!couponCode || cartSubtotal <= 0) return;
    let active = true;
    fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponCode,
        subtotal: cartSubtotal,
        paymentMethod,
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
      }),
    })
      .then(async (r) => ({ ok: r.ok, d: await r.json() }))
      .then(({ ok, d }) => {
        if (!active) return;
        if (ok && d?.valid) {
          setCouponDiscount(d.discountAmount);
          setCouponConditionLabel(d.conditionLabel || d.description || "");
          setCouponError("");
        } else if (d?.error) {
          setCouponDiscount(0);
          setCouponError(d.error);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [couponCode, cartSubtotal, cart, user, paymentMethod]);

  const netSubtotalAfterCoupon = Math.max(0, cartSubtotal - couponDiscount);

  const shippingQuote = useMemo(
    () =>
      calculateShippingQuote(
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
        province
      ),
    [cart, cartMetaMap, netSubtotalAfterCoupon, province]
  );

  const chosenShippingOption =
    shippingQuote.options.find((o) => o.id === shippingMethod && o.available) ||
    shippingQuote.options.find((o) => o.id === shippingQuote.recommendedMethod && o.available) ||
    shippingQuote.options.find((o) => o.available) ||
    shippingQuote.options[0];
  const shippingFee = cartSubtotal === 0 ? 0 : chosenShippingOption.fee;

  const payableBeforeCredit = Math.max(0, netSubtotalAfterCoupon + shippingFee);
  const creditApplied =
    useTradeInCredit && user
      ? Math.min(user.tradeInCredit, payableBeforeCredit)
      : 0;
  const grandTotal = Math.max(0, payableBeforeCredit - creditApplied);

  const clearanceItems = cart.filter(
    (c) => c.conditionType === "clearance" || c.requiresConsent
  );
  const hasClearanceItem = clearanceItems.length > 0;
  const codAllowed = grandTotal <= COD_MAX_AMOUNT;
  const couponBlocksInstallment = !allowCouponWithInstallment0 && couponDiscount > 0;
  const installmentAllowed = grandTotal >= INSTALLMENT_MIN_AMOUNT && !couponBlocksInstallment;
  const selectedInstallmentSchedule = useMemo(
    () => calculateInstallmentSchedule(grandTotal, installmentMonths),
    [grandTotal, installmentMonths]
  );

  const promptPayPayload = useMemo(() => {
    if (grandTotal <= 0) return null;
    return buildPromptPayPayload(paymentAccounts.promptpay_id, grandTotal);
  }, [paymentAccounts.promptpay_id, grandTotal]);

  useEffect(() => {
    if (!promptPayPayload || paymentMethod !== "promptpay_qr" || grandTotal <= 0) {
      return;
    }
    let active = true;
    QRCode.toDataURL(promptPayPayload, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [promptPayPayload, paymentMethod, grandTotal]);

  const applyCoupon = async () => {
    setCouponError("");
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponCode,
        subtotal: cartSubtotal,
        paymentMethod,
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setCouponDiscount(0);
      setCouponConditionLabel("");
      setCouponError(d.error || "คูปองไม่สามารถใช้งานได้");
      toast.error(d.error || "คูปองใช้ไม่ได้");
    } else {
      setCouponDiscount(d.discountAmount);
      setCouponConditionLabel(d.conditionLabel || d.description || "");
      toast.success(`ใช้คูปอง ${d.code} ลด ${formatTHB(d.discountAmount)}`);
    }
  };

  const handleQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: loginEmail, password: loginPassword }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success("เข้าสู่ระบบสำเร็จ");
      await refreshAuth();
    } else {
      toast.error(d.error || "เข้าสู่ระบบไม่สำเร็จ");
    }
  };

  const handleSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "slips");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok) {
      setSlipImageUrl(d.url);
      toast.success("อัปโหลดสลิปโอนเงินสำเร็จ");
    } else {
      toast.error(d.error || "อัปโหลดไม่สำเร็จ");
    }
  };

  const goToStep2 = () => {
    if (cart.length === 0) {
      toast.error("ตะกร้าสินค้าว่างเปล่า");
      return;
    }
    if (hasClearanceItem && !clearanceConsentAccepted) {
      toast.error("กรุณาติ๊กยอมรับเงื่อนไขสินค้า Clearance ก่อนดำเนินการต่อ");
      return;
    }
    setStep(2);
  };

  const goToStep3 = () => {
    if (!user && !guestEmail.trim()) {
      toast.error("กรุณากรอกอีเมลสำหรับรับใบเสร็จ (Guest Checkout) หรือเข้าสู่ระบบ");
      return;
    }
    if (!recipientName.trim() || !phone.trim() || !addressLine.trim()) {
      toast.error("กรุณากรอกชื่อ เบอร์โทรศัพท์ และที่อยู่จัดส่งให้ครบถ้วน");
      return;
    }
    setStep(3);
  };

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    if (hasClearanceItem && !clearanceConsentAccepted) {
      setSubmitError("กรุณาติ๊กยอมรับรายการตำหนิและเงื่อนไขสินค้า Clearance ก่อนยืนยันคำสั่งซื้อ");
      return;
    }
    if (!pdpaConsentAccepted) {
      setSubmitError("กรุณายอมรับนโยบาย PDPA และเงื่อนไขการขายก่อนยืนยันคำสั่งซื้อ");
      return;
    }
    setSubmitting(true);
    try {
      const effectivePaymentMethod =
        grandTotal === 0 ? "trade_in_credit" : paymentMethod;
      const acceptedDefectsPayload = hasClearanceItem
        ? clearanceItems.map((ci) => ({
            productId: ci.productId,
            defectSummary:
              cartMetaMap[ci.productId]?.inspection_summary ||
              "สินค้า Clearance มีตำหนิภายนอกหรืออุปกรณ์ไม่ครบ",
          }))
        : undefined;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
          guestEmail: !user ? guestEmail.trim() : null,
          shippingAddress: {
            recipient_name: recipientName,
            phone,
            address_line: addressLine,
            district,
            province,
            postal_code: postalCode,
          },
          shippingMethod: chosenShippingOption.id,
          couponCode: couponDiscount > 0 ? couponCode : null,
          useTradeInCredit,
          paymentMethod: effectivePaymentMethod,
          installmentMonths: effectivePaymentMethod === "installment_0" ? installmentMonths : undefined,
          slipImageUrl: grandTotal > 0 ? slipImageUrl || null : null,
          transferReference: grandTotal > 0 ? transferReference : "",
          customerNotes,
          clearanceConsentAccepted,
          clearanceConsentedAt: clearanceConsentAccepted
            ? clearanceConsentedAt || new Date().toISOString()
            : null,
          clearanceAcceptedDefects: acceptedDefectsPayload,
          pdpaConsentAccepted,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        // Keep cart items intact and show exact failure reason
        setSubmitError(json.error || "ชำระเงินหรือสร้างคำสั่งซื้อไม่สำเร็จ");
        toast.error(json.error || "สร้างคำสั่งซื้อไม่สำเร็จ");
        return;
      }

      toast.success(json.message);
      clearCart();
      try {
        window.localStorage.removeItem("loopcore_builder_addons_v1");
      } catch {
        // ignore
      }
      refreshAuth();
      const tokenQuery = json.guestAccessToken
        ? `?token=${encodeURIComponent(json.guestAccessToken)}`
        : "";
      setGuestToken(json.guestAccessToken || null);
      const ordRes = await fetch(`/api/orders/${json.order.order_number}${tokenQuery}`);
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setReceipt(ordData);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receipt?.order || !guestToken) return;
    const res = await fetch("/api/auth/guest-convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: receipt.order.order_number,
        guestToken,
        fullName: receipt.order.shipping_address_snapshot?.recipient_name,
        password: convertPassword,
        pdpaAccepted: convertPdpa,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "สมัครสมาชิกไม่สำเร็จ");
    } else {
      setConvertedDone(true);
      toast.success(json.message);
      await refreshAuth();
    }
  };

  if (receipt) {
    const o = receipt.order;
    return (
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-10 space-y-6">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-6 print:bg-white print:text-black">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <LoopcoreLogo size="md" showTagline={false} />
              <div className="text-xs text-[var(--grade-a-text)] font-semibold mt-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                สร้างคำสั่งซื้อสำเร็จ (ส่งแจ้งเตือนไปยังอีเมลและ LINE แล้ว)
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-[var(--text-muted)]">เลขที่คำสั่งซื้อ</div>
              <div className="text-xl font-mono text-[var(--text)] font-semibold">{o.order_number}</div>
              <div className="text-xs text-[var(--text-muted)]">{formatDateTime(o.created_at, lang)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-[var(--radius-card)] bg-[var(--bg)] p-4 border border-[var(--border)]">
              <div className="text-xs text-[var(--text-muted)] mb-1">ที่อยู่จัดส่ง</div>
              <div className="font-semibold text-[var(--text)]">{o.shipping_address_snapshot?.recipient_name}</div>
              <div className="text-xs text-[var(--text-muted)] mt-1">
                {o.shipping_address_snapshot?.address_line} {o.shipping_address_snapshot?.district}{" "}
                {o.shipping_address_snapshot?.province} {o.shipping_address_snapshot?.postal_code}
              </div>
              <div className="text-xs text-[var(--text-muted)]">โทร: {o.shipping_address_snapshot?.phone}</div>
            </div>
            <div className="rounded-[var(--radius-card)] bg-[var(--bg)] p-4 border border-[var(--border)] space-y-1">
              <div className="text-xs text-[var(--text-muted)]">สถานะคำสั่งซื้อ & การชำระเงิน</div>
              <div className="text-sm font-semibold text-[var(--text)]">Order: {o.order_status}</div>
              <div className="text-sm font-semibold text-[var(--grade-a-text)]">Payment: {o.payment_status}</div>
            </div>
          </div>

          {receipt.payments?.[0]?.slip_image_url && (
            <div className="rounded-[var(--radius-card)] bg-[var(--bg)] p-4 border border-[var(--border)] flex flex-wrap items-center gap-4">
              <Image
                src={
                  guestToken
                    ? `${receipt.payments[0].slip_image_url}?token=${encodeURIComponent(guestToken)}`
                    : receipt.payments[0].slip_image_url
                }
                alt="สลิปโอนเงินที่แนบ"
                width={140}
                height={140}
                unoptimized
                className="max-h-36 w-auto rounded-[var(--radius-btn)] border border-[var(--border)] object-contain"
              />
              <div className="text-xs text-[var(--text-muted)] space-y-1">
                <div className="font-semibold text-[var(--text)]">หลักฐานสลิปการโอนเงิน</div>
                <div>เลขอ้างอิง: {receipt.payments[0].transfer_reference || "-"}</div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 text-left">สินค้า</th>
                  <th className="py-2 text-center">จำนวน</th>
                  <th className="py-2 text-right">ราคา/หน่วย</th>
                  <th className="py-2 text-right">รวม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {receipt.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-3 space-y-1">
                      <div className="font-semibold text-[var(--text)]">{it.product_name_snapshot}</div>
                      <StatusBadge
                        conditionType={it.condition_type}
                        warrantyDays={it.warranty_days}
                        compact
                      />
                    </td>
                    <td className="py-3 text-center font-mono">{it.quantity}</td>
                    <td className="py-3 text-right font-mono">{formatTHB(it.unit_price)}</td>
                    <td className="py-3 text-right font-mono font-bold text-[var(--text)]">
                      {formatTHB(it.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[var(--border)] pt-4 space-y-1.5 text-sm max-w-xs ml-auto">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">ยอดสินค้า</span>
              <span className="font-mono">{formatTHB(o.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">ค่าจัดส่ง</span>
              <span className="font-mono">{formatTHB(o.shipping_fee)}</span>
            </div>
            {Number(o.discount_amount) > 0 && (
              <div className="flex justify-between text-[var(--grade-a-text)]">
                <span>ส่วนลดคูปอง</span>
                <span className="font-mono">-{formatTHB(o.discount_amount)}</span>
              </div>
            )}
            {Number(o.trade_in_credit_used) > 0 && (
              <div className="flex justify-between text-[var(--grade-a-text)]">
                <span>Trade-in Credit</span>
                <span className="font-mono">-{formatTHB(o.trade_in_credit_used)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold text-[var(--price)] border-t border-[var(--border)] pt-2">
              <span>ยอดสุทธิ</span>
              <span className="font-mono">{formatTHB(o.total_amount)}</span>
            </div>
          </div>

          {o.clearance_consent_accepted && (o.clearance_accepted_defects?.length ?? 0) > 0 && (
            <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--grade-c)]/40 p-4 space-y-2 text-xs">
              <div className="font-semibold text-[var(--grade-c-text)]">
                บันทึกการยอมรับตำหนิสินค้า Clearance (ยืนยันเมื่อ:{" "}
                {o.clearance_consented_at ? formatDateTime(o.clearance_consented_at, lang) : "-"})
              </div>
              {o.clearance_accepted_defects?.map((d) => (
                <div key={d.product_id} className="flex items-start gap-2.5 text-[var(--text-muted)]">
                  <Image
                    src={d.defect_image_url || "/images/hardware/defect-closeup.jpg"}
                    alt={`ตำหนิ ${d.name_th}`}
                    width={40}
                    height={40}
                    unoptimized={(d.defect_image_url || "").startsWith("data:") || (d.defect_image_url || "").startsWith("/api/")}
                    className="w-10 h-10 rounded object-cover shrink-0 border border-[var(--border)]"
                  />
                  <div>
                    <div className="font-semibold text-[var(--text)]">{d.name_th} (x{d.quantity})</div>
                    <div>{d.defect_summary}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Guest -> Member 1-Click Signup with +100 LOOP Points */}
          {o.is_guest && guestToken && !convertedDone && (
            <form
              onSubmit={handleGuestConvert}
              className="no-print rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--grade-a)]/40 p-5 space-y-3"
            >
              <div className="font-semibold text-sm text-[var(--grade-a-text)]">
                สมัครสมาชิกจากคำสั่งซื้อนี้ทันที — รับ 100 LOOP Points ต้อนรับ!
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                ตั้งรหัสผ่านสำหรับอีเมล <span className="font-mono text-[var(--text)]">{o.guest_email}</span> เพื่อติดตามพัสดุและใบรับประกันในบัญชีสมาชิก
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={convertPassword}
                  onChange={(e) => setConvertPassword(e.target.value)}
                  placeholder="ตั้งรหัสผ่าน (อย่างน้อย 6 ตัวอักษร)"
                  className="flex-1 px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
                <Button type="submit" className="cursor-pointer">
                  สมัครสมาชิกและรับ 100 LOOP Points
                </Button>
              </div>
              <ConsentCheckbox
                id="guest-convert-pdpa"
                variant="pdpa"
                checked={convertPdpa}
                onChange={setConvertPdpa}
              />
            </form>
          )}

          <div className="flex flex-wrap gap-3 pt-2 no-print">
            <Button type="button" variant="outline" onClick={() => window.print()} className="cursor-pointer">
              <Printer className="w-4 h-4 mr-1.5" />
              พิมพ์ใบเสร็จ / ใบสั่งซื้อ
            </Button>
            <Button asChild>
              <Link href="/account">ติดตามคำสั่งซื้อในบัญชี</Link>
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-4">
        <h1 className="type-h1 text-[var(--text)]">ชำระเงินและยืนยันคำสั่งซื้อ</h1>

        {/* 3-Step Stepper */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { num: 1, title: "1. ตะกร้าและคูปอง" },
            { num: 2, title: "2. ที่อยู่และการจัดส่ง" },
            { num: 3, title: "3. ชำระเงิน" },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num as 1 | 2 | 3);
                }}
                className={`loop-press p-3 rounded-[var(--radius-card)] border text-left text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                  active
                    ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]"
                    : done
                      ? "bg-[var(--surface)] border-[var(--grade-a)]/50 text-[var(--grade-a-text)] cursor-pointer"
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)]"
                }`}
              >
                <span
                  className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-mono shrink-0 ${
                    active
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                      : done
                        ? "bg-[var(--grade-a)]/20 text-[var(--grade-a-text)]"
                        : "bg-[var(--bg)] text-[var(--text-muted)]"
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : s.num}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={submitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5">
              <h2 className="type-h2 text-[var(--text)]">ขั้นที่ 1: ตรวจสอบสินค้า คูปอง และเงื่อนไข</h2>

              {cart.length === 0 ? (
                <AlertBox variant="warning">
                  ไม่มีสินค้าในตะกร้า <Link href="/shop" className="underline font-semibold">กลับไปเลือกสินค้า</Link>
                </AlertBox>
              ) : (
                <div className="space-y-3">
                  {cart.map((c) => (
                    <div
                      key={c.productId}
                      className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <StatusBadge
                          conditionType={c.conditionType}
                          conditionGrade={c.conditionGrade}
                          warrantyDays={c.warrantyDays}
                          compact
                        />
                        <div className="text-sm font-semibold text-[var(--text)] truncate">{c.nameTh}</div>
                        <div className="text-xs text-[var(--text-muted)]">จำนวน {c.quantity} ชิ้น</div>
                      </div>
                      <div className="font-mono font-bold text-[var(--text)] shrink-0">
                        {formatTHB(c.salePrice * c.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Coupon 1 per order */}
              <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                <label className="text-xs font-semibold text-[var(--text-muted)]">
                  คูปองส่วนลด (ใช้ได้ 1 ใบต่อออเดอร์)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="LOOP10 / UPGRADE500 / CERTIFIED7"
                      className="w-full pl-9 pr-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs font-mono text-[var(--text)] uppercase"
                    />
                  </div>
                  <Button type="button" variant="outline" onClick={applyCoupon} className="cursor-pointer">
                    ใช้คูปอง
                  </Button>
                </div>
                {couponError && <AlertBox variant="error">{couponError}</AlertBox>}
                {couponDiscount > 0 && couponConditionLabel && (
                  <AlertBox variant="success">{couponConditionLabel}</AlertBox>
                )}
              </div>

              {user && user.tradeInCredit > 0 && (
                <label className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--grade-a)]/40 p-3.5 flex items-center justify-between gap-2 cursor-pointer">
                  <div className="flex items-center gap-2 text-xs">
                    <Coins className="w-4 h-4 text-[var(--grade-a-text)]" />
                    <div>
                      <div className="font-semibold text-[var(--text)]">ใช้ Trade-in Credit เป็นส่วนลด</div>
                      <div className="text-[var(--grade-a-text)]">คงเหลือ: {formatTHB(user.tradeInCredit)}</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={useTradeInCredit}
                    onChange={(e) => setUseTradeInCredit(e.target.checked)}
                    className="accent-[var(--primary)] w-4 h-4"
                  />
                </label>
              )}

              {hasClearanceItem && (
                <div className="space-y-3">
                  <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-[var(--grade-c-text)]">
                      รายการตำหนิสินค้า Clearance ({clearanceItems.length} รายการ)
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
                          className="flex items-start gap-3 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] p-2.5 text-xs"
                        >
                          <Image
                            src={defectImg}
                            alt={`ตำหนิ ${ci.nameTh}`}
                            width={52}
                            height={52}
                            unoptimized={defectImg.startsWith("data:") || defectImg.startsWith("/api/")}
                            className="w-13 h-13 rounded-[var(--radius-btn)] object-cover shrink-0 border border-[var(--border)]"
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
                    id="checkout-step1-clearance"
                    variant="clearance"
                    checked={clearanceConsentAccepted}
                    onChange={(next) => {
                      setClearanceConsentAccepted(next);
                      setClearanceConsentedAt(next ? new Date().toISOString() : null);
                    }}
                  />
                </div>
              )}

              <Button type="button" size="lg" onClick={goToStep2} className="w-full cursor-pointer">
                ถัดไป: ที่อยู่และการจัดส่ง
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="loop-step-advance rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[var(--text)]" />
                  ขั้นที่ 2: ที่อยู่และการจัดส่ง
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> ย้อนกลับ
                </button>
              </div>

              {!user ? (
                <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                    <UserCheck className="w-4 h-4 text-[var(--text)]" />
                    สั่งซื้อแบบไม่ต้องสมัครสมาชิก (Guest Checkout)
                  </div>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="อีเมลสำหรับรับใบเสร็จและเลขติดตามพัสดุ *"
                    className="w-full px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                  <div className="border-t border-[var(--border)] pt-3 space-y-2">
                    <div className="text-xs text-[var(--text-muted)]">
                      หรือเข้าสู่ระบบสมาชิกด่วน (เพื่อใช้คะแนนและ Trade-in Credit):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        className="px-3 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)]"
                      />
                      <input
                        type="password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="px-3 py-1.5 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)]"
                      />
                      <Button type="button" variant="outline" size="sm" onClick={handleQuickLogin} className="cursor-pointer">
                        เข้าสู่ระบบ
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                addresses.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {addresses.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setRecipientName(a.recipient_name);
                          setPhone(a.phone);
                          setAddressLine(a.address_line);
                          setDistrict(a.district);
                          setProvince(a.province);
                          setPostalCode(a.postal_code);
                        }}
                        className="px-3 py-1.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] text-xs text-[var(--text)] cursor-pointer"
                      >
                        {a.label}: {a.district}, {a.province}
                      </button>
                    ))}
                  </div>
                )
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="ชื่อผู้รับ *"
                  className="px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="เบอร์โทรศัพท์ *"
                  className="px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
              </div>
              <input
                type="text"
                required
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="บ้านเลขที่ ซอย ถนน แขวง/ตำบล *"
                className="w-full px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="เขต / อำเภอ"
                  className="px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
                <input
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="จังหวัด"
                  className="px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="รหัสไปรษณีย์"
                  className="px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                />
              </div>

              {/* Weight-based & Fragile Shipping Options */}
              <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                <div className="text-xs font-semibold text-[var(--text-muted)]">
                  ตัวเลือกการจัดส่ง (น้ำหนักรวมโดยประมาณ {shippingQuote.totalWeightKg} กก.)
                </div>
                {shippingQuote.options.map((opt) => {
                  const selectedOpt = chosenShippingOption.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!opt.available}
                      onClick={() => setShippingMethod(opt.id)}
                      className={`w-full p-3.5 rounded-[var(--radius-card)] border text-left flex items-center justify-between gap-3 transition ${
                        !opt.available
                          ? "opacity-45 cursor-not-allowed bg-[var(--bg)] border-[var(--border)]"
                          : selectedOpt
                            ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] cursor-pointer"
                            : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--text-muted)] cursor-pointer"
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-xs sm:text-sm font-semibold text-[var(--text)]">
                          {opt.labelTh}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{opt.descriptionTh}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono text-sm font-bold ${
                            opt.available
                              ? "text-[var(--grade-a-text)]"
                              : "text-[var(--text-muted)] line-through"
                          }`}
                        >
                          {opt.fee === 0 ? "ฟรี" : formatTHB(opt.fee)}
                        </span>
                        {!opt.available && (
                          <div className="text-[10px] text-[var(--text-muted)]">ไม่รองรับ</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <Button type="button" size="lg" onClick={goToStep3} className="w-full cursor-pointer">
                ถัดไป: เลือกวิธีชำระเงิน
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="loop-step-advance rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[var(--text)]" />
                  ขั้นที่ 3: ชำระเงินและยืนยัน PDPA
                </h2>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> ย้อนกลับ
                </button>
              </div>

              {grandTotal === 0 ? (
                <AlertBox
                  variant="success"
                  title="ยอดชำระสุทธิ ฿0 — ใช้ Trade-in Credit / ส่วนลดครบเต็มจำนวนแล้ว"
                >
                  ระบบจะไม่แสดง PromptPay QR และยืนยันคำสั่งซื้อทันที
                </AlertBox>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { id: "promptpay_qr", label: "พร้อมเพย์ QR Code (ตามยอดจริง)", icon: QrCode, enabled: true },
                      { id: "credit_card_gateway", label: "บัตรเครดิต / เดบิต", icon: CreditCard, enabled: true },
                      {
                        id: "installment_0",
                        label: couponBlocksInstallment
                          ? "ผ่อน 0% (ไม่ร่วมกับคูปองส่วนลด)"
                          : installmentAllowed
                            ? "ผ่อน 0% (3 / 6 / 10 เดือน)"
                            : `ผ่อน 0% (ขั้นต่ำ ${formatTHB(INSTALLMENT_MIN_AMOUNT)})`,
                        icon: CreditCard,
                        enabled: installmentAllowed,
                      },
                      { id: "bank_transfer", label: "โอนเงินธนาคาร", icon: Landmark, enabled: true },
                      {
                        id: "cod",
                        label: codAllowed
                          ? "เก็บเงินปลายทาง (COD)"
                          : `COD (จำกัดไม่เกิน ${formatTHB(COD_MAX_AMOUNT)})`,
                        icon: Truck,
                        enabled: codAllowed,
                      },
                    ].map((m) => {
                      const Icon = m.icon;
                      const active = paymentMethod === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!m.enabled}
                          onClick={() => setPaymentMethod(m.id as typeof paymentMethod)}
                          className={`p-3.5 rounded-[var(--radius-btn)] border text-left text-xs font-semibold flex items-center gap-2.5 ${
                            !m.enabled
                              ? "opacity-45 cursor-not-allowed bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]"
                              : active
                                ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] cursor-pointer"
                                : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] cursor-pointer"
                          }`}
                        >
                          <Icon className="w-4 h-4 text-[var(--text)] shrink-0" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {couponBlocksInstallment && (
                    <AlertBox variant="info" title="นโยบายคูปองและการผ่อนชำระ 0%">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span>ไม่สามารถใช้คูปองส่วนลดร่วมกับการผ่อนชำระ 0% ได้</span>
                        <button
                          type="button"
                          onClick={() => {
                            setCouponCode("");
                            setCouponDiscount(0);
                            setCouponConditionLabel("");
                            setCouponError("");
                          }}
                          className="underline font-semibold text-[var(--primary)] cursor-pointer"
                        >
                          ยกเลิกคูปองเพื่อผ่อน 0%
                        </button>
                      </div>
                    </AlertBox>
                  )}

                  {paymentMethod === "installment_0" && installmentAllowed && (
                    <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[var(--text-muted)]">เลือกระยะเวลาผ่อน 0%:</span>
                        <div className="flex flex-wrap gap-2">
                          {([3, 6, 10] as const).map((m) => {
                            const sched = calculateInstallmentSchedule(grandTotal, m);
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setInstallmentMonths(m)}
                                className={`px-3 py-1.5 rounded-[var(--radius-btn)] text-xs font-mono border cursor-pointer ${
                                  installmentMonths === m
                                    ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)] font-bold"
                                    : "bg-[var(--surface)] text-[var(--text)] border-[var(--border)]"
                                }`}
                              >
                                {m} ด. ({formatSatangThb(sched.regularSatang)}/ด.)
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] border-t border-[var(--border)] pt-2 space-y-1">
                        <div className="text-xs font-semibold text-[var(--text)]">
                          ผ่อน 0% {selectedInstallmentSchedule.months} เดือน:{" "}
                          {formatInstallmentDisplayTh(selectedInstallmentSchedule)}
                        </div>
                        <div>
                          รวมสุทธิ {formatSatangThb(selectedInstallmentSchedule.totalSatang)}
                        </div>
                      </div>
                    </div>
                  )}

                  {(paymentMethod === "bank_transfer" || paymentMethod === "promptpay_qr") && (
                    <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                      <div className="text-xs text-[var(--text-muted)] space-y-1">
                        <div className="font-semibold text-[var(--text)]">
                          {paymentAccounts.bank_name} • {paymentAccounts.account_name}
                        </div>
                        {paymentAccounts.account_number || paymentAccounts.promptpay_id ? (
                          <div className="font-mono text-sm text-[var(--text)] font-semibold">
                            {paymentAccounts.account_number ? `เลขบัญชี: ${paymentAccounts.account_number}` : ""}
                            {paymentAccounts.account_number && paymentAccounts.promptpay_id ? " | " : ""}
                            {paymentAccounts.promptpay_id ? `PromptPay: ${paymentAccounts.promptpay_id}` : ""}
                          </div>
                        ) : (
                          <div className="text-xs text-[var(--grade-c-text)]">
                            กรุณาตั้งค่าเลขบัญชีร้าน / PromptPay ID ใน Admin Settings ก่อนรับโอนเงินจริง
                          </div>
                        )}
                      </div>

                      {paymentMethod === "promptpay_qr" &&
                        canDisplayPromptPayQr(paymentAccounts.promptpay_id, grandTotal) &&
                        qrDataUrl && (
                          <div className="flex flex-col items-center gap-2 p-4 rounded-[var(--radius-card)] bg-white text-[var(--bg)]">
                            <Image src={qrDataUrl} alt="PromptPay QR Code" width={176} height={176} unoptimized className="w-44 h-44" />
                            <div className="text-xs font-bold font-mono">
                              ยอดโอน {formatTHB(grandTotal)}
                            </div>
                          </div>
                        )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={transferReference}
                          onChange={(e) => setTransferReference(e.target.value)}
                          placeholder="เวลาโอน / เลขอ้างอิงสลิป"
                          className="px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)]"
                        />
                        <label className="px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-dashed border-[var(--border)] text-xs text-[var(--text)] flex items-center justify-center gap-2 cursor-pointer">
                          <Upload className="w-4 h-4" />
                          {slipImageUrl ? (
                            <span className="inline-flex items-center gap-1.5 text-[var(--grade-a-text)]">
                              อัปโหลดสลิปแล้ว
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span>อัปโหลดรูปสลิปโอนเงิน</span>
                          )}
                          <input type="file" accept="image/*" onChange={handleSlipUpload} className="hidden" />
                        </label>
                      </div>
                      {slipImageUrl && (
                        <div className="rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] p-3 flex items-center gap-3">
                          <Image
                            src={slipImageUrl}
                            alt="ตัวอย่างสลิปโอนเงิน"
                            width={112}
                            height={112}
                            unoptimized
                            className="max-h-28 w-auto rounded-[var(--radius-btn)] border border-[var(--border)] object-contain"
                          />
                          <div className="text-xs text-[var(--text-muted)]">
                            ตัวอย่างสลิปที่แนบไว้สำหรับตรวจสอบการชำระเงิน
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="หมายเหตุเพิ่มเติมถึงร้านค้า..."
                className="w-full px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--text)]"
              />

              {hasClearanceItem && (
                <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--grade-c)]/40 p-4 space-y-3">
                  <div className="text-xs font-semibold text-[var(--grade-c-text)]">
                    ยืนยันรายการตำหนิสินค้า Clearance ก่อนชำระเงิน ({clearanceItems.length} รายการ)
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
                        className="flex items-start gap-3 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] p-2.5 text-xs"
                      >
                        <Image
                          src={defectImg}
                          alt={`ตำหนิ ${ci.nameTh}`}
                          width={52}
                          height={52}
                          unoptimized={defectImg.startsWith("data:") || defectImg.startsWith("/api/")}
                          className="w-13 h-13 rounded-[var(--radius-btn)] object-cover shrink-0 border border-[var(--border)]"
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
                  <ConsentCheckbox
                    id="checkout-step3-clearance"
                    variant="clearance"
                    checked={clearanceConsentAccepted}
                    onChange={(next) => {
                      setClearanceConsentAccepted(next);
                      setClearanceConsentedAt(next ? new Date().toISOString() : null);
                    }}
                  />
                </div>
              )}

              <ConsentCheckbox
                id="checkout-pdpa-consent"
                variant="pdpa"
                checked={pdpaConsentAccepted}
                onChange={setPdpaConsentAccepted}
              />

              {submitError && (
                <AlertBox variant="error" title="ไม่สามารถดำเนินการชำระเงินได้">
                  {submitError} (สินค้าในตะกร้าของคุณยังคงอยู่ครบถ้วน)
                </AlertBox>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={
                  submitting ||
                  cart.length === 0 ||
                  !pdpaConsentAccepted ||
                  (hasClearanceItem && !clearanceConsentAccepted)
                }
                className="w-full h-12 cursor-pointer"
              >
                {submitting ? "กำลังสร้างคำสั่งซื้อ..." : `ยืนยันสั่งซื้อ (${formatTHB(grandTotal)})`}
              </Button>
            </div>
          )}
        </div>

        {/* Right Sticky Summary */}
        <aside className="lg:col-span-5 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-4 lg:sticky lg:top-24">
          <h2 className="type-h2 text-[var(--text)]">สรุปคำสั่งซื้อ</h2>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map((c) => (
              <div key={c.productId} className="flex justify-between gap-3 text-xs border-b border-[var(--border)] pb-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--text)] truncate">{c.nameTh}</div>
                  <div className="text-[var(--text-muted)]">x{c.quantity}</div>
                </div>
                <div className="font-mono font-bold text-[var(--text)] shrink-0">
                  {formatTHB(c.salePrice * c.quantity)}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm border-t border-[var(--border)] pt-3">
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>ยอดสินค้า</span>
              <span className="font-mono">{formatTHB(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[var(--text-muted)]">
              <span>ค่าจัดส่ง ({chosenShippingOption.labelTh})</span>
              <span className="font-mono">{shippingFee === 0 ? "ฟรี" : formatTHB(shippingFee)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-[var(--grade-a-text)]">
                <span>ส่วนลดคูปอง ({couponCode.toUpperCase()})</span>
                <span className="font-mono">-{formatTHB(couponDiscount)}</span>
              </div>
            )}
            {creditApplied > 0 && (
              <div className="flex justify-between text-[var(--grade-a-text)]">
                <span>Trade-in Credit</span>
                <span className="font-mono">-{formatTHB(creditApplied)}</span>
              </div>
            )}
            <div className="flex justify-between text-xl font-bold text-[var(--text)] border-t border-[var(--border)] pt-3">
              <span>ยอดชำระสุทธิ</span>
              <span className="font-mono text-[var(--price)]">{formatTHB(grandTotal)}</span>
            </div>
          </div>
        </aside>
      </form>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <Suspense fallback={<div className="flex-1 p-10 text-sm text-[var(--text-muted)]">กำลังโหลดหน้าชำระเงิน...</div>}>
        <CheckoutContent />
      </Suspense>
      <StoreFooter />
    </div>
  );
}

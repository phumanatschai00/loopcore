"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  ShoppingBag,
  CheckCircle2,
  XCircle,
  Truck,
  Printer,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime, formatTHB, ORDER_STATUS_LABELS } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminOrder {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  total_amount: number;
  order_status: string;
  payment_status: string;
  carrier: string;
  tracking_number: string | null;
  created_at: string;
  shipping_address_snapshot: Record<string, string>;
  items: Array<{ product_name_snapshot: string; sku_snapshot: string; quantity: number; line_total: number }>;
  payments: Array<{
    payment_method: string;
    amount: number;
    slip_image_url: string | null;
    transfer_reference: string | null;
    status: string;
  }>;
}

export default function AdminOrdersPage() {
  const { lang, t } = useApp();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [nextStatus, setNextStatus] = useState("");
  const [carrier, setCarrier] = useState("Kerry Express");
  const [trackingNumber, setTrackingNumber] = useState("");

  const loadOrders = async () => {
    const res = await fetch("/api/admin/orders");
    if (res.ok) {
      const d = await res.json();
      setOrders(d.orders || []);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/orders")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setOrders(d.orders || []);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openOrder = (o: AdminOrder) => {
    setSelected(o);
    setNextStatus(o.order_status);
    setCarrier(o.carrier || "Kerry Express");
    setTrackingNumber(o.tracking_number || "");
  };

  const mutateOrder = async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/admin/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Update failed");
    else {
      toast.success(d.message);
      setSelected(null);
      loadOrders();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <ShoppingBag className="w-6 h-6 text-[var(--text)]" />
          {t("จัดการคำสั่งซื้อและการชำระเงิน", "Order & Payment Management")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          {t("ตรวจสอบสลิปโอนเงิน อนุมัติชำระเงิน อัปเดตสถานะ ใส่เลข Tracking หรือคืนสินค้า/คืนสต็อก", "Verify payment slips, update order statuses, assign tracking numbers, and manage cancellations/refunds")}
        </p>
      </div>

      <div className="loop-glass rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--text-muted)] text-left">
              <tr>
                <th className="p-3.5">{t("เลขที่คำสั่งซื้อ", "Order #")}</th>
                <th className="p-3.5">{t("ลูกค้า", "Customer")}</th>
                <th className="p-3.5">{t("สถานะชำระเงิน", "Payment")}</th>
                <th className="p-3.5">{t("สถานะคำสั่งซื้อ", "Order Status")}</th>
                <th className="p-3.5">{t("Tracking", "Tracking")}</th>
                <th className="p-3.5 text-right">{t("ยอดสุทธิ", "Total")}</th>
                <th className="p-3.5 text-right">{t("จัดการ", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {orders.map((o) => {
                const st = ORDER_STATUS_LABELS[o.order_status] || ORDER_STATUS_LABELS.pending_payment;
                return (
                  <tr key={o.id} className="hover:bg-[var(--surface-elevated)]/60">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-[var(--primary)]">{o.order_number}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{formatDateTime(o.created_at, lang)}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-[var(--text)]">{o.customer_name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{o.customer_phone}</div>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          o.payment_status === "paid"
                            ? "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)]"
                            : o.payment_status === "pending_verification"
                              ? "bg-[var(--grade-c-bg)] text-[var(--grade-c-text)]"
                              : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {o.payment_status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.color}`}>
                        {st[lang]}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-xs text-[var(--grade-b-text)]">
                      {o.tracking_number || "-"}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-[var(--text)]">
                      {formatTHB(o.total_amount)}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openOrder(o)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 hover:bg-[var(--grade-b)]/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        {t("ตรวจสอบ", "Manage")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail & Slip Verification Modal */}
      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{t("จัดการคำสั่งซื้อ", "Order Details")}: <span className="text-[var(--primary)] font-mono">{selected?.order_number}</span></span>
              <button type="button" onClick={() => window.print()} className="text-xs px-3 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] inline-flex items-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> {t("พิมพ์ใบสั่งซื้อ", "Print")}
              </button>
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-5 pt-2 text-xs sm:text-sm">
              {/* Items */}
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 space-y-2">
                {selected.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>{it.product_name_snapshot} x{it.quantity}</span>
                    <span className="font-mono font-bold">{formatTHB(it.line_total)}</span>
                  </div>
                ))}
                <div className="border-t border-[var(--border)] pt-2 flex justify-between font-bold text-[var(--price)]">
                  <span>{t("ยอดสุทธิ", "Grand Total")}</span>
                  <span className="font-mono">{formatTHB(selected.total_amount)}</span>
                </div>
              </div>

              {/* Payment Slip Verification */}
              {selected.payments?.[0] && (
                <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-bold">{t("หลักฐานการชำระเงิน", "Payment Proof")} ({selected.payments[0].payment_method})</span>
                    <span className="font-mono text-xs text-[var(--grade-b-text)]">Ref: {selected.payments[0].transfer_reference || "-"}</span>
                  </div>
                  {selected.payments[0].slip_image_url && (
                    <Image src={selected.payments[0].slip_image_url} alt="Payment Slip" width={320} height={224} unoptimized className="max-h-56 w-auto rounded-lg border border-[var(--border-strong)] object-contain" />
                  )}
                  {selected.payments[0].status === "pending" && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => mutateOrder({ orderId: selected.id, paymentDecision: "verified" })}
                        className="py-2 rounded-xl bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {t("ยืนยันยอดเงินถูกต้อง", "Verify Payment")}
                      </button>
                      <button
                        type="button"
                        onClick={() => mutateOrder({ orderId: selected.id, paymentDecision: "rejected", rejectionReason: "ยอดเงิน/สลิปไม่ถูกต้อง" })}
                        className="py-2 rounded-xl bg-rose-500/20 text-rose-400 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        {t("ปฏิเสธสลิป", "Reject Slip")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Order Status & Tracking Update */}
              <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-4 space-y-3">
                <div className="font-bold flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[var(--grade-b-text)]" />
                  {t("อัปเดตสถานะจัดส่ง & เลข Tracking", "Fulfillment & Tracking")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs">
                    {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v.th} ({v.en})</option>
                    ))}
                  </select>
                  <input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="Kerry / Flash" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs" />
                  <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="Tracking Number" className="px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs font-mono" />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    mutateOrder({
                      orderId: selected.id,
                      orderStatus: nextStatus,
                      carrier,
                      trackingNumber,
                    })
                  }
                  className="w-full py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-xs cursor-pointer"
                >
                  {t("บันทึกสถานะคำสั่งซื้อ (คืนสต็อกอัตโนมัติหากยกเลิก/คืนเงิน)", "Save Order Status")}
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

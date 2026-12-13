"use client";

import React, { useEffect, useState } from "react";
import { Boxes, AlertTriangle, PlusCircle, History, Barcode } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime } from "@/lib/format";

interface StockRow {
  product_id: string;
  sku: string;
  name_th: string;
  condition_type: string;
  quantity_on_hand: number;
  low_stock_threshold: number;
  warehouse_location: string;
}

export default function AdminInventoryPage() {
  const { lang, t } = useApp();
  const [stockItems, setStockItems] = useState<StockRow[]>([]);
  const [transactions, setTransactions] = useState<Array<{
    id: string;
    sku: string;
    name_th: string;
    transaction_type: string;
    quantity_change: number;
    balance_after: number;
    serial_number?: string;
    notes: string;
    actor_name?: string;
    created_at: string;
  }>>([]);
  const [serials, setSerials] = useState<Array<{
    id: string;
    sku: string;
    name_th: string;
    serial_number: string;
    status: string;
  }>>([]);
  const [claimIntakeQueue, setClaimIntakeQueue] = useState<Array<{
    id: string;
    claim_code: string;
    serial_number?: string;
    product_name: string;
    work_status: string;
    customer_name: string;
  }>>([]);

  const [selectedProductId, setSelectedProductId] = useState("");
  const [transactionType, setTransactionType] = useState<"stock_in" | "adjustment">("stock_in");
  const [quantityChange, setQuantityChange] = useState(5);
  const [serialNumber, setSerialNumber] = useState("");
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    const res = await fetch("/api/admin/inventory");
    if (res.ok) {
      const d = await res.json();
      setStockItems(d.stockItems || []);
      setTransactions(d.transactions || []);
      setSerials(d.serials || []);
      setClaimIntakeQueue(d.claimIntakeQueue || []);
      if (d.stockItems?.[0] && !selectedProductId) {
        setSelectedProductId(d.stockItems[0].product_id);
      }
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/inventory")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setStockItems(d.stockItems || []);
        setTransactions(d.transactions || []);
        setSerials(d.serials || []);
        setClaimIntakeQueue(d.claimIntakeQueue || []);
        if (d.stockItems?.[0]) {
          setSelectedProductId((prev) => prev || d.stockItems[0].product_id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleStockUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: selectedProductId,
        transactionType,
        quantityChange: Number(quantityChange),
        serialNumber,
        notes,
      }),
    });
    const d = await res.json();
    if (!res.ok) toast.error(d.error || "Failed");
    else {
      toast.success(d.message);
      setSerialNumber("");
      setNotes("");
      loadData();
    }
  };

  const handleSerialStatus = async (serialId: string, status: string) => {
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_serial_status", serialId, status }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      loadData();
    } else toast.error(d.error || "Failed");
  };

  const handleClaimWarehouseAction = async (
    claimId: string,
    action: "receive_claim_item" | "ship_claim_return",
    serialNumber?: string
  ) => {
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, claimId, serialNumber }),
    });
    const d = await res.json();
    if (res.ok) {
      toast.success(d.message);
      loadData();
    } else toast.error(d.error || "Failed");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
          <Boxes className="w-6 h-6 text-[var(--grade-b-text)]" />
          {t("จัดการคลังสินค้า & Serial Number", "Inventory & Serial Management")}
        </h1>
        <p className="text-xs text-[var(--text-muted)]">{t("รับสินค้าเข้าสต็อก ปรับยอดคงเหลือ ตรวจสอบประวัติเข้า-ออก และจัดการ Serial Number", "Stock intake, adjustments, low-stock alerts, serial tracking, and movement ledger")}</p>
      </div>

      {/* Stock In / Adjustment Form */}
      <form onSubmit={handleStockUpdate} className="loop-glass rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
        <div className="lg:col-span-2">
          <label className="text-xs text-[var(--text-muted)]">{t("เลือกสินค้า", "Product")}</label>
          <select value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs text-[var(--text)]">
            {stockItems.map((s) => (
              <option key={s.product_id} value={s.product_id}>
                [{s.sku}] {s.name_th} (คงเหลือ {s.quantity_on_hand})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-[var(--text-muted)]">{t("ประเภทรายการ", "Type")}</label>
          <select value={transactionType} onChange={(e) => setTransactionType(e.target.value as "stock_in" | "adjustment")} className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs text-[var(--text)]">
            <option value="stock_in">{t("รับเข้า (+Stock In)", "Stock In (+)")}</option>
            <option value="adjustment">{t("ปรับยอดสต็อก (+/-)", "Adjustment")}</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-[var(--text-muted)]">{t("จำนวน (+/-)", "Qty Change")}</label>
          <input type="number" required value={quantityChange} onChange={(e) => setQuantityChange(Number(e.target.value))} className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs font-mono text-[var(--text)]" />
        </div>
        <div>
          <label className="text-xs text-[var(--text-muted)]">Serial Number</label>
          <input value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} placeholder="SN-..." className="w-full mt-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-xs font-mono text-[var(--text)]" />
        </div>
        <button type="submit" className="py-2.5 px-4 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <PlusCircle className="w-4 h-4" />
          {t("บันทึกสต็อก", "Apply Stock")}
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Stock Table */}
        <div className="lg:col-span-7 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-[var(--text)] text-sm">{t("สต็อกคงเหลือปัจจุบัน", "Current Warehouse Stock")}</h2>
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-xs">
              <thead className="border-b border-[var(--border)] text-[var(--text-muted)] text-left">
                <tr>
                  <th className="py-2">SKU / {t("สินค้า", "Product")}</th>
                  <th className="py-2">{t("คลัง", "Location")}</th>
                  <th className="py-2 text-center">{t("คงเหลือ", "On Hand")}</th>
                  <th className="py-2 text-right">{t("สถานะ", "Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {stockItems.map((item) => {
                  const isLow = item.quantity_on_hand <= item.low_stock_threshold;
                  return (
                    <tr key={item.product_id}>
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-[var(--text)] line-clamp-1">{item.name_th}</div>
                        <div className="font-mono text-[10px] text-[var(--text-muted)]">{item.sku}</div>
                      </td>
                      <td className="py-2.5 font-mono text-[var(--text-muted)]">{item.warehouse_location}</td>
                      <td className="py-2.5 text-center font-mono font-bold text-[var(--text)]">{item.quantity_on_hand}</td>
                      <td className="py-2.5 text-right">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] text-[10px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] text-[10px] font-bold">OK</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Movement History & Serials */}
        <div className="lg:col-span-5 space-y-5">
          <div className="loop-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--grade-b-text)]" />
              {t("ประวัติเคลื่อนไหวสต็อกล่าสุด", "Recent Inventory Ledger")}
            </h2>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs">
              {transactions.map((tr) => (
                <div key={tr.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-2.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text)] truncate">{tr.name_th}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{tr.transaction_type} • {tr.notes}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">{formatDateTime(tr.created_at, lang)}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-mono font-bold ${tr.quantity_change >= 0 ? "text-[var(--grade-a-text)]" : "text-[var(--grade-c-text)]"}`}>
                      {tr.quantity_change >= 0 ? `+${tr.quantity_change}` : tr.quantity_change}
                    </div>
                    <div className="text-[10px] font-mono text-[var(--text-muted)]">Bal: {tr.balance_after}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="loop-glass rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-[var(--text)] text-sm flex items-center gap-2">
              <Barcode className="w-4 h-4 text-[var(--grade-a-text)]" />
              {t("ทะเบียน Serial Numbers", "Registered Serial Numbers")}
            </h2>
            <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
              {serials.map((sn) => (
                <div key={sn.id} className="flex justify-between items-center gap-2 bg-[var(--bg)] px-3 py-2 rounded-lg">
                  <div className="min-w-0">
                    <div className="font-mono text-[var(--text)] truncate">{sn.serial_number}</div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">{sn.sku}</div>
                  </div>
                  <select
                    value={sn.status}
                    onChange={(e) => handleSerialStatus(sn.id, e.target.value)}
                    className="px-2 py-1 rounded bg-[var(--surface-elevated)] border border-[var(--border-strong)] focus:border-[var(--ring)] focus:outline-none text-[10px] font-mono text-[var(--text)]"
                  >
                    <option value="in_stock">in_stock</option>
                    <option value="reserved">reserved</option>
                    <option value="sold">sold</option>
                    <option value="rma">rma</option>
                    <option value="retired">retired</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          {claimIntakeQueue.length > 0 && (
            <div className="loop-glass rounded-2xl p-5 space-y-3">
              <h2 className="font-bold text-[var(--text)] text-sm">
                {t("คิวรับ-ส่งคืนของเคลม (Warehouse RMA)", "Warehouse RMA Intake & Return Queue")}
              </h2>
              <div className="space-y-2 text-xs max-h-48 overflow-y-auto">
                {claimIntakeQueue.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[var(--bg)] border border-[var(--border)] p-2.5 space-y-1.5">
                    <div className="flex justify-between font-mono">
                      <span className="text-[var(--grade-b-text)] font-bold">{c.claim_code}</span>
                      <span className="text-[10px] text-[var(--grade-a-text)]">{c.work_status}</span>
                    </div>
                    <div className="text-[var(--text)] truncate">{c.product_name} • {c.customer_name}</div>
                    <div className="flex gap-2">
                      {c.work_status === "received_request" && (
                        <button
                          type="button"
                          onClick={() => handleClaimWarehouseAction(c.id, "receive_claim_item", c.serial_number)}
                          className="px-2.5 py-1 rounded bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border border-[var(--grade-b)]/40 hover:bg-[var(--grade-b)]/25 text-[10px] font-bold cursor-pointer"
                        >
                          รับของเคลมเข้าคลัง
                        </button>
                      )}
                      {c.work_status === "repaired_or_replaced" && (
                        <button
                          type="button"
                          onClick={() => handleClaimWarehouseAction(c.id, "ship_claim_return")}
                          className="px-2.5 py-1 rounded bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border border-[var(--grade-a)]/40 hover:bg-[var(--grade-a)]/25 text-[10px] font-bold cursor-pointer"
                        >
                          จัดส่งของเคลมคืน
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

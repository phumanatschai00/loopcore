"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingBag,
  Users,
  Wrench,
  RefreshCw,
  AlertTriangle,
  DollarSign,
  Award,
  Bell,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useApp } from "@/components/providers/AppProvider";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { formatDateTime, formatTHB, ORDER_STATUS_LABELS } from "@/lib/format";

interface DashboardPayload {
  kpis: {
    salesToday: number;
    salesMonth: number;
    totalRevenue: number;
    grossProfit: number;
    totalOrders: number;
    totalCustomers: number;
    activeRepairs: number;
    pendingTradeIns: number;
  };
  salesSeries: Array<{ label: string; revenue: number; profit: number; orders: number }>;
  bestSellers: Array<{
    id: string;
    sku: string;
    name_th: string;
    condition_type: string;
    sale_price: number;
    units_sold: number;
    revenue: number;
    stock_qty: number;
  }>;
  lowStock: Array<{
    id: string;
    sku: string;
    name_th: string;
    quantity_on_hand: number;
    low_stock_threshold: number;
    warehouse_location: string;
  }>;
  channelStats: Array<{ channel: string; count: number; amount: number }>;
  recentOrders: Array<{
    id: string;
    order_number: string;
    total_amount: number;
    order_status: string;
    customer_name: string;
    created_at: string;
  }>;
  notifications: Array<{ id: string; title: string; message: string; created_at: string }>;
}

const PIE_COLORS = ["var(--primary)", "var(--grade-b)", "var(--grade-a)", "var(--grade-b-text)", "var(--grade-c)"];

export default function AdminDashboardPage() {
  const { lang, t } = useApp();
  const [period, setPeriod] = useState<"daily" | "monthly" | "yearly">("daily");
  const [data, setData] = useState<DashboardPayload | null>(null);

  useEffect(() => {
    fetch(`/api/admin/dashboard?period=${period}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [period]);

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="loop-glass rounded-2xl h-28 motion-safe:animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const k = data.kpis;

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        title={t("ภาพรวมระบบธุรกิจ LOOPCORE", "Executive Business Overview")}
        description={t(
          "ข้อมูลเรียลไทม์จาก PostgreSQL ครบทั้งยอดขาย สต็อก งานซ่อม และ Trade-in",
          "Live PostgreSQL metrics across E-Commerce, Inventory, Repairs & Trade-in"
        )}
        action={
          <div className="flex gap-1.5 bg-[var(--surface-elevated)] p-1 rounded-xl border border-[var(--border-strong)]">
            {[
              { id: "daily", label: t("รายวัน", "Daily") },
              { id: "monthly", label: t("รายเดือน", "Monthly") },
              { id: "yearly", label: t("รายปี", "Yearly") },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id as typeof period)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                  period === p.id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: t("ยอดขายวันนี้", "Sales Today"), value: formatTHB(k.salesToday), icon: DollarSign, color: "text-[var(--text)]" },
          { label: t("ยอดขายเดือนนี้", "Sales This Month"), value: formatTHB(k.salesMonth), icon: TrendingUp, color: "text-[var(--grade-b-text)]" },
          { label: t("รายได้รวมทั้งหมด", "Total Revenue"), value: formatTHB(k.totalRevenue), sub: `${t("กำไรขั้นต้น", "Gross Profit")}: ${formatTHB(k.grossProfit)}`, icon: Award, color: "text-[var(--grade-a-text)]" },
          { label: t("จำนวนคำสั่งซื้อ / ลูกค้า", "Orders / Customers"), value: `${k.totalOrders} / ${k.totalCustomers}`, icon: ShoppingBag, color: "text-[var(--grade-b-text)]" },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div key={i} className="loop-glass rounded-2xl p-5 flex items-start justify-between">
              <div className="space-y-1">
                <div className="text-xs text-[var(--text-muted)]">{card.label}</div>
                <div className="text-2xl font-bold text-[var(--text)] font-[family-name:var(--font-heading)] tabular-nums">
                  {card.value}
                </div>
                {card.sub && <div className="text-xs text-[var(--grade-a-text)] font-mono tabular-nums">{card.sub}</div>}
              </div>
              <div className={`h-10 w-10 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Operational Quick Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/admin/repairs" className="loop-glass rounded-2xl p-4 flex items-center justify-between hover:border-[var(--grade-b)]/45 transition">
          <div className="flex items-center gap-3">
            <Wrench className="w-5 h-5 text-[var(--grade-b-text)]" />
            <div>
              <div className="text-xs text-[var(--text-muted)]">{t("งานซ่อมที่กำลังดำเนินการ", "Active Repair Jobs")}</div>
              <div className="text-xl font-bold text-[var(--text)] font-mono tabular-nums">{k.activeRepairs}</div>
            </div>
          </div>
          <span className="text-xs text-[var(--grade-b-text)] font-bold">{t("จัดการ →", "Manage →")}</span>
        </Link>

        <Link href="/admin/trade-in" className="loop-glass rounded-2xl p-4 flex items-center justify-between hover:border-[var(--primary)]/45 transition">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-5 h-5 text-[var(--text)]" />
            <div>
              <div className="text-xs text-[var(--text-muted)]">{t("รายการ Trade-in รอตรวจสอบ", "Pending Trade-ins")}</div>
              <div className="text-xl font-bold text-[var(--text)] font-mono tabular-nums">{k.pendingTradeIns}</div>
            </div>
          </div>
          <span className="text-xs text-[var(--primary)] font-bold">{t("ประเมินราคา →", "Appraise →")}</span>
        </Link>

        <Link href="/admin/inventory" className="loop-glass rounded-2xl p-4 flex items-center justify-between hover:border-[var(--grade-c)]/45 transition">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--grade-c-text)]" />
            <div>
              <div className="text-xs text-[var(--text-muted)]">{t("สินค้าใกล้หมดสต็อก", "Low Stock Alerts")}</div>
              <div className="text-xl font-bold text-[var(--grade-c-text)] font-mono tabular-nums">{data.lowStock.length}</div>
            </div>
          </div>
          <span className="text-xs text-[var(--grade-c-text)] font-bold">{t("เติมสต็อก →", "Restock →")}</span>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="type-h2 text-[var(--text)]">
            {t("กราฟยอดขายและกำไรขั้นต้น", "Revenue & Gross Profit Over Time")}
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesSeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--grade-b)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--grade-b)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border-strong)",
                    borderRadius: 12,
                    color: "var(--text)",
                  }}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue (฿)" stroke="var(--primary)" fill="url(#revGrad)" strokeWidth={2.5} />
                <Area type="monotone" dataKey="profit" name="Gross Profit (฿)" stroke="var(--grade-b)" fill="url(#profGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="type-h2 text-[var(--text)]">
            {t("ยอดขายแยกตามช่องทางชำระเงิน", "Sales by Payment Channel")}
          </h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.channelStats}
                  dataKey="amount"
                  nameKey="channel"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                >
                  {data.channelStats.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--surface-elevated)",
                    borderColor: "var(--border-strong)",
                    borderRadius: 12,
                    color: "var(--text)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.channelStats.map((ch, idx) => (
              <div key={ch.channel} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                  {ch.channel}
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--text)]">{formatTHB(ch.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Best Sellers */}
        <div className="lg:col-span-7 loop-glass rounded-2xl p-5 space-y-4">
          <h2 className="type-h2 text-[var(--text)]">{t("สินค้าขายดี Top Products", "Top Selling Hardware")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="border-b border-[var(--border)] text-[var(--text-muted)] text-left">
                <tr>
                  <th className="py-2">{t("สินค้า", "Product")}</th>
                  <th className="py-2 text-center">{t("ขายแล้ว", "Sold")}</th>
                  <th className="py-2 text-center">{t("คงเหลือ", "Stock")}</th>
                  <th className="py-2 text-right">{t("รายได้", "Revenue")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.bestSellers.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[var(--text)] line-clamp-1">{b.name_th}</div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">{b.sku}</div>
                    </td>
                    <td className="py-2.5 text-center font-mono tabular-nums">{b.units_sold}</td>
                    <td className="py-2.5 text-center font-mono tabular-nums text-[var(--grade-a-text)]">{b.stock_qty}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-bold text-[var(--price)]">{formatTHB(b.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Low Stock & Recent Orders */}
        <div className="lg:col-span-5 space-y-5">
          <div className="loop-glass rounded-2xl p-5 space-y-3">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--grade-b-text)]" />
              {t("คำสั่งซื้อล่าสุด & การแจ้งเตือน", "Recent Orders & Alerts")}
            </h2>
            <div className="space-y-2.5">
              {data.recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href="/admin/orders"
                  className="block rounded-xl bg-[var(--bg)] border border-[var(--border)] p-3 hover:border-[var(--primary)]/40 transition"
                >
                  <div className="flex justify-between text-xs">
                    <span className="font-mono tabular-nums font-bold text-[var(--primary)]">{o.order_number}</span>
                    <span className="font-mono tabular-nums font-bold text-[var(--text)]">{formatTHB(o.total_amount)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-[var(--text-muted)] mt-1">
                    <span>{o.customer_name}</span>
                    <span>{ORDER_STATUS_LABELS[o.order_status]?.[lang] || o.order_status}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="loop-glass rounded-2xl p-5 space-y-3 border border-[var(--grade-c)]/25">
            <h2 className="type-h2 text-[var(--grade-c-text)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {t("แจ้งเตือนสินค้าใกล้หมดสต็อก", "Low Stock Threshold Alerts")}
            </h2>
            <div className="space-y-2 text-xs">
              {data.lowStock.map((l) => (
                <div key={l.id} className="flex justify-between items-center bg-[var(--bg)] px-3 py-2 rounded-lg">
                  <span className="truncate pr-2 text-[var(--text)]">{l.name_th}</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--grade-c-text)] shrink-0">
                    {l.quantity_on_hand} left
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

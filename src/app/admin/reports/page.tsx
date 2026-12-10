"use client";

import React, { useEffect, useState } from "react";
import { BarChart3, Download, FileSpreadsheet } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";

interface ReportsData {
  salesSummary: {
    totalOrders: number;
    grossSales: number;
    totalCost: number;
    grossProfit: number;
    totalDiscounts: number;
  };
  bestSellers: Array<{ sku: string; name_th: string; qty_sold: number; revenue: number; profit: number }>;
  slowMovingStock: Array<{ sku: string; name_th: string; quantity_on_hand: number; tied_up_cost: number }>;
  usedCertifiedStats: Array<{ condition_grade: string; product_count: number; stock_units: number; revenue: number }>;
  tradeInSummary: Array<{ status: string; count: number; total_value: number }>;
  repairSummary: Array<{ status: string; count: number; labor_revenue: number; total_quoted: number }>;
  topCustomers: Array<{ member_code: string; full_name: string; tier: string; total_spent: number; orders_count: number }>;
  categoryRevenue: Array<{ category: string; revenue: number; profit: number }>;
}

export default function AdminReportsPage() {
  const { t } = useApp();
  const [data, setData] = useState<ReportsData | null>(null);

  useEffect(() => {
    fetch("/api/admin/reports")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, []);

  if (!data) {
    return <div className="loop-glass rounded-2xl h-64 animate-pulse" />;
  }

  const s = data.salesSummary;
  const marginPct = s.grossSales > 0 ? Math.round((s.grossProfit / s.grossSales) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#FF842F]" />
            {t("รายงานและวิเคราะห์ธุรกิจ (Reports & Analytics)", "Reports & Business Intelligence")}
          </h1>
          <p className="text-xs text-[#8FA8C8]">
            {t("รายงานยอดขาย กำไรขั้นต้น ต้นทุน สินค้าค้างสต็อก มือสอง Trade-in งานซ่อม พร้อมส่งออก CSV/Excel", "Sales, Gross Profit, Cost, Stagnant Stock, Certified, Trade-in, Repairs & CSV/Excel Export")}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/reports/export?type=sales&format=csv"
            className="px-3.5 py-2 rounded-xl bg-[#071D38] border border-white/15 hover:border-[#168BFF] text-xs font-bold text-white inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4 text-[#168BFF]" />
            Sales CSV
          </a>
          <a
            href="/api/admin/reports/export?type=sales&format=xls"
            className="px-3.5 py-2 rounded-xl bg-[#13C879]/20 border border-[#13C879]/40 text-xs font-bold text-[#13C879] inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Sales Excel (.xls)
          </a>
          <a
            href="/api/admin/reports/export?type=inventory&format=xls"
            className="px-3.5 py-2 rounded-xl bg-[#FF842F] text-[#07172D] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Inventory Excel
          </a>
        </div>
      </div>

      {/* Profit & Cost KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="loop-glass rounded-2xl p-5">
          <div className="text-xs text-[#8FA8C8]">{t("ยอดขายรวม", "Gross Sales")}</div>
          <div className="text-2xl font-bold text-white font-mono mt-1">{formatTHB(s.grossSales)}</div>
        </div>
        <div className="loop-glass rounded-2xl p-5">
          <div className="text-xs text-[#8FA8C8]">{t("ต้นทุนสินค้ารวม", "Total COGS")}</div>
          <div className="text-2xl font-bold text-[#FF842F] font-mono mt-1">{formatTHB(s.totalCost)}</div>
        </div>
        <div className="loop-glass rounded-2xl p-5">
          <div className="text-xs text-[#8FA8C8]">{t("กำไรขั้นต้น", "Gross Profit")}</div>
          <div className="text-2xl font-bold text-[#13C879] font-mono mt-1">{formatTHB(s.grossProfit)}</div>
        </div>
        <div className="loop-glass rounded-2xl p-5">
          <div className="text-xs text-[#8FA8C8]">{t("อัตรากำไรขั้นต้น", "Gross Margin")}</div>
          <div className="text-2xl font-bold text-[#168BFF] font-mono mt-1">{marginPct}%</div>
        </div>
      </div>

      {/* Category Revenue Chart */}
      <div className="loop-glass rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-white text-base">{t("รายได้และกำไรแยกตามหมวดหมู่", "Revenue & Profit by Category")}</h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.categoryRevenue.filter((c) => c.revenue > 0)}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
              <XAxis dataKey="category" stroke="#8FA8C8" fontSize={11} />
              <YAxis stroke="#8FA8C8" fontSize={11} />
              <Tooltip contentStyle={{ backgroundColor: "#071D38", borderColor: "rgba(255,255,255,0.15)", borderRadius: 12, color: "#fff" }} />
              <Bar dataKey="revenue" name="Revenue (฿)" fill="#FF842F" radius={[6, 6, 0, 0]} />
              <Bar dataKey="profit" name="Profit (฿)" fill="#13C879" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Slow-moving stock */}
        <div className="loop-glass rounded-2xl p-5 space-y-3">
          <h2 className="font-bold text-white text-sm">{t("รายงานสินค้าค้างสต็อก (ยังไม่มียอดขาย)", "Slow-Moving / Stagnant Stock")}</h2>
          <div className="space-y-2 text-xs max-h-60 overflow-y-auto">
            {data.slowMovingStock.map((item) => (
              <div key={item.sku} className="flex justify-between items-center bg-[#07172D] p-3 rounded-xl">
                <div className="min-w-0 pr-2">
                  <div className="font-semibold text-white truncate">{item.name_th}</div>
                  <div className="text-[10px] font-mono text-[#7E98BB]">{item.sku} • {item.quantity_on_hand} units</div>
                </div>
                <div className="font-mono text-amber-300 shrink-0">{formatTHB(item.tied_up_cost)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Certified Used + Trade-in + Repairs breakdown */}
        <div className="space-y-5">
          <div className="loop-glass rounded-2xl p-5 space-y-2.5 text-xs">
            <h2 className="font-bold text-white text-sm">{t("สรุปสินค้ามือสอง LOOP Certified", "LOOP Certified Inventory by Grade")}</h2>
            {data.usedCertifiedStats.map((g) => (
              <div key={g.condition_grade} className="flex justify-between bg-[#07172D] p-2.5 rounded-lg">
                <span>Grade {g.condition_grade || "-"} ({g.product_count} SKUs / {g.stock_units} stock)</span>
                <span className="font-mono text-[#13C879] font-bold">{formatTHB(g.revenue)}</span>
              </div>
            ))}
          </div>

          <div className="loop-glass rounded-2xl p-5 space-y-2.5 text-xs">
            <h2 className="font-bold text-white text-sm">{t("สรุป Trade-in & งานซ่อม", "Trade-in & Repair Summary")}</h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#07172D] p-3 rounded-lg space-y-1">
                <div className="text-[#FF842F] font-bold">Trade-ins</div>
                {data.tradeInSummary.map((ti) => (
                  <div key={ti.status} className="flex justify-between">
                    <span>{ti.status} ({ti.count})</span>
                    <span className="font-mono">{formatTHB(ti.total_value)}</span>
                  </div>
                ))}
              </div>
              <div className="bg-[#07172D] p-3 rounded-lg space-y-1">
                <div className="text-[#168BFF] font-bold">Repairs</div>
                {data.repairSummary.map((rep) => (
                  <div key={rep.status} className="flex justify-between">
                    <span>{rep.status} ({rep.count})</span>
                    <span className="font-mono">{formatTHB(rep.total_quoted)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

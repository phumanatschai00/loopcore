import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";

export async function GET() {
  const auth = await requireStaffPermission("reports.view");
  if (auth.error) return auth.error;

  const [
    salesSummary,
    bestSellers,
    slowMovingStock,
    usedCertifiedStats,
    tradeInSummary,
    repairSummary,
    topCustomers,
    categoryRevenue,
  ] = await Promise.all([
    queryOne<{
      total_orders: number;
      gross_sales: string;
      total_cost: string;
      gross_profit: string;
      total_discounts: string;
    }>(`
      SELECT
        COUNT(*) FILTER (WHERE order_status NOT IN ('cancelled','refunded'))::int AS total_orders,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS gross_sales,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_cost ELSE 0 END), 0) AS total_cost,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN (total_amount - total_cost) ELSE 0 END), 0) AS gross_profit,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN discount_amount ELSE 0 END), 0) AS total_discounts
      FROM orders
    `),
    query(`
      SELECT p.sku, p.name_th, p.condition_type, p.cost_price::float8, p.sale_price::float8,
             COALESCE(SUM(oi.quantity), 0)::int AS qty_sold,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue,
             COALESCE(SUM(oi.line_total - (oi.unit_cost * oi.quantity)), 0)::float8 AS profit
      FROM products p
      LEFT JOIN order_items oi ON oi.product_id = p.id
      GROUP BY p.id
      ORDER BY qty_sold DESC, revenue DESC
      LIMIT 12
    `),
    query(`
      SELECT p.sku, p.name_th, p.condition_type, inv.quantity_on_hand,
             (inv.quantity_on_hand * p.cost_price)::float8 AS tied_up_cost,
             COALESCE(SUM(oi.quantity), 0)::int AS qty_sold
      FROM products p
      JOIN inventory inv ON inv.product_id = p.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      WHERE inv.quantity_on_hand > 0
      GROUP BY p.id, inv.quantity_on_hand
      HAVING COALESCE(SUM(oi.quantity), 0) = 0
      ORDER BY tied_up_cost DESC
      LIMIT 12
    `),
    query(`
      SELECT p.condition_grade, COUNT(*)::int AS product_count,
             COALESCE(SUM(inv.quantity_on_hand), 0)::int AS stock_units,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue
      FROM products p
      LEFT JOIN inventory inv ON inv.product_id = p.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      WHERE p.condition_type = 'used_certified'
      GROUP BY p.condition_grade
      ORDER BY p.condition_grade ASC
    `),
    query(`
      SELECT status, COUNT(*)::int AS count,
             COALESCE(SUM(COALESCE(offered_credit_price, offered_cash_price, estimated_min_value)), 0)::float8 AS total_value
      FROM trade_ins
      GROUP BY status
    `),
    query(`
      SELECT status, COUNT(*)::int AS count,
             COALESCE(SUM(parts_cost), 0)::float8 AS parts_cost,
             COALESCE(SUM(labor_cost), 0)::float8 AS labor_revenue,
             COALESCE(SUM(quoted_total), 0)::float8 AS total_quoted
      FROM repairs
      GROUP BY status
    `),
    query(`
      SELECT c.member_code, u.full_name, c.tier, c.points, c.trade_in_credit::float8,
             c.total_spent::float8,
             (SELECT COUNT(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders_count
      FROM customers c
      JOIN users u ON u.id = c.user_id
      ORDER BY c.total_spent DESC
      LIMIT 10
    `),
    query(`
      SELECT c.name_th AS category,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue,
             COALESCE(SUM(oi.line_total - (oi.unit_cost * oi.quantity)), 0)::float8 AS profit
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      GROUP BY c.id
      ORDER BY revenue DESC
    `),
  ]);

  return NextResponse.json({
    salesSummary: {
      totalOrders: salesSummary?.total_orders ?? 0,
      grossSales: Number(salesSummary?.gross_sales ?? 0),
      totalCost: Number(salesSummary?.total_cost ?? 0),
      grossProfit: Number(salesSummary?.gross_profit ?? 0),
      totalDiscounts: Number(salesSummary?.total_discounts ?? 0),
    },
    bestSellers,
    slowMovingStock,
    usedCertifiedStats,
    tradeInSummary,
    repairSummary,
    topCustomers,
    categoryRevenue,
  });
}

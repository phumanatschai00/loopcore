import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const auth = await requireStaffPermission("dashboard.view");
  if (auth.error) return auth.error;

  const period = req.nextUrl.searchParams.get("period") || "daily";

  const [
    kpis,
    activeRepairsRow,
    pendingTradeInsRow,
    bestSellers,
    lowStock,
    channelStats,
    recentOrders,
    staffNotifs,
  ] = await Promise.all([
    queryOne<{
      sales_today: string;
      sales_month: string;
      total_revenue: string;
      gross_profit: string;
      total_orders: number;
      total_customers: number;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN created_at::date = CURRENT_DATE AND order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS sales_today,
        COALESCE(SUM(CASE WHEN date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE) AND order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS sales_month,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN total_amount ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN order_status NOT IN ('cancelled','refunded') THEN (total_amount - total_cost) ELSE 0 END), 0) AS gross_profit,
        COUNT(*) FILTER (WHERE order_status NOT IN ('cancelled','refunded'))::int AS total_orders,
        (SELECT COUNT(*)::int FROM customers) AS total_customers
      FROM orders
    `),
    queryOne<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM repairs WHERE status NOT IN ('delivered', 'completed')"
    ),
    queryOne<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM trade_ins WHERE status IN ('submitted', 'inspecting', 'customer_accepted')"
    ),
    query(`
      SELECT p.id, p.sku, p.name_th, p.condition_type, p.sale_price::float8,
             COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
             COALESCE(SUM(oi.line_total), 0)::float8 AS revenue,
             COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
             COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.svg') AS image_url
      FROM products p
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN inventory inv ON inv.product_id = p.id
      GROUP BY p.id, inv.quantity_on_hand
      ORDER BY units_sold DESC, p.popularity_score DESC
      LIMIT 6
    `),
    query(`
      SELECT p.id, p.sku, p.name_th, p.condition_type, p.sale_price::float8,
             inv.quantity_on_hand, inv.low_stock_threshold, inv.warehouse_location
      FROM inventory inv
      JOIN products p ON p.id = inv.product_id
      WHERE inv.quantity_on_hand <= inv.low_stock_threshold
      ORDER BY inv.quantity_on_hand ASC
      LIMIT 8
    `),
    query(`
      SELECT COALESCE(p.payment_method, 'bank_transfer') AS channel,
             COUNT(*)::int AS count,
             COALESCE(SUM(o.total_amount), 0)::float8 AS amount
      FROM orders o
      LEFT JOIN payments p ON p.order_id = o.id
      WHERE o.order_status NOT IN ('cancelled', 'refunded')
      GROUP BY channel
      ORDER BY amount DESC
    `),
    query(`
      SELECT o.id, o.order_number, o.total_amount::float8, o.order_status, o.payment_status, o.created_at,
             u.full_name AS customer_name
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      JOIN users u ON u.id = c.user_id
      ORDER BY o.created_at DESC
      LIMIT 6
    `),
    query(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8",
      [auth.user.id]
    ),
  ]);

  let chartQuery = `
    SELECT to_char(d::date, 'DD Mon') AS label,
           COALESCE(SUM(o.total_amount), 0)::float8 AS revenue,
           COALESCE(SUM(o.total_amount - o.total_cost), 0)::float8 AS profit,
           COUNT(o.id)::int AS orders
    FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d
    LEFT JOIN orders o ON o.created_at::date = d::date AND o.order_status NOT IN ('cancelled','refunded')
    GROUP BY d::date
    ORDER BY d::date ASC
  `;
  if (period === "monthly") {
    chartQuery = `
      SELECT to_char(m, 'Mon YYYY') AS label,
             COALESCE(SUM(o.total_amount), 0)::float8 AS revenue,
             COALESCE(SUM(o.total_amount - o.total_cost), 0)::float8 AS profit,
             COUNT(o.id)::int AS orders
      FROM generate_series(date_trunc('month', CURRENT_DATE) - INTERVAL '5 months', date_trunc('month', CURRENT_DATE), INTERVAL '1 month') AS m
      LEFT JOIN orders o ON date_trunc('month', o.created_at) = m AND o.order_status NOT IN ('cancelled','refunded')
      GROUP BY m
      ORDER BY m ASC
    `;
  } else if (period === "yearly") {
    chartQuery = `
      SELECT to_char(y, 'YYYY') AS label,
             COALESCE(SUM(o.total_amount), 0)::float8 AS revenue,
             COALESCE(SUM(o.total_amount - o.total_cost), 0)::float8 AS profit,
             COUNT(o.id)::int AS orders
      FROM generate_series(date_trunc('year', CURRENT_DATE) - INTERVAL '2 years', date_trunc('year', CURRENT_DATE), INTERVAL '1 year') AS y
      LEFT JOIN orders o ON date_trunc('year', o.created_at) = y AND o.order_status NOT IN ('cancelled','refunded')
      GROUP BY y
      ORDER BY y ASC
    `;
  }

  const salesSeries = await query(chartQuery);

  return NextResponse.json({
    kpis: {
      salesToday: Number(kpis?.sales_today ?? 0),
      salesMonth: Number(kpis?.sales_month ?? 0),
      totalRevenue: Number(kpis?.total_revenue ?? 0),
      grossProfit: Number(kpis?.gross_profit ?? 0),
      totalOrders: kpis?.total_orders ?? 0,
      totalCustomers: kpis?.total_customers ?? 0,
      activeRepairs: activeRepairsRow?.cnt ?? 0,
      pendingTradeIns: pendingTradeInsRow?.cnt ?? 0,
    },
    salesSeries,
    bestSellers,
    lowStock,
    channelStats,
    recentOrders,
    notifications: staffNotifs,
  });
}

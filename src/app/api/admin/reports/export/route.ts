import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";

function toCsvCell(val: unknown): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(req: NextRequest) {
  const auth = await requireStaffPermission("reports.view");
  if (auth.error) return auth.error;

  const type = req.nextUrl.searchParams.get("type") || "sales";
  const format = req.nextUrl.searchParams.get("format") || "csv";

  let headers: string[] = [];
  let rows: unknown[][] = [];

  if (type === "inventory") {
    const data = await query(`
      SELECT p.sku, p.name_th, c.name_th AS category, p.condition_type, p.condition_grade,
             p.cost_price::float8, p.sale_price::float8, inv.quantity_on_hand, inv.warehouse_location
      FROM products p
      JOIN categories c ON c.id = p.category_id
      JOIN inventory inv ON inv.product_id = p.id
      ORDER BY p.sku ASC
    `);
    headers = ["SKU", "Product", "Category", "Condition", "Grade", "Cost", "Sale Price", "Stock", "Location"];
    rows = data.map((r) => [
      r.sku,
      r.name_th,
      r.category,
      r.condition_type,
      r.condition_grade || "-",
      r.cost_price,
      r.sale_price,
      r.quantity_on_hand,
      r.warehouse_location,
    ]);
  } else if (type === "repairs") {
    const data = await query(`
      SELECT r.repair_code, u.full_name, r.service_type, r.device_description, r.status,
             r.parts_cost::float8, r.labor_cost::float8, r.quoted_total::float8, r.appointment_date
      FROM repairs r
      JOIN customers c ON c.id = r.customer_id
      JOIN users u ON u.id = c.user_id
      ORDER BY r.created_at DESC
    `);
    headers = ["Repair Code", "Customer", "Service", "Device", "Status", "Parts Cost", "Labor Cost", "Total", "Date"];
    rows = data.map((r) => [
      r.repair_code,
      r.full_name,
      r.service_type,
      r.device_description,
      r.status,
      r.parts_cost,
      r.labor_cost,
      r.quoted_total,
      String(r.appointment_date).slice(0, 10),
    ]);
  } else {
    const data = await query(`
      SELECT o.order_number, COALESCE(u.full_name, o.guest_email, 'Guest') AS full_name, o.order_status, o.payment_status,
             o.subtotal::float8, o.discount_amount::float8, o.total_amount::float8, o.total_cost::float8,
             (o.total_amount - o.total_cost)::float8 AS gross_profit, o.created_at
      FROM orders o
      LEFT JOIN customers c ON c.id = o.customer_id
      LEFT JOIN users u ON u.id = c.user_id
      ORDER BY o.created_at DESC
    `);
    headers = ["Order Number", "Customer", "Order Status", "Payment Status", "Subtotal", "Discount", "Total", "Cost", "Gross Profit", "Created At"];
    rows = data.map((r) => [
      r.order_number,
      r.full_name,
      r.order_status,
      r.payment_status,
      r.subtotal,
      r.discount_amount,
      r.total_amount,
      r.total_cost,
      r.gross_profit,
      new Date(r.created_at).toISOString(),
    ]);
  }

  if (format === "xls") {
    const xmlRows = [headers, ...rows]
      .map(
        (row) =>
          `<Row>${row
            .map(
              (cell) =>
                `<Cell><Data ss:Type="${typeof cell === "number" ? "Number" : "String"}">${String(cell ?? "")
                  .replace(/&/g, "&amp;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;")}</Data></Cell>`
            )
            .join("")}</Row>`
      )
      .join("");

    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="LOOPCORE_Report">
  <Table>${xmlRows}</Table>
 </Worksheet>
</Workbook>`;

    return new NextResponse(xml, {
      headers: {
        "Content-Type": "application/vnd.ms-excel; charset=utf-8",
        "Content-Disposition": `attachment; filename="loopcore-${type}-report.xls"`,
      },
    });
  }

  const csvContent =
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\n");

  return new NextResponse(csvContent, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="loopcore-${type}-report.csv"`,
    },
  });
}

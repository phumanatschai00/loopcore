import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("products.manage");
  if (auth.error) return auth.error;

  const [products, categories] = await Promise.all([
    query(`
      SELECT p.*, p.cost_price::float8, p.sale_price::float8, p.compare_at_price::float8,
             c.slug AS category_slug, c.name_th AS category_name_th,
             COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
             inv.low_stock_threshold,
             COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.jpg') AS image_url,
             COALESCE((SELECT json_agg(ins.serial_number) FROM inventory_serials ins WHERE ins.product_id = p.id AND ins.status = 'in_stock'), '[]'::json) AS serials
      FROM products p
      JOIN categories c ON c.id = p.category_id
      LEFT JOIN inventory inv ON inv.product_id = p.id
      ORDER BY p.created_at DESC
    `),
    query("SELECT * FROM categories ORDER BY sort_order ASC"),
  ]);

  return NextResponse.json({ products, categories });
}

const productSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.number().int().positive(),
  sku: z.string().min(2),
  name: z.string().min(2),
  nameTh: z.string().min(2),
  brand: z.string().min(1),
  model: z.string().min(1),
  shortDescription: z.string().optional().default(""),
  description: z.string().optional().default(""),
  conditionType: z.enum(["new", "used_certified", "clearance"]),
  conditionGrade: z.enum(["A", "B", "C", "Clearance"]).nullable().optional(),
  costPrice: z.number().nonnegative(),
  salePrice: z.number().positive(),
  compareAtPrice: z.number().nonnegative().nullable().optional(),
  warrantyType: z.enum(["official", "shop", "none"]).optional(),
  warrantyDays: z.number().int().min(0).max(1825),
  isLoopCertified: z.boolean().default(false),
  qcPassed: z.boolean().optional(),
  requiresConsent: z.boolean().optional(),
  inspectionScore: z.number().int().min(0).max(100).nullable().optional(),
  inspectionSummary: z.string().optional().default(""),
  pcBuilderRole: z.string().nullable().optional(),
  compatibilityMeta: z.record(z.string(), z.any()).optional().default({}),
  shippingMeta: z.record(z.string(), z.any()).optional().default({ weight_kg: 1.0, dimensions_cm: "25x20x10", fragile: false }),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  stockQty: z.number().int().min(0).default(1),
  imageUrl: z.string().optional().default("/images/hardware/cpu.jpg"),
  serialNumber: z.string().optional().default(""),
  specsText: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  const auth = await requireStaffPermission("products.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลสินค้าไม่ถูกต้อง" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const slug = `${d.sku.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;

    const created = await withTransaction(async (client) => {
      const resolvedGrade =
        d.conditionType === "clearance"
          ? "Clearance"
          : d.conditionType === "used_certified"
            ? (d.conditionGrade ?? "A")
            : null;
      const resolvedWarrantyType =
        d.warrantyType ??
        (d.conditionType === "new" ? "official" : d.conditionType === "clearance" ? "none" : "shop");
      const resolvedWarrantyDays = d.conditionType === "clearance" ? 0 : d.warrantyDays;
      const resolvedQcPassed = d.qcPassed ?? d.conditionType !== "new";
      const resolvedConsent = d.requiresConsent ?? d.conditionType === "clearance";

      const pRes = await client.query(
        `INSERT INTO products (
           category_id, sku, slug, name, name_th, brand, model,
           short_description, description, condition_type, condition_grade,
           cost_price, sale_price, compare_at_price, warranty_type, warranty_days,
           is_loop_certified, qc_passed, requires_consent, inspection_score, inspection_summary,
           pc_builder_role, compatibility_meta, shipping_meta, is_featured, is_new_arrival, is_best_seller
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
         ) RETURNING *`,
        [
          d.categoryId,
          d.sku.trim(),
          slug,
          d.name.trim(),
          d.nameTh.trim(),
          d.brand.trim(),
          d.model.trim(),
          d.shortDescription,
          d.description,
          d.conditionType,
          resolvedGrade,
          d.costPrice,
          d.salePrice,
          d.compareAtPrice ?? null,
          resolvedWarrantyType,
          resolvedWarrantyDays,
          d.conditionType === "used_certified" ? true : d.isLoopCertified,
          resolvedQcPassed,
          resolvedConsent,
          d.inspectionScore ?? (d.conditionType === "used_certified" ? 95 : null),
          d.inspectionSummary,
          d.pcBuilderRole || null,
          JSON.stringify(d.compatibilityMeta || {}),
          JSON.stringify(d.shippingMeta || { weight_kg: 1.0, dimensions_cm: "25x20x10", fragile: false }),
          d.isFeatured,
          d.isNewArrival,
          d.isBestSeller,
        ]
      );
      const prod = pRes.rows[0];

      const resolvedImageUrl = d.imageUrl || "/images/hardware/cpu.jpg";
      const isActualPhoto =
        d.conditionType === "used_certified" &&
        !resolvedImageUrl.startsWith("/images/hardware/");

      await client.query(
        `INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order)
         VALUES ($1, $2, $3, TRUE, $4, 1)`,
        [prod.id, resolvedImageUrl, d.nameTh, isActualPhoto]
      );

      if (d.specsText) {
        const lines = d.specsText.split("\n").map((l) => l.trim()).filter(Boolean);
        for (let i = 0; i < lines.length; i++) {
          const [k, ...rest] = lines[i].split(":");
          const val = rest.join(":").trim() || k;
          await client.query(
            `INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
             VALUES ($1, $2, $3, $4, $5)`,
            [prod.id, `spec_${i + 1}`, k.trim(), val, i + 1]
          );
        }
      }

      await client.query(
        `INSERT INTO inventory (product_id, quantity_on_hand, low_stock_threshold, warehouse_location)
         VALUES ($1, $2, 3, $3)`,
        [prod.id, d.stockQty, d.conditionType === "used_certified" ? "BKK-CERT-LAB" : "BKK-HUB-A1"]
      );

      if (d.serialNumber?.trim()) {
        await client.query(
          `INSERT INTO inventory_serials (product_id, serial_number, status) VALUES ($1, $2, 'in_stock') ON CONFLICT DO NOTHING`,
          [prod.id, d.serialNumber.trim()]
        );
      }

      await client.query(
        `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, balance_after, serial_number, reference_type, notes, created_by)
         VALUES ($1, 'stock_in', $2, $2, $3, 'admin_create', 'Initial product creation', $4)`,
        [prod.id, d.stockQty, d.serialNumber || null, auth.user.id]
      );

      return prod;
    });

    await recordAuditLog({
      actor: auth.user,
      action: "PRODUCT_CREATED",
      entityType: "product",
      entityId: created.id,
      afterData: { sku: d.sku, salePrice: d.salePrice },
    });

    return NextResponse.json({ product: created, message: "เพิ่มสินค้าใหม่เรียบร้อยแล้ว" });
  } catch (err) {
    console.error("Admin product create error:", err);
    return NextResponse.json(
      { error: "เพิ่มสินค้าไม่สำเร็จ (ตรวจสอบ SKU ซ้ำ)" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("products.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json({ error: "ข้อมูลแก้ไขไม่ถูกต้อง" }, { status: 400 });
    }
    const d = parsed.data;

    await withTransaction(async (client) => {
      const resolvedGrade =
        d.conditionType === "clearance"
          ? "Clearance"
          : d.conditionType === "used_certified"
            ? (d.conditionGrade ?? "A")
            : null;
      const resolvedWarrantyType =
        d.warrantyType ??
        (d.conditionType === "new" ? "official" : d.conditionType === "clearance" ? "none" : "shop");
      const resolvedWarrantyDays = d.conditionType === "clearance" ? 0 : d.warrantyDays;
      const resolvedQcPassed = d.qcPassed ?? d.conditionType !== "new";
      const resolvedConsent = d.requiresConsent ?? d.conditionType === "clearance";

      await client.query(
        `UPDATE products SET
           category_id = $1, sku = $2, name = $3, name_th = $4, brand = $5, model = $6,
           short_description = $7, description = $8, condition_type = $9, condition_grade = $10,
           cost_price = $11, sale_price = $12, compare_at_price = $13, warranty_type = $14, warranty_days = $15,
           is_loop_certified = $16, qc_passed = $17, requires_consent = $18,
           inspection_score = $19, inspection_summary = $20,
           is_featured = $21, is_new_arrival = $22, is_best_seller = $23, updated_at = NOW()
         WHERE id = $24`,
        [
          d.categoryId,
          d.sku,
          d.name,
          d.nameTh,
          d.brand,
          d.model,
          d.shortDescription,
          d.description,
          d.conditionType,
          resolvedGrade,
          d.costPrice,
          d.salePrice,
          d.compareAtPrice ?? null,
          resolvedWarrantyType,
          resolvedWarrantyDays,
          d.conditionType === "used_certified" ? true : d.isLoopCertified,
          resolvedQcPassed,
          resolvedConsent,
          d.inspectionScore ?? null,
          d.inspectionSummary,
          d.isFeatured,
          d.isNewArrival,
          d.isBestSeller,
          d.id,
        ]
      );

      if (d.imageUrl) {
        const isActualPhoto =
          d.conditionType === "used_certified" &&
          !d.imageUrl.startsWith("/images/hardware/");
        await client.query(
          "UPDATE product_images SET url = $1, is_actual_photo = $2 WHERE product_id = $3 AND is_primary = TRUE",
          [d.imageUrl, isActualPhoto, d.id]
        );
      }

      await client.query(
        "UPDATE inventory SET quantity_on_hand = $1, updated_at = NOW() WHERE product_id = $2",
        [d.stockQty, d.id]
      );
    });

    await recordAuditLog({
      actor: auth.user,
      action: "PRODUCT_UPDATED",
      entityType: "product",
      entityId: d.id,
      afterData: { sku: d.sku, salePrice: d.salePrice, stockQty: d.stockQty },
    });

    return NextResponse.json({ message: "อัปเดตข้อมูลสินค้าเรียบร้อยแล้ว" });
  } catch (err) {
    console.error("Admin product PATCH error:", err);
    return NextResponse.json({ error: "แก้ไขสินค้าไม่สำเร็จ" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireStaffPermission("products.manage");
  if (auth.error) return auth.error;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await query("UPDATE products SET is_active = FALSE, updated_at = NOW() WHERE id = $1", [id]);

  await recordAuditLog({
    actor: auth.user,
    action: "PRODUCT_ARCHIVED",
    entityType: "product",
    entityId: id,
  });

  return NextResponse.json({ message: "ปิดการขายสินค้าเรียบร้อยแล้ว" });
}

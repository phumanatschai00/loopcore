import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const auth = await requireStaffPermission("qc.manage");
  if (auth.error) return auth.error;

  const qcQueue = await query(
    `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
            p.condition_type, p.condition_grade, p.warranty_type, p.warranty_days,
            p.qc_passed, p.requires_consent, p.inspection_score, p.inspection_summary,
            p.test_results, p.sale_price::float8 AS sale_price,
            COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
            COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/gpu.svg') AS image_url
     FROM products p
     LEFT JOIN inventory inv ON inv.product_id = p.id
     WHERE p.is_active = TRUE
       AND p.condition_type IN ('used_certified', 'clearance')
     ORDER BY p.qc_passed ASC, p.updated_at DESC`
  );

  return NextResponse.json({ qcQueue });
}

const qcPatchSchema = z.object({
  productId: z.string().uuid(),
  conditionGrade: z.enum(["A", "B", "C", "Clearance"]),
  burnInHours: z.number().min(0).max(168),
  maxTempC: z.number().min(20).max(110),
  timeSpyScore: z.number().min(0).max(100000).optional().default(0),
  pointsPassed: z.number().int().min(0).max(32),
  inspectionScore: z.number().int().min(0).max(100),
  qcPassed: z.boolean(),
  inspectionSummary: z.string().optional().default(""),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("qc.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = qcPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลผลเทสต์ QC ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await queryOne<{ id: string; sku: string; test_results: Record<string, unknown> }>(
      "SELECT id, sku, test_results FROM products WHERE id = $1",
      [d.productId]
    );
    if (!existing) {
      return NextResponse.json({ error: "ไม่พบสินค้าในระบบ" }, { status: 404 });
    }

    const isClearance = d.conditionGrade === "Clearance";
    const conditionType = isClearance ? "clearance" : "used_certified";
    const warrantyType = isClearance ? "none" : "shop";
    const warrantyDays =
      d.conditionGrade === "A"
        ? 90
        : d.conditionGrade === "B"
          ? 60
          : d.conditionGrade === "C"
            ? 30
            : 0;
    const requiresConsent = isClearance;

    const mergedTestResults = {
      ...(existing.test_results || {}),
      burn_in_hours: d.burnInHours,
      max_temp_c: d.maxTempC,
      time_spy: d.timeSpyScore,
      lab_points_passed: d.pointsPassed,
      passed: d.qcPassed,
      qc_inspector: auth.user.fullName,
      qc_updated_at: new Date().toISOString(),
    };

    const updated = await queryOne(
      `UPDATE products
       SET condition_type = $1,
           condition_grade = $2,
           warranty_type = $3,
           warranty_days = $4,
           requires_consent = $5,
           qc_passed = $6,
           inspection_score = $7,
           inspection_summary = $8,
           test_results = $9,
           updated_at = NOW()
       WHERE id = $10
       RETURNING id, sku, condition_type, condition_grade, warranty_type, warranty_days, qc_passed, inspection_score, test_results`,
      [
        conditionType,
        d.conditionGrade,
        warrantyType,
        warrantyDays,
        requiresConsent,
        d.qcPassed,
        d.inspectionScore,
        d.inspectionSummary,
        JSON.stringify(mergedTestResults),
        d.productId,
      ]
    );

    await recordAuditLog({
      actor: auth.user,
      action: "QC_LAB32_RECORDED",
      entityType: "product",
      entityId: d.productId,
      afterData: {
        sku: existing.sku,
        grade: d.conditionGrade,
        pointsPassed: d.pointsPassed,
        burnInHours: d.burnInHours,
        maxTempC: d.maxTempC,
        qcPassed: d.qcPassed,
      },
    });

    return NextResponse.json({
      product: updated,
      message: `บันทึกผลเทสต์ Lab 32 จุด (${existing.sku}) เรียบร้อยแล้ว`,
    });
  } catch (err) {
    console.error("Admin QC PATCH error:", err);
    return NextResponse.json({ error: "บันทึกผล QC ไม่สำเร็จ" }, { status: 500 });
  }
}

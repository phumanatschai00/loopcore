import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { getSessionUser, requireUser } from "@/lib/auth";
import { notifyStaffRoles } from "@/lib/audit";

function generateShareCode(): string {
  return `LCB-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function GET(req: NextRequest) {
  try {
    const shareCode = req.nextUrl.searchParams.get("shareCode")?.trim() || "";
    const buildId = req.nextUrl.searchParams.get("buildId")?.trim() || "";

    const parts = await query(
      `SELECT p.id, p.sku, p.slug, p.name, p.name_th, p.brand,
              p.sale_price::float8 AS sale_price,
              p.condition_type, p.condition_grade, p.is_loop_certified,
              p.warranty_type, p.warranty_days, p.requires_consent,
              p.pc_builder_role, p.compatibility_meta, p.test_results,
              COALESCE(inv.quantity_on_hand, 0) AS stock_qty,
              COALESCE((SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC LIMIT 1), '/images/hardware/cpu.jpg') AS image_url
       FROM products p
       LEFT JOIN inventory inv ON inv.product_id = p.id
       WHERE p.is_active = TRUE AND p.pc_builder_role IS NOT NULL
       ORDER BY p.condition_type ASC, p.sale_price ASC`
    );

    let sharedBuild: Record<string, unknown> | null = null;
    if (shareCode) {
      sharedBuild = await queryOne<Record<string, unknown>>(
        `SELECT id, share_code, build_name, budget::float8 AS budget,
                selected_parts, total_price::float8 AS total_price,
                estimated_wattage, compatibility_warnings, addons,
                customer_notes, created_at
         FROM pc_builds
         WHERE share_code = $1`,
        [shareCode]
      );
    } else if (buildId && /^[0-9a-f-]{36}$/i.test(buildId)) {
      sharedBuild = await queryOne<Record<string, unknown>>(
        `SELECT id, share_code, build_name, budget::float8 AS budget,
                selected_parts, total_price::float8 AS total_price,
                estimated_wattage, compatibility_warnings, addons,
                customer_notes, created_at
         FROM pc_builds
         WHERE id = $1`,
        [buildId]
      );
    }

    const user = await getSessionUser();
    let savedBuilds: unknown[] = [];
    if (user?.customerId) {
      savedBuilds = await query(
        "SELECT * FROM pc_builds WHERE customer_id = $1 ORDER BY updated_at DESC",
        [user.customerId]
      );
    }

    return NextResponse.json({ parts, savedBuilds, sharedBuild });
  } catch (err) {
    console.error("PC Builds GET error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดชิ้นส่วน PC Builder ได้" },
      { status: 500 }
    );
  }
}

const saveBuildSchema = z.object({
  buildName: z.string().min(2, "กรุณาตั้งชื่อชุดสเปก"),
  budget: z.number().nonnegative().optional().nullable(),
  selectedParts: z.record(z.string(), z.any()),
  totalPrice: z.number().nonnegative(),
  estimatedWattage: z.number().int().nonnegative(),
  compatibilityWarnings: z.array(z.any()).default([]),
  addons: z.record(z.string(), z.any()).optional().default({}),
  status: z.enum(["saved", "submitted_for_review"]).default("saved"),
  action: z.enum(["save", "review", "share"]).optional().default("save"),
  customerNotes: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = saveBuildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลสเปกไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const isShareAction = parsed.data.action === "share";
    const effectiveStatus =
      parsed.data.action === "review" || parsed.data.status === "submitted_for_review"
        ? "submitted_for_review"
        : "saved";

    let customerId: string | null = null;
    let actorName = "ลูกค้า";

    if (isShareAction) {
      const user = await getSessionUser();
      customerId = user?.customerId ?? null;
      actorName = user?.fullName ?? "ลูกค้า";
    } else {
      const auth = await requireUser();
      if (auth.error) return auth.error;
      customerId = auth.user.customerId ?? null;
      actorName = auth.user.fullName;
    }

    const shareCode = generateShareCode();

    const row = await queryOne<{ id: string; share_code: string } & Record<string, unknown>>(
      `INSERT INTO pc_builds (
         customer_id, share_code, build_name, budget, selected_parts, total_price,
         estimated_wattage, compatibility_warnings, addons, status, customer_notes
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        customerId,
        shareCode,
        parsed.data.buildName,
        parsed.data.budget ?? null,
        JSON.stringify(parsed.data.selectedParts),
        parsed.data.totalPrice,
        parsed.data.estimatedWattage,
        JSON.stringify(parsed.data.compatibilityWarnings),
        JSON.stringify(parsed.data.addons ?? {}),
        effectiveStatus,
        parsed.data.customerNotes,
      ]
    );

    if (effectiveStatus === "submitted_for_review") {
      await notifyStaffRoles(
        ["super_admin", "admin", "technician", "sales"],
        "มีคำขอประเมินสเปก PC Builder ใหม่",
        `${actorName} ส่งชุดสเปก "${parsed.data.buildName}" มูลค่า ฿${parsed.data.totalPrice.toLocaleString()} ให้ทีมช่างตรวจสอบ`,
        "repair",
        "/admin/repairs"
      );
    }

    return NextResponse.json({
      build: row,
      shareCode,
      sharePath: `/pc-builder?build=${shareCode}`,
      message: isShareAction
        ? "สร้างลิงก์แชร์สเปกเรียบร้อยแล้ว"
        : effectiveStatus === "submitted_for_review"
          ? "ส่งสเปกให้ทีมช่าง LOOPCORE ประเมินแล้ว"
          : "บันทึกชุดสเปกในบัญชีเรียบร้อยแล้ว",
    });
  } catch (err) {
    console.error("Save PC build error:", err);
    return NextResponse.json(
      { error: "บันทึกสเปกไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

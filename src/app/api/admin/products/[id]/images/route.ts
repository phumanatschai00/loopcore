import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";
import { requireStaffPermission, type SessionUser } from "@/lib/auth";
import { hasRbacPermission } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const UPLOAD_ROOT =
  process.env.UPLOAD_DIR || "/home/antigravity/loopcore/storage/uploads";

async function requireProductImageStaff(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const auth = await requireStaffPermission();
  if (auth.error) return auth;

  const allowed =
    hasRbacPermission(auth.user.roleCode, auth.user.permissions, "products.manage") ||
    hasRbacPermission(auth.user.roleCode, auth.user.permissions, "qc.manage") ||
    hasRbacPermission(auth.user.roleCode, auth.user.permissions, "inventory.manage");

  if (!allowed) {
    return {
      error: NextResponse.json(
        { error: "ไม่มีสิทธิ์จัดการรูปภาพสินค้า (Forbidden)" },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireProductImageStaff();
  if (auth.error) return auth.error;

  const { id: productId } = await context.params;
  if (!z.string().uuid().safeParse(productId).success) {
    return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
  }

  const [images, serials] = await Promise.all([
    query(
      `SELECT id, product_id, url, alt_text, is_primary, is_actual_photo, sort_order,
              serial_id, serial_number, is_defect_photo, defect_location, defect_note,
              original_size_bytes, compressed_size_bytes
       FROM product_images
       WHERE product_id = $1
       ORDER BY is_primary DESC, sort_order ASC, id ASC`,
      [productId]
    ),
    query(
      `SELECT id, serial_number, status, condition_grade, notes
       FROM inventory_serials
       WHERE product_id = $1
       ORDER BY created_at ASC`,
      [productId]
    ),
  ]);

  return NextResponse.json({ images, serials });
}

const createImageSchema = z.object({
  url: z.string().min(1),
  altText: z.string().optional().default(""),
  serialId: z.string().uuid().nullable().optional(),
  serialNumber: z.string().max(120).nullable().optional(),
  isPrimary: z.boolean().optional().default(false),
  isActualPhoto: z.boolean().default(true),
  isDefectPhoto: z.boolean().default(false),
  defectLocation: z.string().optional().default(""),
  defectNote: z.string().optional().default(""),
  sortOrder: z.number().int().min(0).optional(),
  originalSizeBytes: z.number().int().nonnegative().nullable().optional(),
  compressedSizeBytes: z.number().int().nonnegative().nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireProductImageStaff();
  if (auth.error) return auth.error;

  const { id: productId } = await context.params;
  if (!z.string().uuid().safeParse(productId).success) {
    return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = createImageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลรูปภาพไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.isDefectPhoto === true && !d.defectLocation?.trim()) {
      return NextResponse.json(
        { error: "กรุณาระบุตำแหน่งตำหนิสำหรับรูปถ่ายตำหนิ" },
        { status: 400 }
      );
    }

    const product = await queryOne<{ id: string; name_th: string }>(
      "SELECT id, name_th FROM products WHERE id = $1",
      [productId]
    );
    if (!product) {
      return NextResponse.json({ error: "ไม่พบสินค้า" }, { status: 404 });
    }

    let resolvedSerialId: string | null = d.serialId ?? null;
    let resolvedSerialNumber: string | null = d.serialNumber?.trim() || null;

    if (resolvedSerialId) {
      const serialRow = await queryOne<{ id: string; serial_number: string }>(
        "SELECT id, serial_number FROM inventory_serials WHERE id = $1 AND product_id = $2",
        [resolvedSerialId, productId]
      );
      if (!serialRow) {
        return NextResponse.json(
          { error: "ไม่พบ Serial Number ที่ระบุในสินค้านี้" },
          { status: 404 }
        );
      }
      resolvedSerialId = serialRow.id;
      resolvedSerialNumber = serialRow.serial_number;
    } else if (resolvedSerialNumber) {
      const serialRow = await queryOne<{ id: string; serial_number: string }>(
        "SELECT id, serial_number FROM inventory_serials WHERE product_id = $1 AND serial_number = $2",
        [productId, resolvedSerialNumber]
      );
      if (serialRow) {
        resolvedSerialId = serialRow.id;
        resolvedSerialNumber = serialRow.serial_number;
      }
    }

    const normalizedUrl = d.url.trim();
    const effectiveActualPhoto =
      Boolean(d.isActualPhoto) && !normalizedUrl.startsWith("/images/hardware/");

    const inserted = await withTransaction(async (client) => {
      if (d.isPrimary) {
        await client.query(
          "UPDATE product_images SET is_primary = FALSE WHERE product_id = $1",
          [productId]
        );
      }

      let sortOrder = d.sortOrder;
      if (sortOrder === undefined) {
        const maxRes = await client.query<{ next_order: number }>(
          "SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS next_order FROM product_images WHERE product_id = $1",
          [productId]
        );
        sortOrder = maxRes.rows[0]?.next_order ?? 1;
      }

      const res = await client.query(
        `INSERT INTO product_images (
           product_id, url, alt_text, is_primary, is_actual_photo, sort_order,
           serial_id, serial_number, is_defect_photo, defect_location, defect_note,
           original_size_bytes, compressed_size_bytes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          productId,
          normalizedUrl,
          d.altText?.trim() || product.name_th,
          Boolean(d.isPrimary),
          effectiveActualPhoto,
          sortOrder,
          resolvedSerialId,
          resolvedSerialNumber,
          Boolean(d.isDefectPhoto),
          d.defectLocation?.trim() || "",
          d.defectNote?.trim() || "",
          d.originalSizeBytes ?? null,
          d.compressedSizeBytes ?? null,
        ]
      );
      return res.rows[0];
    });

    await recordAuditLog({
      actor: auth.user,
      action: "PRODUCT_UNIT_PHOTO_ADDED",
      entityType: "product_image",
      entityId: inserted.id,
      afterData: {
        productId,
        url: normalizedUrl,
        serialId: resolvedSerialId,
        serialNumber: resolvedSerialNumber,
        isActualPhoto: effectiveActualPhoto,
        isDefectPhoto: Boolean(d.isDefectPhoto),
        defectLocation: d.defectLocation?.trim() || "",
      },
    });

    return NextResponse.json({
      image: inserted,
      message: "เพิ่มรูปภาพสินค้าเรียบร้อยแล้ว",
    });
  } catch (err) {
    console.error("Product image POST error:", err);
    return NextResponse.json(
      { error: "เพิ่มรูปภาพสินค้าไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireProductImageStaff();
  if (auth.error) return auth.error;

  const { id: productId } = await context.params;
  const imageId = req.nextUrl.searchParams.get("imageId");

  if (
    !z.string().uuid().safeParse(productId).success ||
    !imageId ||
    !z.string().uuid().safeParse(imageId).success
  ) {
    return NextResponse.json(
      { error: "Invalid productId or imageId" },
      { status: 400 }
    );
  }

  const deleted = await queryOne<{ id: string; url: string; serial_number: string | null }>(
    "DELETE FROM product_images WHERE id = $1 AND product_id = $2 RETURNING id, url, serial_number",
    [imageId, productId]
  );

  if (!deleted) {
    return NextResponse.json({ error: "ไม่พบรูปภาพที่ต้องการลบ" }, { status: 404 });
  }

  if (deleted.url.startsWith("/api/uploads/products/")) {
    const filename = path.basename(deleted.url);
    if (filename && !filename.includes("..")) {
      const filePath = path.join(/*turbopackIgnore: true*/ UPLOAD_ROOT, "products", filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (err) {
          console.warn("Failed to unlink product image file:", filePath, err);
        }
      }
    }
  }

  await recordAuditLog({
    actor: auth.user,
    action: "PRODUCT_UNIT_PHOTO_DELETED",
    entityType: "product_image",
    entityId: deleted.id,
    beforeData: {
      productId,
      url: deleted.url,
      serialNumber: deleted.serial_number,
    },
  });

  return NextResponse.json({ message: "ลบรูปภาพเรียบร้อยแล้ว" });
}

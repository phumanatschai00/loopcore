import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireUser } from "@/lib/auth";

const profileSchema = z.object({
  fullName: z.string().min(2),
  phone: z.string().optional().default(""),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = await req.json();
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "ข้อมูลส่วนตัวไม่ถูกต้อง" }, { status: 400 });
  }

  await query(
    "UPDATE users SET full_name = $1, phone = $2, updated_at = NOW() WHERE id = $3",
    [parsed.data.fullName.trim(), parsed.data.phone.trim(), auth.user.id]
  );

  return NextResponse.json({ message: "อัปเดตข้อมูลส่วนตัวเรียบร้อยแล้ว" });
}

const addressSchema = z.object({
  label: z.string().min(1),
  recipient_name: z.string().min(2),
  phone: z.string().min(8),
  address_line: z.string().min(4),
  subdistrict: z.string().optional().default(""),
  district: z.string().min(2),
  province: z.string().min(2),
  postal_code: z.string().min(4),
  is_default: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  const body = await req.json();
  if (body.action === "mark_notifications_read") {
    await query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1", [
      auth.user.id,
    ]);
    return NextResponse.json({ ok: true });
  }

  if (!auth.user.customerId) {
    return NextResponse.json({ error: "ไม่พบข้อมูลลูกค้า" }, { status: 400 });
  }

  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "ข้อมูลที่อยู่ไม่ถูกต้อง" },
      { status: 400 }
    );
  }
  const d = parsed.data;

  const address = await withTransaction(async (client) => {
    if (d.is_default) {
      await client.query(
        "UPDATE addresses SET is_default = FALSE WHERE customer_id = $1",
        [auth.user.customerId]
      );
    }
    const res = await client.query(
      `INSERT INTO addresses (
         customer_id, label, recipient_name, phone, address_line,
         subdistrict, district, province, postal_code, is_default
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        auth.user.customerId,
        d.label,
        d.recipient_name,
        d.phone,
        d.address_line,
        d.subdistrict,
        d.district,
        d.province,
        d.postal_code,
        d.is_default,
      ]
    );
    return res.rows[0];
  });

  return NextResponse.json({ address, message: "บันทึกที่อยู่จัดส่งใหม่เรียบร้อยแล้ว" });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const addressId = req.nextUrl.searchParams.get("addressId");
  if (!addressId) {
    return NextResponse.json({ error: "Missing addressId" }, { status: 400 });
  }

  await query(
    "DELETE FROM addresses WHERE id = $1 AND customer_id = $2",
    [addressId, auth.user.customerId]
  );

  return NextResponse.json({ ok: true });
}

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, withTransaction } from "@/lib/db";
import { getSessionUser, requireUser } from "@/lib/auth";
import { generateCode } from "@/lib/format";
import { notifyStaffRoles, recordAuditLog } from "@/lib/audit";
import { mapTradeInStatusToWorkStatus } from "@/lib/work-status";
import {
  calculateTradeInEstimate,
  maskThaiNationalId,
  normalizeThaiNationalId,
  validateThaiNationalId,
} from "@/lib/trade-in-pricing";
import {
  assertKycCryptoConfig,
  computeKycNationalIdHmac,
  encryptKycNationalId,
  KycCryptoError,
  sanitizeTradeInRow,
} from "@/lib/kyc-crypto";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";

const CATEGORY_BASE_FALLBACK: Record<string, number> = {
  GPU: 12000,
  CPU: 6500,
  Notebook: 18500,
  "Gaming PC": 22000,
  Monitor: 6800,
  Mainboard: 4200,
  RAM: 1800,
  SSD: 2100,
  Other: 3500,
};

export async function GET() {
  const [campaign, promoBonus, catalog] = await Promise.all([
    queryOne<{
      value: { default_bonus_percent?: number; min_bonus?: number; max_bonus?: number };
    }>("SELECT value FROM settings WHERE key = 'trade_in_campaign'"),
    queryOne<{ trade_in_bonus_percent: string; name_th: string }>(
      "SELECT trade_in_bonus_percent, name_th FROM promotions WHERE promo_type = 'trade_in_bonus' AND is_active = TRUE AND ends_at > NOW() ORDER BY trade_in_bonus_percent DESC LIMIT 1"
    ),
    query(
      `SELECT id, category, brand, model,
              base_buyback_price::float8 AS base_buyback_price,
              credit_bonus_percent::float8 AS credit_bonus_percent
       FROM trade_in_base_prices
       WHERE is_active = TRUE
       ORDER BY category ASC, base_buyback_price DESC`
    ),
  ]);

  const bonusPercent = Number(
    promoBonus?.trade_in_bonus_percent ??
      campaign?.value?.default_bonus_percent ??
      10
  );

  const user = await getSessionUser();
  let items: unknown[] = [];
  if (user?.customerId) {
    items = await query(
      `SELECT t.id, t.request_number, t.customer_id, t.status, t.work_status,
              t.estimated_min_value::float8, t.estimated_max_value::float8,
              t.offered_cash_price::float8, t.bonus_percent::float8, t.offered_credit_price::float8,
              t.payout_type, t.dropoff_method, t.appointment_date, t.inspection_notes,
              t.kyc_full_name, t.kyc_national_id_masked, t.kyc_crypto_status, t.kyc_phone,
              t.pdpa_consent_accepted, t.return_requested, t.counter_offer_reason,
              t.created_at, t.updated_at,
              COALESCE(
                (SELECT json_agg(ti.*) FROM trade_in_items ti WHERE ti.trade_in_id = t.id),
                '[]'::json
              ) AS items,
              COALESCE(
                (SELECT json_agg(wsh.* ORDER BY wsh.created_at ASC)
                 FROM work_status_history wsh
                 WHERE wsh.entity_type = 'trade_in' AND wsh.entity_id = t.id),
                '[]'::json
              ) AS history
       FROM trade_ins t
       WHERE t.customer_id = $1
       ORDER BY t.created_at DESC`,
      [user.customerId]
    );
  }

  return NextResponse.json({
    bonusPercent,
    campaignTitle: promoBonus?.name_th || `รับเครดิตร้านเพิ่มสูงสุด +${bonusPercent}%`,
    catalog,
    tradeIns: items,
  });
}

const createTradeInSchema = z.object({
  catalogId: z.number().int().positive().optional().nullable(),
  deviceCategory: z.string().min(2),
  brand: z.string().min(1, "กรุณาระบุยี่ห้อ"),
  model: z.string().min(2, "กรุณาระบุรุ่น"),
  specsText: z.string().min(4, "กรุณาระบุสเปกอุปกรณ์"),
  conditionRating: z.enum(["excellent", "good", "fair", "needs_repair"]),
  serialNumber: z.string().min(4, "กรุณาระบุ Serial Number ของอุปกรณ์"),
  hasBox: z.boolean().default(false),
  hasReceipt: z.boolean().default(false),
  payoutType: z.enum(["store_credit", "cash_transfer"]).default("store_credit"),
  dropoffMethod: z
    .enum(["parcel_shipping", "store_dropoff", "courier_pickup"])
    .default("store_dropoff"),
  appointmentDate: z.string().optional().nullable(),
  photos: z.array(z.string()).default([]),
  notes: z.string().optional().default(""),
  kycFullName: z.string().min(2, "กรุณาระบุชื่อ-นามสกุลตามบัตรประชาชน"),
  kycNationalId: z.string().min(13, "กรุณาระบุเลขบัตรประชาชน 13 หลัก"),
  kycPhone: z.string().min(9, "กรุณาระบุเบอร์โทรศัพท์ติดต่อ"),
  kycIdPhotoUrl: z.string().optional().default(""),
  pdpaConsentAccepted: z.boolean(),
});

export async function POST(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;
  if (!auth.user.customerId) {
    return NextResponse.json({ error: "สำหรับบัญชีลูกค้าสมาชิก" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = createTradeInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูล Trade-in ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (!d.pdpaConsentAccepted) {
      return NextResponse.json(
        { error: "กรุณายอมรับนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) และเงื่อนไขการรับซื้อก่อนส่งคำขอ" },
        { status: 400 }
      );
    }

    if (!validateThaiNationalId(d.kycNationalId)) {
      return NextResponse.json(
        { error: "เลขบัตรประชาชน 13 หลักไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง" },
        { status: 400 }
      );
    }

    // Fail closed if KYC encryption keys are missing or invalid
    try {
      assertKycCryptoConfig();
    } catch (cfgErr) {
      console.error("Trade-in KYC config error:", cfgErr instanceof Error ? cfgErr.message : cfgErr);
      return NextResponse.json(
        { error: "ระบบยืนยันตัวตน KYC ไม่พร้อมใช้งานชั่วคราว" },
        { status: 503 }
      );
    }

    const cleanDigits = normalizeThaiNationalId(d.kycNationalId);
    const kycMasked = maskThaiNationalId(cleanDigits);
    const tradeInId = crypto.randomUUID();
    const kycEncrypted = encryptKycNationalId(cleanDigits, tradeInId);
    const kycHmac = computeKycNationalIdHmac(cleanDigits);

    let catalogRow: { base_buyback_price: number; credit_bonus_percent: number } | null = null;
    if (d.catalogId) {
      catalogRow = await queryOne<{ base_buyback_price: number; credit_bonus_percent: number }>(
        "SELECT base_buyback_price::float8, credit_bonus_percent::float8 FROM trade_in_base_prices WHERE id = $1 AND is_active = TRUE",
        [d.catalogId]
      );
    } else {
      catalogRow = await queryOne<{ base_buyback_price: number; credit_bonus_percent: number }>(
        `SELECT base_buyback_price::float8, credit_bonus_percent::float8
         FROM trade_in_base_prices
         WHERE is_active = TRUE AND LOWER(category) = LOWER($1) AND LOWER(model) = LOWER($2)
         LIMIT 1`,
        [d.deviceCategory, d.model]
      );
    }

    const promoBonus = await queryOne<{ trade_in_bonus_percent: string }>(
      "SELECT trade_in_bonus_percent FROM promotions WHERE promo_type = 'trade_in_bonus' AND is_active = TRUE AND ends_at > NOW() ORDER BY trade_in_bonus_percent DESC LIMIT 1"
    );
    const bonusPercent = Number(
      promoBonus?.trade_in_bonus_percent ?? catalogRow?.credit_bonus_percent ?? 10
    );

    const baseBuyback =
      catalogRow?.base_buyback_price ??
      CATEGORY_BASE_FALLBACK[d.deviceCategory] ??
      CATEGORY_BASE_FALLBACK.Other;

    const estimate = calculateTradeInEstimate({
      baseBuybackPrice: baseBuyback,
      conditionRating: d.conditionRating,
      hasBox: d.hasBox,
      hasReceipt: d.hasReceipt,
      bonusPercent,
    });

    const isTestRun = req.headers.get("x-loopcore-test") === "1";
    const requestNumber = generateCode(isTestRun ? "TI-TEST" : "TI");

    const tradeIn = await withTransaction(async (client) => {
      const tiRes = await client.query(
        `INSERT INTO trade_ins (
           id, request_number, customer_id, status, work_status, estimated_min_value, estimated_max_value,
           bonus_percent, payout_type, dropoff_method, appointment_date, inspection_notes,
           kyc_full_name, kyc_national_id_masked, kyc_national_id_encrypted, kyc_national_id_hmac, kyc_crypto_status,
           kyc_phone, kyc_id_photo_url, pdpa_consent_accepted, pdpa_consented_at
         ) VALUES ($1,$2,$3,'submitted',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'aes_gcm_v1',$16,$17,TRUE,NOW())
         RETURNING *`,
        [
          tradeInId,
          requestNumber,
          auth.user.customerId,
          mapTradeInStatusToWorkStatus("submitted"),
          estimate.estimatedMin,
          estimate.estimatedMax,
          bonusPercent,
          d.payoutType,
          d.dropoffMethod,
          d.appointmentDate ? new Date(d.appointmentDate) : null,
          d.notes,
          d.kycFullName,
          kycMasked,
          kycEncrypted,
          kycHmac,
          d.kycPhone,
          d.kycIdPhotoUrl || "",
        ]
      );
      const row = tiRes.rows[0];

      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('trade_in', $1, NULL, 'received_request', 'รับเรื่องคำขอประเมิน Trade-in พร้อมยืนยันตัวตน (KYC + PDPA) แล้ว', $2)`,
        [row.id, auth.user.id]
      );

      await client.query(
        `INSERT INTO trade_in_items (
           trade_in_id, device_category, brand, model, specs_text,
           condition_self_rating, serial_number, has_box, has_receipt, photos, notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          row.id,
          d.deviceCategory,
          d.brand,
          d.model,
          d.specsText,
          d.conditionRating,
          d.serialNumber,
          d.hasBox,
          d.hasReceipt,
          JSON.stringify(d.photos),
          d.notes,
        ]
      );

      return row;
    });

    await dispatchStatusChangeNotification({
      userId: auth.user.id,
      email: auth.user.email,
      eventType: "trade_in",
      referenceCode: requestNumber,
      title: `ส่งคำขอประเมิน ${requestNumber} แล้ว`,
      message: `${d.brand} ${d.model} (S/N: ${d.serialNumber}) ประเมินเบื้องต้น ฿${estimate.estimatedMin.toLocaleString()}–฿${estimate.estimatedMax.toLocaleString()} (เครดิตร้าน +${bonusPercent}%: ฿${estimate.creditMin.toLocaleString()}–฿${estimate.creditMax.toLocaleString()})`,
      linkUrl: "/trade-in",
    });

    await notifyStaffRoles(
      ["super_admin", "admin", "sales", "technician"],
      `คำขอ Trade-in ใหม่ ${requestNumber}`,
      `${auth.user.fullName} ส่งประเมิน ${d.brand} ${d.model} (KYC: ${kycMasked})`,
      "trade_in",
      "/admin/trade-in"
    );

    await recordAuditLog({
      actor: auth.user,
      action: "TRADE_IN_SUBMITTED",
      entityType: "trade_in",
      entityId: tradeIn.id,
      afterData: { requestNumber, model: `${d.brand} ${d.model}`, kycMasked },
    });

    const safeTradeIn = sanitizeTradeInRow(tradeIn as Record<string, unknown>);

    return NextResponse.json({
      tradeIn: safeTradeIn,
      estimate,
      message: "ส่งคำขอประเมินราคาสำเร็จ! ระบบบันทึกช่วงราคาและข้อมูลยืนยันตัวตนเรียบร้อย",
    });
  } catch (err) {
    if (err instanceof KycCryptoError && err.code === "KYC_CONFIG_INVALID") {
      return NextResponse.json(
        { error: "ระบบยืนยันตัวตน KYC ไม่พร้อมใช้งานชั่วคราว" },
        { status: 503 }
      );
    }
    console.error("Trade-in POST error:", err);
    return NextResponse.json(
      { error: "ส่งคำขอประเมินราคาไม่สำเร็จ" },
      { status: 500 }
    );
  }
}

const customerResponseSchema = z.object({
  tradeInId: z.string().uuid(),
  decision: z.enum(["customer_accepted", "customer_rejected"]),
  payoutType: z.enum(["store_credit", "cash_transfer"]).optional(),
  dropoffMethod: z.enum(["parcel_shipping", "store_dropoff", "courier_pickup"]).optional(),
  appointmentDate: z.string().optional().nullable(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireUser();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = customerResponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }

    const d = parsed.data;
    const existing = await queryOne<{
      id: string;
      customer_id: string;
      request_number: string;
      status: string;
      work_status: string;
    }>("SELECT id, customer_id, request_number, status, work_status FROM trade_ins WHERE id = $1", [
      d.tradeInId,
    ]);

    if (!existing || existing.customer_id !== auth.user.customerId) {
      return NextResponse.json({ error: "ไม่พบรายการ Trade-in" }, { status: 404 });
    }

    if (existing.status !== "quoted") {
      return NextResponse.json(
        { error: "รายการนี้ไม่อยู่ในสถานะรอการยืนยันข้อเสนอ" },
        { status: 400 }
      );
    }

    const nextWorkStatus = mapTradeInStatusToWorkStatus(d.decision);
    const returnRequested = d.decision === "customer_rejected";
    const historyNote =
      d.decision === "customer_accepted"
        ? "ลูกค้ายืนยันยอมรับราคาสุดท้ายหลังตรวจสอบแล้ว"
        : "ลูกค้าไม่ยอมรับราคาเสนอใหม่ — แจ้งขอรับอุปกรณ์คืน";

    const updated = await withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE trade_ins
         SET status = $1,
             work_status = $2,
             payout_type = COALESCE($3, payout_type),
             dropoff_method = COALESCE($4, dropoff_method),
             appointment_date = COALESCE($5, appointment_date),
             return_requested = $6,
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [
          d.decision,
          nextWorkStatus,
          d.payoutType ?? null,
          d.dropoffMethod ?? null,
          d.appointmentDate ? new Date(d.appointmentDate) : null,
          returnRequested,
          d.tradeInId,
        ]
      );

      await client.query(
        `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
         VALUES ('trade_in', $1, $2, $3, $4, $5)`,
        [d.tradeInId, existing.work_status, nextWorkStatus, historyNote, auth.user.id]
      );

      return res.rows[0];
    });

    await dispatchStatusChangeNotification({
      userId: auth.user.id,
      email: auth.user.email,
      eventType: "trade_in",
      referenceCode: existing.request_number,
      title: `อัปเดต ${existing.request_number}`,
      message: historyNote,
      linkUrl: "/trade-in",
    });

    await notifyStaffRoles(
      ["super_admin", "admin", "sales", "warehouse"],
      `ลูกค้าตอบรับข้อเสนอ ${existing.request_number}`,
      `${auth.user.fullName}: ${historyNote}`,
      "trade_in",
      "/admin/trade-in"
    );

    const safeUpdated = sanitizeTradeInRow(updated as Record<string, unknown>);

    return NextResponse.json({ tradeIn: safeUpdated, message: historyNote });
  } catch (err) {
    console.error("Trade-in PATCH error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถอัปเดตคำขอได้" },
      { status: 500 }
    );
  }
}

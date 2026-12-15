import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, withTransaction } from "@/lib/db";
import { requireStaffPermission } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { mapTradeInStatusToWorkStatus } from "@/lib/work-status";
import { dispatchStatusChangeNotification } from "@/lib/status-notify";
import {
  maskThaiNationalId,
  normalizeThaiNationalId,
  validateThaiNationalId,
} from "@/lib/trade-in-pricing";
import {
  assertKycCryptoConfig,
  encryptKycNationalId,
  verifyKycNationalIdHmac,
} from "@/lib/kyc-crypto";

export async function GET() {
  const auth = await requireStaffPermission("trade_ins.manage");
  if (auth.error) return auth.error;

  const [tradeIns, categories, catalog] = await Promise.all([
    query(`
      SELECT t.id, t.request_number, t.customer_id, t.status, t.work_status,
             t.estimated_min_value::float8, t.estimated_max_value::float8,
             t.offered_cash_price::float8, t.bonus_percent::float8, t.offered_credit_price::float8,
             t.payout_type, t.dropoff_method, t.appointment_date, t.inspection_notes,
             t.kyc_full_name, t.kyc_national_id_masked, t.kyc_crypto_status,
             t.kyc_phone, t.kyc_id_photo_url,
             (
               SELECT COUNT(*)::int FROM trade_ins t2
               WHERE t2.kyc_national_id_hmac = t.kyc_national_id_hmac
                 AND t.kyc_national_id_hmac IS NOT NULL
             ) AS kyc_duplicate_count,
             t.pdpa_consent_accepted, t.return_requested, t.counter_offer_reason,
             t.converted_product_id, t.created_at, t.updated_at,
             u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
             c.member_code,
             COALESCE((SELECT json_agg(ti.*) FROM trade_in_items ti WHERE ti.trade_in_id = t.id), '[]'::json) AS items
      FROM trade_ins t
      JOIN customers c ON c.id = t.customer_id
      JOIN users u ON u.id = c.user_id
      ORDER BY t.created_at DESC
    `),
    query("SELECT id, slug, name_th FROM categories ORDER BY sort_order ASC"),
    query(
      `SELECT id, category, brand, model,
              base_buyback_price::float8 AS base_buyback_price,
              credit_bonus_percent::float8 AS credit_bonus_percent,
              updated_at
       FROM trade_in_base_prices
       WHERE is_active = TRUE
       ORDER BY category ASC, base_buyback_price DESC`
    ),
  ]);

  return NextResponse.json(
    { tradeIns, categories, catalog },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}

const appraiseSchema = z.object({
  tradeInId: z.string().uuid().optional(),
  action: z.enum([
    "update_base_price",
    "mark_item_received",
    "start_inspection",
    "appraise",
    "reject",
    "complete_payout",
    "convert_to_used_stock",
    "upgrade_legacy_kyc",
  ]),
  kycNationalId: z.string().optional(),
  catalogId: z.number().int().positive().optional(),
  baseBuybackPrice: z.number().positive().optional(),
  creditBonusPercent: z.number().min(0).max(20).optional(),
  offeredCashPrice: z.number().nonnegative().optional(),
  bonusPercent: z.number().min(0).max(20).optional(),
  conditionGrade: z.enum(["A", "B", "C"]).optional(),
  inspectionNotes: z.string().optional(),
  counterOfferReason: z.string().optional(),
  targetCategoryId: z.number().int().optional(),
  salePrice: z.number().positive().optional(),
  warrantyDays: z.number().int().min(7).max(90).optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireStaffPermission("trade_ins.manage");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = appraiseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
    }
    const d = parsed.data;

    if (d.action === "update_base_price") {
      if (!d.catalogId || !d.baseBuybackPrice) {
        return NextResponse.json({ error: "กรุณาระบุรุ่นและราคารับซื้อพื้นฐาน" }, { status: 400 });
      }
      await query(
        `UPDATE trade_in_base_prices
         SET base_buyback_price = $1,
             credit_bonus_percent = COALESCE($2, credit_bonus_percent),
             updated_by = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [d.baseBuybackPrice, d.creditBonusPercent ?? null, auth.user.id, d.catalogId]
      );
      await recordAuditLog({
        actor: auth.user,
        action: "TRADE_IN_BASE_PRICE_UPDATED",
        entityType: "trade_in_base_price",
        entityId: String(d.catalogId),
        afterData: { baseBuybackPrice: d.baseBuybackPrice, creditBonusPercent: d.creditBonusPercent },
      });
      return NextResponse.json({ message: "อัปเดตราคารับซื้อพื้นฐานเรียบร้อยแล้ว" });
    }

    if (!d.tradeInId) {
      return NextResponse.json({ error: "กรุณาระบุ tradeInId" }, { status: 400 });
    }

    if (d.action === "upgrade_legacy_kyc") {
      try {
        assertKycCryptoConfig();
      } catch {
        return NextResponse.json(
          { error: "ระบบยืนยันตัวตน KYC ไม่พร้อมใช้งานชั่วคราว" },
          { status: 503 }
        );
      }

      const cleanDigits = normalizeThaiNationalId(d.kycNationalId || "");
      if (!validateThaiNationalId(cleanDigits)) {
        return NextResponse.json(
          { error: "เลขบัตรประชาชน 13 หลักไม่ถูกต้อง" },
          { status: 400 }
        );
      }

      const ipAddress =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        null;
      const userAgent = req.headers.get("user-agent") || null;

      const existingRows = await query<{
        id: string;
        request_number: string;
        kyc_national_id_hmac: string | null;
        kyc_crypto_status: string;
      }>(
        "SELECT id, request_number, kyc_national_id_hmac, kyc_crypto_status FROM trade_ins WHERE id = $1",
        [d.tradeInId]
      );
      if (existingRows.length === 0) {
        return NextResponse.json({ error: "ไม่พบคำขอ Trade-in" }, { status: 404 });
      }
      const existingTi = existingRows[0];
      if (existingTi.kyc_crypto_status !== "legacy_hmac_only" || !existingTi.kyc_national_id_hmac) {
        return NextResponse.json(
          { error: "คำขอนี้ไม่อยู่ในสถานะ legacy_hmac_only ที่ต้องอัปเกรด" },
          { status: 400 }
        );
      }

      const hmacMatches = verifyKycNationalIdHmac(
        cleanDigits,
        existingTi.kyc_national_id_hmac
      );
      if (!hmacMatches) {
        await recordAuditLog({
          actor: auth.user,
          action: "TRADE_IN_KYC_UPGRADE_MISMATCH",
          entityType: "trade_in",
          entityId: existingTi.id,
          ipAddress,
          afterData: {
            requestNumber: existingTi.request_number,
            reason: "onsite_hmac_mismatch",
            userAgent,
          },
        });
        return NextResponse.json(
          { error: "เลขบัตรประชาชนไม่ตรงกับข้อมูลยืนยันตัวตนเดิมของคำขอนี้" },
          { status: 400 }
        );
      }

      const encrypted = encryptKycNationalId(cleanDigits, existingTi.id);
      const masked = maskThaiNationalId(cleanDigits);
      await query(
        `UPDATE trade_ins
         SET kyc_national_id_encrypted = $1,
             kyc_national_id_masked = $2,
             kyc_crypto_status = 'aes_gcm_v1',
             updated_at = NOW()
         WHERE id = $3`,
        [encrypted, masked, existingTi.id]
      );

      await recordAuditLog({
        actor: auth.user,
        action: "TRADE_IN_KYC_UPGRADED_ONSITE",
        entityType: "trade_in",
        entityId: existingTi.id,
        ipAddress,
        afterData: {
          requestNumber: existingTi.request_number,
          kycMasked: masked,
          kycCryptoStatus: "aes_gcm_v1",
          userAgent,
        },
      });

      return NextResponse.json({
        message: "ยืนยันและอัปเกรดข้อมูล KYC เป็น AES-256-GCM เรียบร้อยแล้ว",
        kyc_crypto_status: "aes_gcm_v1",
        kyc_national_id_masked: masked,
      });
    }

    const outcome = await withTransaction(async (client) => {
      const tiRes = await client.query(
        `SELECT t.*, c.user_id, c.id AS cust_id, u.email AS user_email
         FROM trade_ins t
         JOIN customers c ON c.id = t.customer_id
         JOIN users u ON u.id = c.user_id
         WHERE t.id = $1 FOR UPDATE`,
        [d.tradeInId]
      );
      if (tiRes.rows.length === 0) throw new Error("NOT_FOUND");
      const ti = tiRes.rows[0];

      const itemRes = await client.query(
        "SELECT * FROM trade_in_items WHERE trade_in_id = $1 LIMIT 1",
        [d.tradeInId]
      );
      const tiItem = itemRes.rows[0];

      if (d.action === "mark_item_received") {
        await client.query(
          "UPDATE trade_ins SET work_status = 'item_received', updated_at = NOW() WHERE id = $1",
          [d.tradeInId]
        );
        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES ('trade_in', $1, $2, 'item_received', 'ร้านได้รับเครื่อง/อุปกรณ์เข้าจุดรับของแล้ว', $3)`,
          [d.tradeInId, ti.work_status, auth.user.id]
        );
        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `ได้รับอุปกรณ์ Trade-in ${ti.request_number} แล้ว`,
          msg: "ร้านได้รับพัสดุ/อุปกรณ์ของคุณเรียบร้อย เตรียมส่งเข้าห้อง Lab ตรวจสอบสภาพ",
        };
      }

      if (d.action === "start_inspection") {
        await client.query(
          "UPDATE trade_ins SET status = 'inspecting', work_status = 'inspecting', appraised_by = $1, updated_at = NOW() WHERE id = $2",
          [auth.user.id, d.tradeInId]
        );
        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES ('trade_in', $1, $2, 'inspecting', 'ช่างกำลังตรวจสภาพจริงและทดสอบ Lab 32 จุด', $3)`,
          [d.tradeInId, ti.work_status, auth.user.id]
        );
        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `กำลังตรวจสภาพจริง ${ti.request_number}`,
          msg: "ทีมช่าง LOOPCORE Lab กำลังตรวจสอบสภาพและผลเทสต์อุปกรณ์ของคุณ",
        };
      }

      if (d.action === "appraise") {
        const cash = Number(d.offeredCashPrice ?? ti.offered_cash_price ?? 0);
        const bonusPct = Number(d.bonusPercent ?? ti.bonus_percent ?? 10);
        const creditPrice = Math.round(cash * (1 + bonusPct / 100));
        const reason = d.counterOfferReason ?? d.inspectionNotes ?? "";

        await client.query(
          `UPDATE trade_ins
           SET status = 'quoted',
               work_status = $1,
               offered_cash_price = $2,
               bonus_percent = $3,
               offered_credit_price = $4,
               inspection_notes = COALESCE($5, inspection_notes),
               counter_offer_reason = COALESCE($6, counter_offer_reason),
               appraised_by = $7,
               updated_at = NOW()
           WHERE id = $8`,
          [
            mapTradeInStatusToWorkStatus("quoted"),
            cash,
            bonusPct,
            creditPrice,
            d.inspectionNotes ?? null,
            reason || null,
            auth.user.id,
            d.tradeInId,
          ]
        );
        if (d.conditionGrade && tiItem) {
          await client.query(
            "UPDATE trade_in_items SET condition_grade = $1 WHERE id = $2",
            [d.conditionGrade, tiItem.id]
          );
        }

        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES ('trade_in', $1, $2, 'price_confirmed', $3, $4)`,
          [
            d.tradeInId,
            ti.work_status,
            `แจ้งราคาสุดท้ายหลังตรวจจริง: เงินโอน ฿${cash.toLocaleString()} / เครดิตร้าน ฿${creditPrice.toLocaleString()}${reason ? ` (${reason})` : ""}`,
            auth.user.id,
          ]
        );

        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `แจ้งราคาสุดท้าย Trade-in ${ti.request_number}`,
          msg: `เงินโอน ฿${cash.toLocaleString()} หรือรับเครดิตร้าน +${bonusPct}% = ฿${creditPrice.toLocaleString()} — กรุณากดยืนยันหรือขอรับของคืน`,
        };
      }

      if (d.action === "reject") {
        await client.query(
          `UPDATE trade_ins
           SET status = 'rejected',
               work_status = 'cancelled',
               inspection_notes = COALESCE($1, inspection_notes),
               appraised_by = $2,
               updated_at = NOW()
           WHERE id = $3`,
          [d.inspectionNotes ?? "ไม่ผ่านเกณฑ์การรับซื้อ", auth.user.id, d.tradeInId]
        );
        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES ('trade_in', $1, $2, 'cancelled', $3, $4)`,
          [d.tradeInId, ti.work_status, d.inspectionNotes ?? "ไม่ผ่านเกณฑ์การรับซื้อ", auth.user.id]
        );
        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `คำขอ Trade-in ${ti.request_number} ไม่ผ่านการอนุมัติ`,
          msg: d.inspectionNotes || "อุปกรณ์ไม่ผ่านเกณฑ์การรับซื้อของ LOOPCORE",
        };
      }

      if (d.action === "complete_payout") {
        const creditAmount =
          ti.payout_type === "store_credit"
            ? Number(ti.offered_credit_price ?? ti.offered_cash_price ?? 0)
            : 0;
        if (creditAmount > 0 && ti.status !== "completed") {
          await client.query(
            "UPDATE customers SET trade_in_credit = trade_in_credit + $1, updated_at = NOW() WHERE id = $2",
            [creditAmount, ti.cust_id]
          );
        }
        await client.query(
          "UPDATE trade_ins SET status = 'completed', work_status = 'closed', updated_at = NOW() WHERE id = $1",
          [d.tradeInId]
        );
        await client.query(
          `INSERT INTO work_status_history (entity_type, entity_id, previous_work_status, new_work_status, note, changed_by)
           VALUES
             ('trade_in', $1, $2, 'payout_issued', $3, $4),
             ('trade_in', $1, 'payout_issued', 'closed', 'ปิดงาน Trade-in เรียบร้อยแล้ว', $4)`,
          [
            d.tradeInId,
            ti.work_status,
            creditAmount > 0
              ? `โอนเครดิตร้าน ฿${creditAmount.toLocaleString()} เข้าบัญชีลูกค้าแล้ว`
              : `โอนเงินสด ฿${Number(ti.offered_cash_price ?? 0).toLocaleString()} เรียบร้อย`,
            auth.user.id,
          ]
        );
        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `โอนสิทธิ์ Trade-in ${ti.request_number} เรียบร้อย`,
          msg:
            creditAmount > 0
              ? `เพิ่มเครดิตร้าน ฿${creditAmount.toLocaleString()} เข้าบัญชีของคุณแล้ว ใช้ซื้อสินค้าได้ทันที!`
              : `โอนเงินรับซื้อ ฿${Number(ti.offered_cash_price ?? 0).toLocaleString()} เรียบร้อยแล้ว`,
        };
      }

      // convert_to_used_stock
      if (d.action === "convert_to_used_stock") {
        if (ti.converted_product_id) {
          throw new Error("ALREADY_CONVERTED");
        }
        const grade = d.conditionGrade || tiItem?.condition_grade || "A";
        const warrantyDays = d.warrantyDays || 60;
        const costPrice = Number(ti.offered_cash_price || ti.estimated_min_value || 5000);
        const salePrice = d.salePrice || Math.round(costPrice * 1.28);
        const sku = `LC-CERT-${Date.now().toString().slice(-6)}`;
        const slug = `${(tiItem?.brand || "loop")}-${(tiItem?.model || "item")}-${Date.now().toString().slice(-4)}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");

        let catId = d.targetCategoryId;
        if (!catId) {
          const catRes = await client.query("SELECT id FROM categories ORDER BY sort_order ASC LIMIT 1");
          catId = catRes.rows[0].id;
        }

        const newProdRes = await client.query(
          `INSERT INTO products (
             category_id, sku, slug, name, name_th, brand, model,
             short_description, description, condition_type, condition_grade,
             warranty_type, warranty_days, cost_price, sale_price, compare_at_price,
             is_loop_certified, qc_passed, inspection_score, inspection_summary, test_results,
             is_featured, is_new_arrival
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'used_certified',$10,'shop',$11,$12,$13,$14,TRUE,TRUE,94,$15,$16,TRUE,TRUE)
           RETURNING id`,
          [
            catId,
            sku,
            slug,
            `${tiItem?.brand || ""} ${tiItem?.model || "Used Hardware"} (LOOP Certified Grade ${grade})`,
            `${tiItem?.brand || ""} ${tiItem?.model || "สินค้ามือสอง"} (LOOP Certified เกรด ${grade})`,
            tiItem?.brand || "LOOPCORE",
            tiItem?.model || "Trade-in Unit",
            tiItem?.specs_text || "สินค้าจากโปรแกรมเทิร์นของเก่า ผ่านการตรวจเช็กจาก LOOPCORE Lab",
            ti.inspection_notes || "ผ่านการตรวจสอบ 32 จุดโดยช่าง LOOPCORE",
            grade,
            warrantyDays,
            costPrice,
            salePrice,
            Math.round(salePrice * 1.35),
            ti.inspection_notes || "ผ่านการทดสอบ Stress Test และเช็กสภาพเกรดเรียบร้อย",
            JSON.stringify({ source_trade_in: ti.request_number, burn_in_hours: 24, passed: true }),
          ]
        );
        const newProdId = newProdRes.rows[0].id;

        const photo = Array.isArray(tiItem?.photos) && tiItem.photos[0]
          ? String(tiItem.photos[0])
          : "/images/hardware/certified-rig.jpg";
        const isActualPhoto = !photo.startsWith("/images/hardware/");

        await client.query(
          "INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order) VALUES ($1,$2,$3,TRUE,$4,1)",
          [newProdId, photo, `${tiItem?.brand || ""} ${tiItem?.model || ""}`, isActualPhoto]
        );

        await client.query(
          "INSERT INTO inventory (product_id, quantity_on_hand, low_stock_threshold, warehouse_location) VALUES ($1, 1, 1, 'BKK-CERT-LAB')",
          [newProdId]
        );

        await client.query(
          `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, balance_after, serial_number, reference_type, reference_id, notes, created_by)
           VALUES ($1, 'trade_in_intake', 1, 1, $2, 'trade_in', $3, $4, $5)`,
          [
            newProdId,
            tiItem?.serial_number || `${sku}-SN1`,
            ti.id,
            `Converted from Trade-in ${ti.request_number}`,
            auth.user.id,
          ]
        );

        await client.query(
          "UPDATE trade_ins SET converted_product_id = $1, status = 'completed', work_status = 'closed', updated_at = NOW() WHERE id = $2",
          [newProdId, d.tradeInId]
        );

        return {
          userId: ti.user_id as string,
          email: ti.user_email as string,
          ref: ti.request_number as string,
          title: `นำสินค้าจาก ${ti.request_number} เข้าคลัง LOOP Certified แล้ว`,
          msg: `SKU ${sku} วางจำหน่ายในหมวด LOOP Certified เรียบร้อย`,
        };
      }

      return null;
    });

    if (outcome) {
      await dispatchStatusChangeNotification({
        userId: outcome.userId,
        email: outcome.email,
        eventType: "trade_in",
        referenceCode: outcome.ref,
        title: outcome.title,
        message: outcome.msg,
        linkUrl: "/trade-in",
      });
    }

    await recordAuditLog({
      actor: auth.user,
      action: `TRADE_IN_${d.action.toUpperCase()}`,
      entityType: "trade_in",
      entityId: d.tradeInId,
      afterData: d,
    });

    return NextResponse.json({ message: "ดำเนินการ Trade-in สำเร็จ" });
  } catch (err) {
    if (err instanceof Error && err.message === "ALREADY_CONVERTED") {
      return NextResponse.json(
        { error: "รายการนี้ถูกนำเข้าคลังมือสองแล้ว" },
        { status: 400 }
      );
    }
    console.error("Admin trade-in PATCH error:", err);
    return NextResponse.json({ error: "อัปเดต Trade-in ไม่สำเร็จ" }, { status: 500 });
  }
}

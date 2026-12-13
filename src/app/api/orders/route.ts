import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withTransaction } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { generateCode } from "@/lib/format";
import { notifyStaffRoles, recordAuditLog } from "@/lib/audit";
import {
  calculateInstallmentSchedule,
  calculateShippingQuote,
  COD_MAX_AMOUNT,
  INSTALLMENT_MIN_AMOUNT,
} from "@/lib/checkout-rules";
import {
  evaluateCouponEligibility,
  type CouponRecord,
} from "@/lib/coupon-rules";
import { dispatchLineNotification } from "@/lib/line-notify";

const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1, "ตะกร้าสินค้าว่างเปล่า"),
  guestEmail: z.string().email("กรุณากรอกอีเมลให้ถูกต้อง").optional().nullable(),
  shippingAddress: z.object({
    recipient_name: z.string().min(2, "กรุณากรอกชื่อผู้รับ"),
    phone: z.string().min(8, "กรุณากรอกเบอร์โทรศัพท์ผู้รับ"),
    address_line: z.string().min(5, "กรุณากรอกที่อยู่จัดส่ง"),
    district: z.string().optional().default(""),
    province: z.string().optional().default(""),
    postal_code: z.string().optional().default(""),
  }),
  shippingMethod: z
    .enum(["standard", "fragile_special", "bkk_express"])
    .optional(),
  shippingType: z.enum(["standard", "express"]).optional(),
  couponCode: z.string().optional().nullable(),
  useTradeInCredit: z.boolean().optional().default(false),
  paymentMethod: z.enum([
    "bank_transfer",
    "promptpay_qr",
    "credit_card_gateway",
    "installment_0",
    "cod",
    "trade_in_credit",
  ]),
  installmentMonths: z.union([z.literal(3), z.literal(6), z.literal(10)]).optional(),
  slipImageUrl: z.string().optional().nullable(),
  transferReference: z.string().optional().default(""),
  customerNotes: z.string().optional().default(""),
  clearanceConsentAccepted: z.boolean().optional().default(false),
  clearanceConsentedAt: z.string().optional().nullable(),
  clearanceAcceptedDefects: z
    .array(
      z.object({
        productId: z.string().uuid(),
        defectSummary: z.string().optional(),
      })
    )
    .optional(),
  pdpaConsentAccepted: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  const sessionUser = await getSessionUser();

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "ข้อมูลสั่งซื้อไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (!input.pdpaConsentAccepted) {
      return NextResponse.json(
        { error: "กรุณายอมรับนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) และเงื่อนไขการขายก่อนสั่งซื้อ" },
        { status: 400 }
      );
    }

    const isGuest = !sessionUser?.customerId;
    if (isGuest && !input.guestEmail?.trim()) {
      return NextResponse.json(
        { error: "กรุณากรอกอีเมลสำหรับรับใบเสร็จและติดตามคำสั่งซื้อ (Guest Checkout)" },
        { status: 400 }
      );
    }

    const customerId = sessionUser?.customerId ?? null;

    const result = await withTransaction(async (client) => {
      let subtotal = 0;
      let totalCost = 0;
      const verifiedItems: Array<{
        productId: string;
        name: string;
        sku: string;
        conditionType: string;
        categorySlug: string;
        quantity: number;
        unitPrice: number;
        unitCost: number;
        lineTotal: number;
        warrantyDays: number;
        serialNumber: string | null;
        weightKg: number;
        fragile: boolean;
        requiresConsent: boolean;
        defectSummary: string;
        defectImageUrl: string;
      }> = [];

      for (const reqItem of input.items) {
        const prodRes = await client.query<{
          id: string;
          name_th: string;
          sku: string;
          condition_type: string;
          category_slug: string;
          sale_price: number;
          cost_price: number;
          warranty_days: number;
          is_active: boolean;
          requires_consent: boolean;
          inspection_summary: string | null;
          defect_image_url: string | null;
          shipping_meta: { weight_kg?: number; fragile?: boolean } | null;
          inventory_id: string;
          quantity_on_hand: number;
        }>(
          `SELECT p.id, p.name_th, p.sku, p.condition_type, c.slug AS category_slug,
                  p.sale_price::float8 AS sale_price,
                  p.cost_price::float8 AS cost_price,
                  p.warranty_days, p.is_active, p.requires_consent,
                  p.inspection_summary, p.shipping_meta,
                  COALESCE(
                    (SELECT pi.url FROM product_images pi
                     WHERE pi.product_id = p.id
                     ORDER BY CASE WHEN pi.url LIKE '%defect%' THEN 0 ELSE 1 END,
                              pi.is_primary DESC, pi.sort_order ASC
                     LIMIT 1),
                    '/images/hardware/defect-closeup.jpg'
                  ) AS defect_image_url,
                  inv.id AS inventory_id, inv.quantity_on_hand
           FROM products p
           JOIN categories c ON c.id = p.category_id
           JOIN inventory inv ON inv.product_id = p.id
           WHERE p.id = $1
           FOR UPDATE OF inv`,
          [reqItem.productId]
        );

        if (prodRes.rows.length === 0 || !prodRes.rows[0].is_active) {
          throw new Error(`PRODUCT_UNAVAILABLE:${reqItem.productId}`);
        }
        const prod = prodRes.rows[0];
        if ((prod.requires_consent || prod.condition_type === "clearance") && !input.clearanceConsentAccepted) {
          throw new Error("CLEARANCE_CONSENT_REQUIRED");
        }
        if (prod.quantity_on_hand < reqItem.quantity) {
          throw new Error(`INSUFFICIENT_STOCK:${prod.name_th}`);
        }

        const newBalance = prod.quantity_on_hand - reqItem.quantity;
        await client.query(
          "UPDATE inventory SET quantity_on_hand = $1, updated_at = NOW() WHERE id = $2",
          [newBalance, prod.inventory_id]
        );

        const snRes = await client.query<{ id: string; serial_number: string }>(
          `SELECT id, serial_number FROM inventory_serials
           WHERE product_id = $1 AND status = 'in_stock'
           ORDER BY created_at ASC LIMIT 1 FOR UPDATE`,
          [prod.id]
        );
        const assignedSn = snRes.rows[0]?.serial_number ?? null;
        if (snRes.rows[0]) {
          await client.query(
            "UPDATE inventory_serials SET status = 'reserved' WHERE id = $1",
            [snRes.rows[0].id]
          );
        }

        const lineTotal = prod.sale_price * reqItem.quantity;
        subtotal += lineTotal;
        totalCost += prod.cost_price * reqItem.quantity;

        verifiedItems.push({
          productId: prod.id,
          name: prod.name_th,
          sku: prod.sku,
          conditionType: prod.condition_type,
          categorySlug: prod.category_slug,
          quantity: reqItem.quantity,
          unitPrice: prod.sale_price,
          unitCost: prod.cost_price,
          lineTotal,
          warrantyDays: prod.warranty_days,
          serialNumber: assignedSn,
          weightKg: Number(prod.shipping_meta?.weight_kg ?? 1),
          fragile: Boolean(prod.shipping_meta?.fragile ?? false),
          requiresConsent: Boolean(prod.requires_consent || prod.condition_type === "clearance"),
          defectSummary:
            (prod.inspection_summary || "").trim() ||
            "สินค้า Clearance มีตำหนิภายนอกหรืออุปกรณ์ไม่ครบ (คืนสินค้าได้ภายใน 7 วัน)",
          defectImageUrl: prod.defect_image_url || "/images/hardware/defect-closeup.jpg",
        });
      }

      // 3. Load checkout policy & validate 1 coupon server-side BEFORE shipping threshold
      const policyRes = await client.query<{ value: { allow_coupon_with_installment_0?: boolean } }>(
        "SELECT value FROM settings WHERE key = 'checkout_policy'"
      );
      const allowCouponWithInstallment0 = Boolean(
        policyRes.rows[0]?.value?.allow_coupon_with_installment_0 ??
          (process.env.ALLOW_COUPON_WITH_INSTALLMENT_0 === "true")
      );

      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (input.couponCode?.trim()) {
        const code = input.couponCode.trim().toUpperCase();
        const cRes = await client.query<CouponRecord>(
          "SELECT * FROM coupons WHERE code = $1 FOR UPDATE",
          [code]
        );
        const c = cRes.rows[0];
        let customerOrderCount = 0;
        if (customerId) {
          const cntRes = await client.query<{ cnt: number }>(
            `SELECT COUNT(*)::int AS cnt FROM orders
             WHERE customer_id = $1 AND order_status NOT IN ('cancelled', 'refunded')`,
            [customerId]
          );
          customerOrderCount = cntRes.rows[0]?.cnt ?? 0;
        }

        const evalRes = evaluateCouponEligibility({
          coupon: c,
          items: verifiedItems.map((it) => ({
            productId: it.productId,
            conditionType: it.conditionType,
            categorySlug: it.categorySlug,
            lineTotal: it.lineTotal,
          })),
          customerOrderCount,
          isGuest,
          paymentMethod: input.paymentMethod,
          allowCouponWithInstallment0,
        });
        if (!evalRes.valid) {
          throw new Error(`COUPON_RULE:${evalRes.error}`);
        }
        discountAmount = evalRes.discountAmount;
        await client.query(
          "UPDATE coupons SET used_count = used_count + 1 WHERE id = $1",
          [c.id]
        );
        appliedCoupon = code;
      }

      // 4. Calculate shipping fee server-side from weight/dimensions, province & NET subtotal after coupon
      const netSubtotalAfterCoupon = Math.max(0, subtotal - discountAmount);
      const resolvedMethod =
        input.shippingMethod ??
        (input.shippingType === "express" ? "bkk_express" : "standard");
      const shippingQuote = calculateShippingQuote(
        verifiedItems.map((it) => ({
          weightKg: it.weightKg,
          fragile: it.fragile,
          categorySlug: it.categorySlug,
          quantity: it.quantity,
        })),
        netSubtotalAfterCoupon,
        input.shippingAddress.province
      );
      const chosenOption =
        shippingQuote.options.find((o) => o.id === resolvedMethod && o.available) ||
        shippingQuote.options.find((o) => o.id === shippingQuote.recommendedMethod) ||
        shippingQuote.options[0];
      const shippingFee = chosenOption.fee;

      // 5. Apply Trade-in Credit (members only)
      let creditUsed = 0;
      if (customerId && (input.useTradeInCredit || input.paymentMethod === "trade_in_credit")) {
        const custRes = await client.query<{ trade_in_credit: number }>(
          "SELECT trade_in_credit::float8 AS trade_in_credit FROM customers WHERE id = $1 FOR UPDATE",
          [customerId]
        );
        const availableCredit = Number(custRes.rows[0]?.trade_in_credit ?? 0);
        const payableBeforeCredit = Math.max(0, subtotal + shippingFee - discountAmount);
        creditUsed = Math.min(availableCredit, payableBeforeCredit);
        if (creditUsed > 0) {
          await client.query(
            "UPDATE customers SET trade_in_credit = trade_in_credit - $1, updated_at = NOW() WHERE id = $2",
            [creditUsed, customerId]
          );
        }
      }

      const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount - creditUsed);

      if (input.paymentMethod === "cod" && totalAmount > COD_MAX_AMOUNT) {
        throw new Error("COD_LIMIT_EXCEEDED");
      }
      if (input.paymentMethod === "installment_0" && totalAmount < INSTALLMENT_MIN_AMOUNT) {
        throw new Error("INSTALLMENT_MIN_NOT_MET");
      }

      const effectivePaymentMethod =
        totalAmount === 0 ? "trade_in_credit" : input.paymentMethod;

      const isPaidImmediate =
        totalAmount === 0 ||
        effectivePaymentMethod === "credit_card_gateway" ||
        effectivePaymentMethod === "installment_0";
      const hasSlip = Boolean(input.slipImageUrl || input.transferReference);

      const orderStatus = isPaidImmediate
        ? "confirmed"
        : effectivePaymentMethod === "cod"
          ? "confirmed"
          : hasSlip
            ? "payment_review"
            : "pending_payment";

      const paymentStatus = isPaidImmediate
        ? "paid"
        : hasSlip
          ? "pending_verification"
          : "unpaid";

      const orderNumber = generateCode("LC");
      const guestAccessToken = isGuest ? crypto.randomBytes(24).toString("hex") : null;

      const clearanceItems = verifiedItems.filter((it) => it.requiresConsent);
      const hasClearanceOrder = clearanceItems.length > 0;
      const parsedClearanceTime =
        input.clearanceConsentedAt && !Number.isNaN(Date.parse(input.clearanceConsentedAt))
          ? new Date(input.clearanceConsentedAt)
          : new Date();
      const clearanceConsentedAt = hasClearanceOrder ? parsedClearanceTime : null;
      const acceptedAtIso = clearanceConsentedAt ? clearanceConsentedAt.toISOString() : null;
      const clearanceAcceptedDefects = hasClearanceOrder
        ? clearanceItems.map((it) => ({
            product_id: it.productId,
            sku: it.sku,
            name_th: it.name,
            quantity: it.quantity,
            defect_summary: it.defectSummary,
            defect_image_url: it.defectImageUrl,
            accepted_at: acceptedAtIso,
          }))
        : [];

      const orderRes = await client.query(
        `INSERT INTO orders (
           order_number, customer_id, is_guest, guest_email, guest_phone, guest_access_token,
           shipping_address_snapshot, shipping_method, pdpa_consent_accepted,
           clearance_consent_accepted, clearance_consented_at, clearance_accepted_defects,
           subtotal, shipping_fee, discount_amount, coupon_code,
           trade_in_credit_used, total_amount, total_cost,
           order_status, payment_status, customer_notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
         RETURNING *`,
        [
          orderNumber,
          customerId,
          isGuest,
          isGuest ? input.guestEmail?.trim().toLowerCase() : null,
          isGuest ? input.shippingAddress.phone : null,
          guestAccessToken,
          JSON.stringify(input.shippingAddress),
          chosenOption.id,
          input.pdpaConsentAccepted,
          hasClearanceOrder ? input.clearanceConsentAccepted : false,
          clearanceConsentedAt,
          JSON.stringify(clearanceAcceptedDefects),
          subtotal,
          shippingFee,
          discountAmount,
          appliedCoupon,
          creditUsed,
          totalAmount,
          totalCost,
          orderStatus,
          paymentStatus,
          input.customerNotes,
        ]
      );
      const order = orderRes.rows[0];

      for (const item of verifiedItems) {
        const oiRes = await client.query<{ id: string }>(
          `INSERT INTO order_items (
             order_id, product_id, product_name_snapshot, sku_snapshot,
             condition_type, quantity, unit_price, unit_cost, line_total,
             warranty_days, serial_number
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
          [
            order.id,
            item.productId,
            item.name,
            item.sku,
            item.conditionType,
            item.quantity,
            item.unitPrice,
            item.unitCost,
            item.lineTotal,
            item.warrantyDays,
            item.serialNumber,
          ]
        );

        const invAfterRes = await client.query<{ quantity_on_hand: number }>(
          "SELECT quantity_on_hand FROM inventory WHERE product_id = $1",
          [item.productId]
        );

        await client.query(
          `INSERT INTO inventory_transactions (
             product_id, transaction_type, quantity_change, balance_after,
             serial_number, reference_type, reference_id, notes, created_by
           ) VALUES ($1, 'sale_out', $2, $3, $4, 'order', $5, $6, $7)`,
          [
            item.productId,
            -item.quantity,
            invAfterRes.rows[0].quantity_on_hand,
            item.serialNumber,
            order.id,
            `Order ${orderNumber}`,
            sessionUser?.id ?? null,
          ]
        );

        if (isPaidImmediate && customerId && item.warrantyDays > 0) {
          await client.query(
            `INSERT INTO warranties (
               warranty_code, product_id, order_item_id, customer_id,
               serial_number, warranty_days, expires_at
             ) VALUES ($1,$2,$3,$4,$5,$6, NOW() + make_interval(days => $6::int))`,
            [
              `WRN-${orderNumber}-${item.sku.slice(-4)}`,
              item.productId,
              oiRes.rows[0].id,
              customerId,
              item.serialNumber,
              item.warrantyDays,
            ]
          );
        }
      }

      await client.query(
        `INSERT INTO payments (
           order_id, payment_method, amount, slip_image_url, transfer_reference,
           paid_at, status, gateway_payload
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          order.id,
          effectivePaymentMethod,
          totalAmount,
          totalAmount > 0 ? input.slipImageUrl ?? null : null,
          totalAmount > 0
            ? input.transferReference || (isPaidImmediate ? `GW-${orderNumber}` : null)
            : `ZERO-${orderNumber}`,
          hasSlip || isPaidImmediate ? new Date() : null,
          isPaidImmediate ? "verified" : "pending",
          JSON.stringify({
            gatewayReady: true,
            channel: effectivePaymentMethod,
            installmentMonths: input.installmentMonths ?? null,
            installmentSchedule:
              effectivePaymentMethod === "installment_0"
                ? calculateInstallmentSchedule(totalAmount, input.installmentMonths ?? 6)
                : null,
            creditApplied: creditUsed,
          }),
        ]
      );

      await client.query(
        `INSERT INTO shipments (order_id, carrier, status)
         VALUES ($1, $2, 'pending')`,
        [
          order.id,
          chosenOption.id === "bkk_express"
            ? "LOOPCORE Express"
            : chosenOption.id === "fragile_special"
              ? "LOOPCORE Fragile Cargo"
              : "Kerry Express",
        ]
      );

      let earnedPoints = 0;
      if (customerId && sessionUser) {
        earnedPoints = Math.floor(totalAmount / 100);
        await client.query(
          `UPDATE customers
           SET points = points + $1,
               total_spent = total_spent + $2,
               tier = CASE
                 WHEN total_spent + $2 >= 100000 THEN 'Platinum'
                 WHEN total_spent + $2 >= 40000 THEN 'Gold'
                 WHEN total_spent + $2 >= 15000 THEN 'Silver'
                 ELSE tier
               END,
               updated_at = NOW()
           WHERE id = $3`,
          [earnedPoints, totalAmount, customerId]
        );

        await client.query(
          `INSERT INTO notifications (user_id, title, message, type, link_url)
           VALUES ($1, $2, $3, 'order', '/account')`,
          [
            sessionUser.id,
            `สร้างคำสั่งซื้อ ${orderNumber} สำเร็จ`,
            `ยอดสุทธิ ฿${totalAmount.toLocaleString()} สถานะ: ${orderStatus} (รับ ${earnedPoints} LOOP Points)`,
          ]
        );
      }

      return { order, earnedPoints, guestAccessToken };
    });

    await notifyStaffRoles(
      ["super_admin", "admin", "sales", "warehouse"],
      `คำสั่งซื้อใหม่ ${result.order.order_number}`,
      `${isGuest ? `Guest (${input.shippingAddress.recipient_name})` : sessionUser?.fullName} สั่งซื้อยอด ฿${Number(result.order.total_amount).toLocaleString()}`,
      "order",
      "/admin/orders"
    );

    if (sessionUser) {
      await dispatchLineNotification({
        userId: sessionUser.id,
        eventType: "order",
        referenceCode: result.order.order_number,
        message: `LOOPCORE: ยืนยันคำสั่งซื้อ ${result.order.order_number} ยอดสุทธิ ฿${Number(result.order.total_amount).toLocaleString()} เรียบร้อยแล้ว`,
      });

      await recordAuditLog({
        actor: sessionUser,
        action: "ORDER_CREATED",
        entityType: "order",
        entityId: result.order.id,
        afterData: {
          orderNumber: result.order.order_number,
          total: result.order.total_amount,
        },
      });
    }

    return NextResponse.json({
      order: result.order,
      earnedPoints: result.earnedPoints,
      guestAccessToken: result.guestAccessToken,
      message: "สร้างคำสั่งซื้อสำเร็จ!",
    });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.startsWith("INSUFFICIENT_STOCK:")) {
        return NextResponse.json(
          { error: `สต็อกไม่เพียงพอสำหรับ: ${err.message.split(":")[1]}` },
          { status: 400 }
        );
      }
      if (err.message === "CLEARANCE_CONSENT_REQUIRED") {
        return NextResponse.json(
          { error: "กรุณายืนยันรับทราบเงื่อนไขสินค้า Clearance (ไม่มีประกันร้าน คืนสินค้าได้ใน 7 วัน) ก่อนชำระเงิน" },
          { status: 400 }
        );
      }
      if (err.message === "COD_LIMIT_EXCEEDED") {
        return NextResponse.json(
          { error: `เก็บเงินปลายทาง (COD) รองรับยอดสุทธิไม่เกิน ฿${COD_MAX_AMOUNT.toLocaleString()} กรุณาเลือก PromptPay QR หรือบัตรเครดิต` },
          { status: 400 }
        );
      }
      if (err.message === "INSTALLMENT_MIN_NOT_MET") {
        return NextResponse.json(
          { error: `ผ่อน 0% ต้องมียอดชำระขั้นต่ำ ฿${INSTALLMENT_MIN_AMOUNT.toLocaleString()}` },
          { status: 400 }
        );
      }
      if (err.message.startsWith("COUPON_RULE:")) {
        return NextResponse.json(
          { error: err.message.replace("COUPON_RULE:", "") },
          { status: 400 }
        );
      }
    }
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างคำสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง" },
      { status: 500 }
    );
  }
}

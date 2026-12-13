export interface CouponRulesMeta {
  new_member_only?: boolean;
  exclude_new_categories?: string[];
  only_condition_types?: string[];
  condition_label_th?: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discount_type: "percentage" | "fixed";
  discount_value: number | string;
  min_order_amount: number | string;
  max_discount_amount: number | string | null;
  usage_limit: number;
  used_count: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  rules?: CouponRulesMeta | null;
}

export interface CouponCartItem {
  productId: string;
  conditionType: string;
  categorySlug: string;
  lineTotal: number;
}

export type CouponEvaluationResult =
  | {
      valid: true;
      code: string;
      description: string;
      conditionLabel: string;
      discountAmount: number;
      eligibleSubtotal: number;
      excludedCount: number;
      expiresAt: string;
    }
  | {
      valid: false;
      error: string;
    };

export function evaluateCouponEligibility(params: {
  coupon: CouponRecord | null | undefined;
  items: CouponCartItem[];
  fallbackSubtotal?: number;
  customerOrderCount: number;
  isGuest: boolean;
  paymentMethod?: string | null;
  allowCouponWithInstallment0?: boolean;
}): CouponEvaluationResult {
  const {
    coupon,
    items,
    fallbackSubtotal = 0,
    customerOrderCount,
    isGuest,
    paymentMethod,
    allowCouponWithInstallment0 = false,
  } = params;

  if (!allowCouponWithInstallment0 && paymentMethod === "installment_0") {
    return {
      valid: false,
      error: "ไม่สามารถใช้คูปองส่วนลดร่วมกับการผ่อนชำระ 0% ได้",
    };
  }

  if (!coupon || !coupon.is_active) {
    return { valid: false, error: "ไม่พบคูปองส่วนลดนี้ หรือคูปองถูกปิดใช้งาน" };
  }

  const now = Date.now();
  if (
    now < new Date(coupon.starts_at).getTime() ||
    now > new Date(coupon.ends_at).getTime()
  ) {
    return { valid: false, error: "คูปองนี้หมดอายุแล้ว" };
  }

  if (coupon.used_count >= coupon.usage_limit) {
    return { valid: false, error: "คูปองนี้ถูกใช้งานครบสิทธิ์แล้ว" };
  }

  const totalSubtotal =
    items.length > 0
      ? items.reduce((sum, it) => sum + Number(it.lineTotal || 0), 0)
      : Number(fallbackSubtotal || 0);

  const minAmount = Number(coupon.min_order_amount || 0);
  if (totalSubtotal < minAmount) {
    return {
      valid: false,
      error: `ยอดสั่งซื้อขั้นต่ำสำหรับคูปอง ${coupon.code} คือ ฿${minAmount.toLocaleString()}`,
    };
  }

  const rules = (coupon.rules || {}) as CouponRulesMeta;

  if (rules.new_member_only) {
    if (isGuest) {
      return {
        valid: false,
        error: `คูปอง ${coupon.code} สำหรับสมาชิกใหม่เท่านั้น กรุณาเข้าสู่ระบบหรือสมัครสมาชิกก่อนใช้`,
      };
    }
    if (customerOrderCount > 0) {
      return {
        valid: false,
        error: `คูปอง ${coupon.code} ใช้ได้เฉพาะคำสั่งซื้อแรกของสมาชิกใหม่เท่านั้น`,
      };
    }
  }

  let eligibleSubtotal = totalSubtotal;
  let excludedCount = 0;

  if (items.length > 0) {
    let eligibleItems = [...items];

    if (Array.isArray(rules.only_condition_types) && rules.only_condition_types.length > 0) {
      const allowed = new Set(rules.only_condition_types);
      const nextItems = eligibleItems.filter((it) => allowed.has(it.conditionType));
      excludedCount += eligibleItems.length - nextItems.length;
      eligibleItems = nextItems;

      if (eligibleItems.length === 0) {
        return {
          valid: false,
          error: `คูปอง ${coupon.code} ใช้ได้เฉพาะสินค้ามือสอง LOOP Certified เท่านั้น`,
        };
      }
    }

    if (Array.isArray(rules.exclude_new_categories) && rules.exclude_new_categories.length > 0) {
      const excludedCats = new Set(rules.exclude_new_categories);
      const nextItems = eligibleItems.filter(
        (it) => !(it.conditionType === "new" && excludedCats.has(it.categorySlug))
      );
      excludedCount += eligibleItems.length - nextItems.length;
      eligibleItems = nextItems;

      if (eligibleItems.length === 0) {
        return {
          valid: false,
          error: `คูปอง ${coupon.code} ไม่ร่วมรายการกับ CPU หรือ GPU มือหนึ่ง กรุณาเลือกสินค้าอื่นร่วมด้วย`,
        };
      }
    }

    eligibleSubtotal = eligibleItems.reduce((sum, it) => sum + Number(it.lineTotal || 0), 0);
  }

  let discountAmount = 0;
  const val = Number(coupon.discount_value || 0);
  if (coupon.discount_type === "percentage") {
    discountAmount = Math.round((eligibleSubtotal * val) / 100);
    if (coupon.max_discount_amount != null) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount_amount));
    }
  } else {
    discountAmount = Math.min(eligibleSubtotal, val);
  }

  return {
    valid: true,
    code: coupon.code,
    description: coupon.description,
    conditionLabel: rules.condition_label_th || coupon.description,
    discountAmount,
    eligibleSubtotal,
    excludedCount,
    expiresAt: coupon.ends_at,
  };
}

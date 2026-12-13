export const COD_MAX_AMOUNT = 10000;
export const INSTALLMENT_MIN_AMOUNT = 3000;

export const SHIPPING_BASE_INCLUDED_KG = 3;
export const STANDARD_BASE_FEE = 120;
export const FRAGILE_BASE_FEE = 180;
export const EXTRA_WEIGHT_FEE_PER_KG = 25;
export const FREE_SHIPPING_THRESHOLD = 3000;
export const FRAGILE_FREE_SHIPPING_THRESHOLD = 15000;
export const BKK_EXPRESS_FEE = 250;
export const BKK_EXPRESS_MAX_WEIGHT_KG = 15;
export const MANDATORY_FRAGILE_CATEGORIES = ["gpu", "monitor", "gaming-pc"] as const;

export const BKK_EXPRESS_PROVINCES = [
  "กรุงเทพมหานคร",
  "นนทบุรี",
  "ปทุมธานี",
  "สมุทรปราการ",
];

export type InstallmentMonths = 3 | 6 | 10;

export interface InstallmentSchedule {
  months: number;
  totalSatang: number;
  totalThb: number;
  regularSatang: number;
  regularThb: number;
  finalSatang: number;
  finalThb: number;
  scheduleSatang: number[];
  scheduleThb: number[];
}

/**
 * Calculates a satang-exact 0% installment schedule:
 * - Installments 1..(n-1) are floored to integer satang.
 * - Final installment absorbs the exact remainder so the sum equals totalSatang.
 */
export function calculateInstallmentSchedule(
  grandTotalThb: number,
  months: number
): InstallmentSchedule {
  const safeMonths = Math.max(1, Math.floor(Number(months) || 1));
  const totalSatang = Math.round(Math.max(0, Number(grandTotalThb || 0)) * 100);
  const regularSatang = Math.floor(totalSatang / safeMonths);
  const finalSatang = totalSatang - regularSatang * (safeMonths - 1);
  const scheduleSatang = Array.from({ length: safeMonths }, (_, idx) =>
    idx === safeMonths - 1 ? finalSatang : regularSatang
  );

  return {
    months: safeMonths,
    totalSatang,
    totalThb: totalSatang / 100,
    regularSatang,
    regularThb: regularSatang / 100,
    finalSatang,
    finalThb: finalSatang / 100,
    scheduleSatang,
    scheduleThb: scheduleSatang.map((s) => s / 100),
  };
}

export function formatSatangThb(satang: number): string {
  const value = Math.round(Number(satang || 0)) / 100;
  const hasDecimals = Math.round(Number(satang || 0)) % 100 !== 0;
  return `฿${value.toLocaleString("th-TH", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInstallmentDisplayTh(schedule: InstallmentSchedule): string {
  if (schedule.finalSatang !== schedule.regularSatang) {
    return `งวดละ ${formatSatangThb(schedule.regularSatang)} (งวดสุดท้าย ${formatSatangThb(schedule.finalSatang)})`;
  }
  return `งวดละ ${formatSatangThb(schedule.regularSatang)}`;
}

export type ShippingMethodId = "standard" | "fragile_special" | "bkk_express";

export interface ShippingQuoteItem {
  weightKg: number;
  fragile: boolean;
  categorySlug?: string | null;
  quantity: number;
}

export interface ShippingOptionQuote {
  id: ShippingMethodId;
  labelTh: string;
  labelEn: string;
  descriptionTh: string;
  fee: number;
  available: boolean;
  recommended: boolean;
}

export interface ShippingQuoteResult {
  totalWeightKg: number;
  hasHeavyOrFragile: boolean;
  requiresFragile: boolean;
  netSubtotalAfterCoupon: number;
  bkkMaxWeightKg: number;
  recommendedMethod: ShippingMethodId;
  options: ShippingOptionQuote[];
}

export function calculateShippingQuote(
  items: ShippingQuoteItem[],
  netSubtotalAfterCoupon: number,
  province: string
): ShippingQuoteResult {
  let totalWeightKg = 0;
  let requiresFragile = false;
  let hasHeavyOrFragile = false;

  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const w = Number(item.weightKg || 1);
    totalWeightKg += w * qty;
    const slug = item.categorySlug || "";
    if ((MANDATORY_FRAGILE_CATEGORIES as readonly string[]).includes(slug)) {
      requiresFragile = true;
      hasHeavyOrFragile = true;
    }
    if (Boolean(item.fragile) || slug === "computer-case") {
      hasHeavyOrFragile = true;
    }
  }

  totalWeightKg = Math.round(totalWeightKg * 100) / 100;
  if (totalWeightKg >= 5) {
    hasHeavyOrFragile = true;
  }

  const netSubtotal = Math.max(0, Number(netSubtotalAfterCoupon || 0));
  const extraKg = Math.max(0, Math.ceil(totalWeightKg - SHIPPING_BASE_INCLUDED_KG));

  const standardAvailable = !requiresFragile;
  const standardFee =
    netSubtotal <= 0
      ? 0
      : netSubtotal >= FREE_SHIPPING_THRESHOLD && !hasHeavyOrFragile
        ? 0
        : STANDARD_BASE_FEE + extraKg * EXTRA_WEIGHT_FEE_PER_KG;

  const fragileFee =
    netSubtotal <= 0
      ? 0
      : netSubtotal >= FRAGILE_FREE_SHIPPING_THRESHOLD
        ? 0
        : FRAGILE_BASE_FEE + extraKg * EXTRA_WEIGHT_FEE_PER_KG;

  const isBkkMetro = BKK_EXPRESS_PROVINCES.includes((province || "").trim());
  const withinBkkWeight = totalWeightKg <= BKK_EXPRESS_MAX_WEIGHT_KG;
  const bkkAvailable = isBkkMetro && withinBkkWeight;

  const recommendedMethod: ShippingMethodId = hasHeavyOrFragile
    ? "fragile_special"
    : "standard";

  const standardDescTh = !standardAvailable
    ? "บังคับใช้ขนส่งพิเศษกันกระแทกสำหรับหมวด GPU, จอมอนิเตอร์ และคอมประกอบ"
    : standardFee === 0
      ? "จัดส่งฟรีทั่วประเทศ (คิดจากยอดหลังหักคูปองครบ ฿3,000)"
      : `คำนวณตามน้ำหนักรวม ${totalWeightKg.toFixed(1)} กก. (ส่งฟรีเมื่อยอดหลังหักคูปองครบ ฿3,000)`;

  const fragileDescTh =
    fragileFee === 0
      ? "จัดส่งพิเศษกันกระแทกฟรี (คิดจากยอดหลังหักคูปองครบ ฿15,000)"
      : `คำนวณตามน้ำหนักรวม ${totalWeightKg.toFixed(1)} กก. (ฐาน ฿180 + ฿25/กก. ส่วนเกิน 3 กก. • ส่งฟรีเมื่อยอดหลังหักคูปองครบ ฿15,000)`;

  const bkkDescTh = !withinBkkWeight
    ? !isBkkMetro
      ? `ไม่สามารถเลือกได้: รองรับเฉพาะ กทม./ปริมณฑล และน้ำหนักรวม ${totalWeightKg.toFixed(1)} กก. เกินพิกัดสูงสุด ${BKK_EXPRESS_MAX_WEIGHT_KG} กก.`
      : `ไม่สามารถเลือกได้: น้ำหนักรวม ${totalWeightKg.toFixed(1)} กก. เกินพิกัดส่งด่วนสูงสุด ${BKK_EXPRESS_MAX_WEIGHT_KG} กก.`
    : !isBkkMetro
      ? "ไม่สามารถเลือกได้: รองรับเฉพาะกรุงเทพฯ นนทบุรี ปทุมธานี และสมุทรปราการ (น้ำหนักสูงสุด 15 กก.)"
      : "แมสเซนเจอร์ส่งถึงมือภายในวัน (กทม./ปริมณฑล • น้ำหนักไม่เกิน 15 กก.)";

  return {
    totalWeightKg,
    hasHeavyOrFragile,
    requiresFragile,
    netSubtotalAfterCoupon: netSubtotal,
    bkkMaxWeightKg: BKK_EXPRESS_MAX_WEIGHT_KG,
    recommendedMethod,
    options: [
      {
        id: "standard",
        labelTh: "พัสดุมาตรฐาน (Kerry / Flash)",
        labelEn: "Standard Courier",
        descriptionTh: standardDescTh,
        fee: standardFee,
        available: standardAvailable,
        recommended: recommendedMethod === "standard",
      },
      {
        id: "fragile_special",
        labelTh: "ขนส่งพิเศษกันกระแทก (GPU / จอ / คอมประกอบ / เคส)",
        labelEn: "Heavy & Fragile Protection",
        descriptionTh: fragileDescTh,
        fee: fragileFee,
        available: true,
        recommended: recommendedMethod === "fragile_special",
      },
      {
        id: "bkk_express",
        labelTh: "ส่งด่วนวันเดียว (กรุงเทพฯ และปริมณฑล)",
        labelEn: "Same-Day Bangkok Express",
        descriptionTh: bkkDescTh,
        fee: BKK_EXPRESS_FEE,
        available: bkkAvailable,
        recommended: false,
      },
    ],
  };
}

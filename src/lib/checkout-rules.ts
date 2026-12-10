export const COD_MAX_AMOUNT = 10000;
export const INSTALLMENT_MIN_AMOUNT = 3000;
export const FREE_SHIPPING_THRESHOLD = 3000;

export const BKK_EXPRESS_PROVINCES = [
  "กรุงเทพมหานคร",
  "นนทบุรี",
  "ปทุมธานี",
  "สมุทรปราการ",
];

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
  recommendedMethod: ShippingMethodId;
  options: ShippingOptionQuote[];
}

export function calculateShippingQuote(
  items: ShippingQuoteItem[],
  subtotal: number,
  province: string
): ShippingQuoteResult {
  let totalWeightKg = 0;
  let hasHeavyCategory = false;

  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const w = Number(item.weightKg || 1);
    totalWeightKg += w * qty;
    if (
      item.categorySlug === "gaming-pc" ||
      item.categorySlug === "monitor" ||
      item.categorySlug === "computer-case"
    ) {
      hasHeavyCategory = true;
    }
  }

  totalWeightKg = Math.round(totalWeightKg * 100) / 100;
  const hasHeavyOrFragile = hasHeavyCategory || totalWeightKg >= 5;

  const extraKg = Math.max(0, Math.ceil(totalWeightKg - 3));
  const standardFee =
    subtotal <= 0
      ? 0
      : subtotal >= FREE_SHIPPING_THRESHOLD && !hasHeavyOrFragile
        ? 0
        : 120 + extraKg * 25;

  const fragileFee = subtotal <= 0 ? 0 : subtotal >= 15000 ? 0 : 180;
  const isBkkMetro = BKK_EXPRESS_PROVINCES.includes((province || "").trim());

  const recommendedMethod: ShippingMethodId = hasHeavyOrFragile
    ? "fragile_special"
    : "standard";

  return {
    totalWeightKg,
    hasHeavyOrFragile,
    recommendedMethod,
    options: [
      {
        id: "standard",
        labelTh: "พัสดุมาตรฐาน (Kerry / Flash)",
        labelEn: "Standard Courier",
        descriptionTh:
          standardFee === 0
            ? "จัดส่งฟรีทั่วประเทศ (ครบ ฿3,000)"
            : `คำนวณตามน้ำหนักรวม ${totalWeightKg.toFixed(1)} กก.`,
        fee: standardFee,
        available: true,
        recommended: recommendedMethod === "standard",
      },
      {
        id: "fragile_special",
        labelTh: "ขนส่งพิเศษกันกระแทก (คอมประกอบ / จอ / เคส)",
        labelEn: "Heavy & Fragile Protection",
        descriptionTh: hasHeavyOrFragile
          ? "แนะนำสำหรับคอมเซ็ต จอภาพ หรือน้ำหนักรวม >= 5 กก."
          : "แพ็กโฟมกันกระแทกพิเศษ 2 ชั้น (ฟรีเมื่อครบ ฿15,000)",
        fee: fragileFee,
        available: true,
        recommended: recommendedMethod === "fragile_special",
      },
      {
        id: "bkk_express",
        labelTh: "ส่งด่วนวันเดียว (กรุงเทพฯ และปริมณฑล)",
        labelEn: "Same-Day Bangkok Express",
        descriptionTh: isBkkMetro
          ? "แมสเซนเจอร์ส่งถึงมือภายในวัน (กรุงเทพฯ/นนทบุรี/ปทุมฯ/สมุทรปราการ)"
          : "รองรับเฉพาะกรุงเทพฯ นนทบุรี ปทุมธานี และสมุทรปราการ",
        fee: 250,
        available: isBkkMetro,
        recommended: false,
      },
    ],
  };
}

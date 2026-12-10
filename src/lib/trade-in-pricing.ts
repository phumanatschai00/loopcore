export type TradeInCondition = "excellent" | "good" | "fair" | "needs_repair";

export interface TradeInCatalogItem {
  id: number;
  category: string;
  brand: string;
  model: string;
  base_buyback_price: number;
  credit_bonus_percent: number;
}

export const TRADE_IN_CONDITION_RULES: Record<
  TradeInCondition,
  { labelTh: string; labelEn: string; multiplier: number }
> = {
  excellent: {
    labelTh: "ดีเยี่ยม เหมือนใหม่ (95–100%)",
    labelEn: "Excellent / Mint (95–100%)",
    multiplier: 1.0,
  },
  good: {
    labelTh: "สภาพดี มีรอยใช้งานเล็กน้อย (85–94%)",
    labelEn: "Good / Light Wear (85–94%)",
    multiplier: 0.85,
  },
  fair: {
    labelTh: "ใช้งานได้ปกติ มีตำหนิชัดเจน (75–84%)",
    labelEn: "Fair / Visible Wear (75–84%)",
    multiplier: 0.65,
  },
  needs_repair: {
    labelTh: "มีอาการเสีย / ต้องตรวจซ่อมเพิ่มเติม",
    labelEn: "Needs Repair / Inspection",
    multiplier: 0.4,
  },
};

export interface TradeInEstimateResult {
  estimatedMin: number;
  estimatedMax: number;
  bonusPercent: number;
  creditMin: number;
  creditMax: number;
}

/**
 * Computes instant estimated buyback range from base price * condition multiplier + box/receipt bonuses.
 * Final payout is always confirmed after LOOPCORE Lab physical inspection.
 */
export function calculateTradeInEstimate(input: {
  baseBuybackPrice: number;
  conditionRating: TradeInCondition;
  hasBox?: boolean;
  hasReceipt?: boolean;
  bonusPercent?: number;
}): TradeInEstimateResult {
  const base = Math.max(0, Number(input.baseBuybackPrice || 0));
  const mult = TRADE_IN_CONDITION_RULES[input.conditionRating]?.multiplier ?? 0.8;
  const accessoryMult = (input.hasBox ? 1.05 : 1) * (input.hasReceipt ? 1.03 : 1);
  const center = base * mult * accessoryMult;

  const estimatedMin = Math.max(200, Math.round((center * 0.9) / 100) * 100);
  const estimatedMax = Math.max(estimatedMin, Math.round((center * 1.1) / 100) * 100);
  const bonusPercent = Math.min(20, Math.max(0, Number(input.bonusPercent ?? 10)));

  return {
    estimatedMin,
    estimatedMax,
    bonusPercent,
    creditMin: Math.round(estimatedMin * (1 + bonusPercent / 100)),
    creditMax: Math.round(estimatedMax * (1 + bonusPercent / 100)),
  };
}

export function normalizeThaiNationalId(raw: string): string {
  return String(raw || "").replace(/\D/g, "");
}

/**
 * Validates a 13-digit Thai National ID using the official mod-11 check digit algorithm.
 */
export function validateThaiNationalId(raw: string): boolean {
  const digits = normalizeThaiNationalId(raw);
  if (digits.length !== 13) return false;
  if (/^(\d)\1{12}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (13 - i);
  }
  const checkDigit = (11 - (sum % 11)) % 10;
  return checkDigit === Number(digits[12]);
}

export function maskThaiNationalId(raw: string): string {
  const digits = normalizeThaiNationalId(raw);
  if (digits.length !== 13) return "X-XXXX-XXXXX-XX-X";
  return `${digits[0]}-XXXX-XXXXX-X${digits[11]}-${digits[12]}`;
}

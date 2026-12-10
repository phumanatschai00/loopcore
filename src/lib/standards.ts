export type ProductCondition = "new" | "used_certified" | "clearance";
export type CanonicalCondition = "new" | "certified" | "clearance";
export type ProductGrade = "A" | "B" | "C" | "Clearance";
export type WarrantyType = "official" | "shop" | "none";

export const TERMINOLOGY = {
  certified: {
    th: "LOOP Certified (มือสอง)",
    en: "LOOP Certified",
  },
  newProduct: {
    th: "สินค้าใหม่",
    en: "New",
  },
  pcBuilder: {
    th: "จัดสเปกคอม",
    en: "PC Builder",
  },
  tradeIn: {
    th: "เทิร์นของเก่า",
    en: "Trade-in",
  },
  serviceAndTracking: {
    th: "ซ่อม & ติดตามสถานะ",
    en: "Service & Tracking",
  },
  points: {
    th: "LOOP Points",
    en: "LOOP Points",
  },
  clearance: {
    th: "Clearance",
    en: "Clearance",
  },
} as const;

export interface GradeStandardSpec {
  grade: ProductGrade;
  labelTh: string;
  shortLabelTh: string;
  conditionRange: string;
  warrantyDays: number;
  warrantyType: WarrantyType;
  returnDays: number;
  inspectionNoteTh: string;
  requiresConsent: boolean;
  colorVar: string;
}

export const GRADE_STANDARDS: Record<ProductGrade, GradeStandardSpec> = {
  A: {
    grade: "A",
    labelTh: "LOOP Certified • เกรด A",
    shortLabelTh: "เกรด A",
    conditionRange: "95–100%",
    warrantyDays: 90,
    warrantyType: "shop",
    returnDays: 7,
    inspectionNoteTh: "ตรวจ Lab 32 จุด + Burn-in 24 ชม.",
    requiresConsent: false,
    colorVar: "var(--grade-a)",
  },
  B: {
    grade: "B",
    labelTh: "LOOP Certified • เกรด B",
    shortLabelTh: "เกรด B",
    conditionRange: "85–94%",
    warrantyDays: 60,
    warrantyType: "shop",
    returnDays: 7,
    inspectionNoteTh: "ตรวจ Lab 32 จุด + Burn-in 24 ชม.",
    requiresConsent: false,
    colorVar: "var(--grade-b)",
  },
  C: {
    grade: "C",
    labelTh: "LOOP Certified • เกรด C",
    shortLabelTh: "เกรด C",
    conditionRange: "75–84%",
    warrantyDays: 30,
    warrantyType: "shop",
    returnDays: 7,
    inspectionNoteTh: "ตรวจ Lab 32 จุด + Burn-in 24 ชม.",
    requiresConsent: false,
    colorVar: "var(--grade-c)",
  },
  Clearance: {
    grade: "Clearance",
    labelTh: "Clearance • สภาพตามจริง",
    shortLabelTh: "Clearance",
    conditionRange: "<75% หรืออุปกรณ์ไม่ครบ",
    warrantyDays: 0,
    warrantyType: "none",
    returnDays: 7,
    inspectionNoteTh: "ไม่มีประกันร้าน • คืนสินค้าได้ใน 7 วัน",
    requiresConsent: true,
    colorVar: "var(--clearance)",
  },
};

export interface StoreContactConfig {
  brand: string;
  tagline_th: string;
  tagline_en: string;
  phone: string;
  line: string;
  email: string;
  address: string;
  hours: string;
  is_placeholder: boolean;
  dbd_registered: boolean;
}

export const STORE_CONTACT_DEFAULTS: StoreContactConfig = {
  brand: "LOOPCORE",
  tagline_th: "อัปเกรดได้ ไม่ต้องทิ้ง",
  tagline_en: "Upgrade the Loop",
  phone: "รออัปเดตเบอร์โทรศัพท์ร้าน",
  line: "@loopcore",
  email: "support@loopcore.th",
  address: "อยู่ระหว่างอัปเดตที่อยู่หน้าร้าน (ติดต่อนัดหมายผ่าน LINE @loopcore)",
  hours: "ทุกวัน 10:30 - 20:30 น.",
  is_placeholder: true,
  dbd_registered: false,
};

export interface PaymentAccountConfig {
  bank_name: string;
  account_name: string;
  account_number: string;
  promptpay_id: string;
  is_configured: boolean;
  gateway_ready: boolean;
}

export const PAYMENT_ACCOUNT_DEFAULTS: PaymentAccountConfig = {
  bank_name: "รอตั้งค่าธนาคารใน Admin Settings",
  account_name: "รอตั้งค่าชื่อบัญชีร้าน",
  account_number: "",
  promptpay_id: "",
  is_configured: false,
  gateway_ready: false,
};

export function normalizeCondition(conditionType: string | null | undefined): CanonicalCondition {
  if (conditionType === "clearance") return "clearance";
  if (conditionType === "used_certified" || conditionType === "certified") return "certified";
  return "new";
}

export function formatGradeBadge(
  conditionType: string | null | undefined,
  grade?: string | null
): string {
  const canonical = normalizeCondition(conditionType);
  if (canonical === "clearance" || grade === "Clearance") {
    return TERMINOLOGY.clearance.th;
  }
  if (canonical === "certified") {
    if (grade === "A" || grade === "B" || grade === "C") {
      return `LOOP Certified • เกรด ${grade}`;
    }
    return TERMINOLOGY.certified.th;
  }
  return TERMINOLOGY.newProduct.th;
}

export function formatWarrantyLabel(
  warrantyType: WarrantyType | string | null | undefined,
  warrantyDays: number
): string {
  if (warrantyType === "none" || warrantyDays <= 0) {
    return "ไม่มีประกันร้าน (คืนได้ใน 7 วัน)";
  }
  const prefix = warrantyType === "official" ? "ประกันศูนย์" : "ประกันร้าน";
  if (warrantyDays >= 365) {
    const years = Math.round(warrantyDays / 365);
    return `${prefix} ${years} ปี`;
  }
  return `${prefix} ${warrantyDays} วัน`;
}

export function maskSerialNumber(serial: string | null | undefined): string | null {
  if (!serial) return null;
  const trimmed = serial.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 4) return "•".repeat(trimmed.length);
  const tail = trimmed.slice(-4);
  return `••••••${tail}`;
}

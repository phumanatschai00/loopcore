export type UnifiedWorkStatus =
  | "received_request"
  | "item_received"
  | "inspecting"
  | "service_or_parts"
  | "repaired_or_replaced"
  | "shipping_return"
  | "closed"
  | "cancelled";

export type TradeInWorkStatus =
  | "received_request"
  | "item_received"
  | "inspecting"
  | "price_confirmed"
  | "payout_issued"
  | "closed"
  | "cancelled";

export interface WorkStatusStepMeta {
  key: string;
  step: number;
  labelTh: string;
  labelEn: string;
  badgeClass: string;
}

/**
 * 7-Step Unified Work Status Model for Claims & Repairs
 * รับเรื่อง -> ได้รับของ -> ตรวจสอบ -> ส่งศูนย์หรือรออะไหล่ -> ซ่อมเสร็จหรือเปลี่ยนตัว -> จัดส่งคืน -> ปิดงาน
 */
export const WORK_STATUS_FULL_STEPS: WorkStatusStepMeta[] = [
  { key: "received_request", step: 1, labelTh: "รับเรื่อง", labelEn: "Request Received", badgeClass: "badge-grade-b" },
  { key: "item_received", step: 2, labelTh: "ได้รับของ", labelEn: "Item Received", badgeClass: "badge-grade-b" },
  { key: "inspecting", step: 3, labelTh: "ตรวจสอบ", labelEn: "Inspecting", badgeClass: "badge-grade-c" },
  { key: "service_or_parts", step: 4, labelTh: "ส่งศูนย์หรือรออะไหล่", labelEn: "Servicing / Waiting Parts", badgeClass: "badge-grade-c" },
  { key: "repaired_or_replaced", step: 5, labelTh: "ซ่อมเสร็จหรือเปลี่ยนตัว", labelEn: "Repaired / Replaced", badgeClass: "badge-grade-a" },
  { key: "shipping_return", step: 6, labelTh: "จัดส่งคืน", labelEn: "Shipping Return", badgeClass: "badge-grade-b" },
  { key: "closed", step: 7, labelTh: "ปิดงาน", labelEn: "Closed", badgeClass: "badge-grade-a" },
];

/**
 * 6-Step Trade-in Subset using the same shared tracking model
 * รับเรื่อง -> ได้รับของ -> ตรวจสอบ -> ยืนยันราคา -> จ่ายเงินหรือเครดิต -> ปิดงาน
 */
export const WORK_STATUS_TRADE_IN_STEPS: WorkStatusStepMeta[] = [
  { key: "received_request", step: 1, labelTh: "รับเรื่อง", labelEn: "Request Received", badgeClass: "badge-grade-b" },
  { key: "item_received", step: 2, labelTh: "ได้รับของ", labelEn: "Item Received", badgeClass: "badge-grade-b" },
  { key: "inspecting", step: 3, labelTh: "ตรวจสอบ", labelEn: "Inspecting", badgeClass: "badge-grade-c" },
  { key: "price_confirmed", step: 4, labelTh: "ยืนยันราคา", labelEn: "Price Confirmed", badgeClass: "badge-grade-c" },
  { key: "payout_issued", step: 5, labelTh: "จ่ายเงินหรือเครดิต", labelEn: "Payout / Credit Issued", badgeClass: "badge-grade-a" },
  { key: "closed", step: 6, labelTh: "ปิดงาน", labelEn: "Closed", badgeClass: "badge-grade-a" },
];

export const WORK_STATUS_LABELS: Record<string, WorkStatusStepMeta> = {
  ...Object.fromEntries(WORK_STATUS_FULL_STEPS.map((s) => [s.key, s])),
  ...Object.fromEntries(WORK_STATUS_TRADE_IN_STEPS.map((s) => [s.key, s])),
  cancelled: {
    key: "cancelled",
    step: 0,
    labelTh: "ยกเลิก",
    labelEn: "Cancelled",
    badgeClass: "badge-danger",
  },
};

export function mapRepairStatusToWorkStatus(legacyStatus: string): UnifiedWorkStatus {
  switch (legacyStatus) {
    case "received":
      return "item_received";
    case "diagnosing":
    case "awaiting_approval":
      return "inspecting";
    case "repairing":
    case "waiting_parts":
      return "service_or_parts";
    case "completed":
      return "repaired_or_replaced";
    case "delivered":
      return "closed";
    default:
      return "received_request";
  }
}

export function mapTradeInStatusToWorkStatus(legacyStatus: string): TradeInWorkStatus {
  switch (legacyStatus) {
    case "submitted":
      return "received_request";
    case "inspecting":
      return "inspecting";
    case "quoted":
    case "customer_accepted":
      return "price_confirmed";
    case "completed":
      return "closed";
    case "customer_rejected":
    case "rejected":
    case "cancelled":
      return "cancelled";
    default:
      return "received_request";
  }
}

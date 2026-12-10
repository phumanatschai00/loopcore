export type WarrantyRouteCode = "manufacturer_center" | "shop_lab" | "paid_repair";

export interface WarrantyRouteResult {
  route: WarrantyRouteCode;
  labelTh: string;
  labelEn: string;
  actionTh: string;
  actionEn: string;
  badgeClass: string;
  isCovered: boolean;
}

export function resolveWarrantyRoute(input: {
  warrantyType?: string | null;
  warrantyDays?: number | null;
  expiresAt?: string | Date | null;
  conditionType?: string | null;
  now?: Date;
}): WarrantyRouteResult {
  const now = input.now ?? new Date();
  const wType = String(input.warrantyType || "").toLowerCase();
  const days = Number(input.warrantyDays ?? 0);
  const cond = String(input.conditionType || "").toLowerCase();

  const expiresDate = input.expiresAt ? new Date(input.expiresAt) : null;
  const isExpired =
    Boolean(expiresDate && !Number.isNaN(expiresDate.getTime()) && expiresDate.getTime() < now.getTime());

  if (isExpired || wType === "none" || cond === "clearance" || days <= 0 || !wType) {
    return {
      route: "paid_repair",
      labelTh: "หมดประกัน → เสนอซ่อมแบบมีค่าใช้จ่าย",
      labelEn: "Out of Warranty → Paid Repair Quote",
      actionTh: "ช่างประเมินอาการและแจ้งค่าใช้จ่ายก่อนซ่อมทุกครั้ง",
      actionEn: "Technician inspects and provides paid repair quote before work",
      badgeClass: "badge-grade-c",
      isCovered: false,
    };
  }

  if (wType === "official") {
    return {
      route: "manufacturer_center",
      labelTh: "ประกันศูนย์ → ส่งต่อศูนย์ผู้ผลิต",
      labelEn: "Official Warranty → Forward to Manufacturer",
      actionTh: "LOOPCORE ประสานงานส่งต่อศูนย์บริการผู้ผลิตอย่างเป็นทางการ",
      actionEn: "LOOPCORE coordinates official manufacturer RMA forwarding",
      badgeClass: "badge-grade-b",
      isCovered: true,
    };
  }

  return {
    route: "shop_lab",
    labelTh: "ประกันร้าน → ร้านตรวจและดูแลเอง",
    labelEn: "Shop Warranty → LOOPCORE Lab Inspection",
    actionTh: "ทีมช่าง LOOPCORE Lab ตรวจเช็กและซ่อม/เปลี่ยนตัวให้ตามเงื่อนไขประกันร้าน",
    actionEn: "LOOPCORE Lab inspects and repairs/replaces under shop warranty",
    badgeClass: "badge-grade-a",
    isCovered: true,
  };
}

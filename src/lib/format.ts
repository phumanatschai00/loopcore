export function formatTHB(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return `฿${num.toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function formatDateTime(
  value: string | Date | null | undefined,
  lang: "th" | "en" = "th"
): string {
  if (!value) return "-";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString(lang === "th" ? "th-TH" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  });
}

export function formatDate(
  value: string | Date | null | undefined,
  lang: "th" | "en" = "th"
): string {
  if (!value) return "-";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString(lang === "th" ? "th-TH" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
}

export function generateCode(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export const ORDER_STATUS_LABELS: Record<
  string,
  { th: string; en: string; color: string }
> = {
  pending_payment: {
    th: "รอชำระเงิน",
    en: "Pending Payment",
    color: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  payment_review: {
    th: "รอตรวจสอบสลิป",
    en: "Payment Review",
    color: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  confirmed: {
    th: "ยืนยันคำสั่งซื้อ",
    en: "Confirmed",
    color: "bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border-[var(--grade-b)]/30",
  },
  preparing: {
    th: "กำลังเตรียมสินค้า",
    en: "Preparing",
    color: "bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] border-[var(--grade-c)]/30",
  },
  shipped: {
    th: "จัดส่งแล้ว",
    en: "Shipped",
    color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  },
  delivered: {
    th: "ส่งมอบสำเร็จ",
    en: "Delivered",
    color: "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border-[var(--grade-a)]/30",
  },
  cancelled: {
    th: "ยกเลิก",
    en: "Cancelled",
    color: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  refunded: {
    th: "คืนเงินแล้ว",
    en: "Refunded",
    color: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
};

export const REPAIR_STATUS_LABELS: Record<
  string,
  { th: string; en: string; color: string; step: number }
> = {
  received: {
    th: "รับเครื่อง",
    en: "Received",
    color: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    step: 1,
  },
  diagnosing: {
    th: "กำลังตรวจสอบ",
    en: "Diagnosing",
    color: "bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border-[var(--grade-b)]/30",
    step: 2,
  },
  awaiting_approval: {
    th: "รออนุมัติราคา",
    en: "Awaiting Approval",
    color: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    step: 3,
  },
  repairing: {
    th: "กำลังซ่อม",
    en: "Repairing",
    color: "bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] border-[var(--grade-c)]/30",
    step: 4,
  },
  waiting_parts: {
    th: "รออะไหล่",
    en: "Waiting Parts",
    color: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    step: 5,
  },
  completed: {
    th: "ซ่อมเสร็จ",
    en: "Completed",
    color: "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border-[var(--grade-a)]/30",
    step: 6,
  },
  delivered: {
    th: "ส่งมอบแล้ว",
    en: "Delivered",
    color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    step: 7,
  },
};

export const TRADE_IN_STATUS_LABELS: Record<
  string,
  { th: string; en: string; color: string }
> = {
  submitted: {
    th: "ส่งคำขอแล้ว",
    en: "Submitted",
    color: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  inspecting: {
    th: "เจ้าหน้าที่กำลังตรวจสอบ",
    en: "Inspecting",
    color: "bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] border-[var(--grade-b)]/30",
  },
  quoted: {
    th: "เสนอราคาแล้ว",
    en: "Quoted",
    color: "bg-[var(--grade-c-bg)] text-[var(--grade-c-text)] border-[var(--grade-c)]/30",
  },
  customer_accepted: {
    th: "ลูกค้ายืนยันข้อเสนอ",
    en: "Accepted",
    color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  customer_rejected: {
    th: "ลูกค้าปฏิเสธข้อเสนอ",
    en: "Declined",
    color: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
  completed: {
    th: "รับเข้าคลังและโอนเครดิตแล้ว",
    en: "Completed",
    color: "bg-[var(--grade-a-bg)] text-[var(--grade-a-text)] border-[var(--grade-a)]/30",
  },
  rejected: {
    th: "ไม่ผ่านเงื่อนไข",
    en: "Rejected",
    color: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  cancelled: {
    th: "ยกเลิก",
    en: "Cancelled",
    color: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  },
};

export const SERVICE_TYPE_LABELS: Record<string, { th: string; en: string }> = {
  custom_build: { th: "ประกอบคอมพิวเตอร์ Custom PC", en: "Custom PC Build" },
  upgrade: { th: "อัปเกรดคอมพิวเตอร์", en: "PC Hardware Upgrade" },
  repair: { th: "ซ่อมคอมพิวเตอร์ / แก้ไขอาการเสีย", en: "Computer Repair" },
  cleaning: { th: "ทำความสะอาด & เปลี่ยนซิลิโคน", en: "Deep Cleaning & Thermal Paste" },
  diagnostic: { th: "ตรวจเช็กอาการ & Stress Test", en: "Full Hardware Diagnostic" },
  os_software: { th: "ค่าบริการติดตั้ง (ลูกค้ามี License เอง)", en: "OS Installation Service (Own License)" },
  bios_flash: { th: "แก้ไข / แฟลช BIOS เมนบอร์ด", en: "Motherboard BIOS Recovery & Flash" },
};

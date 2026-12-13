export type RbacRoleCode =
  | "super_admin"
  | "admin"
  | "sales"
  | "technician"
  | "warehouse"
  | "customer";

export interface AdminRoutePolicy {
  prefix: string;
  permission: string;
  labelTh: string;
  labelEn: string;
}

export const ADMIN_ROUTE_PERMISSIONS: AdminRoutePolicy[] = [
  { prefix: "/admin/dashboard", permission: "dashboard.view", labelTh: "ภาพรวมธุรกิจ", labelEn: "Overview" },
  { prefix: "/admin/products", permission: "products.manage", labelTh: "จัดการสินค้า", labelEn: "Products" },
  { prefix: "/admin/qc", permission: "qc.manage", labelTh: "คิว QC Lab 32 จุด", labelEn: "QC Lab 32-Point" },
  { prefix: "/admin/inventory", permission: "inventory.manage", labelTh: "คลังสินค้า & Serial", labelEn: "Inventory & Serials" },
  { prefix: "/admin/orders", permission: "orders.manage", labelTh: "คำสั่งซื้อ & สลิป", labelEn: "Orders" },
  { prefix: "/admin/trade-in", permission: "trade_ins.manage", labelTh: "Trade-in รับซื้อ", labelEn: "Trade-in" },
  { prefix: "/admin/repairs", permission: "repairs.manage", labelTh: "คิวซ่อม & เคลม", labelEn: "Repairs & Claims" },
  { prefix: "/admin/customers", permission: "customers.manage", labelTh: "ลูกค้า & สมาชิก", labelEn: "Customers" },
  { prefix: "/admin/promotions", permission: "promotions.manage", labelTh: "โปรโมชั่น & คูปอง", labelEn: "Promotions" },
  { prefix: "/admin/cms", permission: "cms.manage", labelTh: "จัดการเนื้อหา CMS", labelEn: "CMS" },
  { prefix: "/admin/reports", permission: "reports.view", labelTh: "รายงาน & Export", labelEn: "Reports" },
  { prefix: "/admin/settings", permission: "settings.manage", labelTh: "ตั้งค่าระบบ สิทธิ์ & Backup", labelEn: "Settings & RBAC" },
];

export const ROLE_PERMISSIONS_TABLE: Record<RbacRoleCode, readonly string[]> = {
  super_admin: [
    "dashboard.view",
    "products.manage",
    "qc.manage",
    "inventory.manage",
    "orders.manage",
    "payments.verify",
    "trade_ins.manage",
    "kyc.view",
    "kyc.reveal",
    "repairs.manage",
    "customers.manage",
    "promotions.manage",
    "cms.manage",
    "reports.view",
    "settings.manage",
    "users.manage",
    "audit.view",
  ],
  admin: [
    "dashboard.view",
    "products.manage",
    "qc.manage",
    "inventory.manage",
    "orders.manage",
    "payments.verify",
    "trade_ins.manage",
    "kyc.view",
    "kyc.reveal",
    "repairs.manage",
    "customers.manage",
    "promotions.manage",
    "cms.manage",
    "reports.view",
    "audit.view",
  ],
  sales: [
    "dashboard.view",
    "orders.manage",
    "payments.verify",
    "customers.manage",
    "trade_ins.manage",
    "kyc.view",
    "promotions.manage",
  ],
  technician: ["dashboard.view", "qc.manage", "repairs.manage"],
  warehouse: ["dashboard.view", "inventory.manage", "orders.manage"],
  customer: [],
};

export const ROLE_RESPONSIBILITIES: Record<
  RbacRoleCode,
  { titleTh: string; titleEn: string; scopeTh: string; scopeEn: string }
> = {
  super_admin: {
    titleTh: "Super Admin",
    titleEn: "Super Admin",
    scopeTh: "ตั้งค่าระบบ จัดการผู้ใช้และสิทธิ์ 6 ระดับ ดูรายงานและ Audit Log ทั้งหมด",
    scopeEn: "System settings, user & RBAC management, full reports and audit logs",
  },
  admin: {
    titleTh: "Admin",
    titleEn: "Admin",
    scopeTh: "จัดการสินค้า ราคา คูปอง เนื้อหาหน้าเว็บ และดูภาพรวมปฏิบัติการ",
    scopeEn: "Manage products, pricing, coupons, storefront CMS, and operations",
  },
  sales: {
    titleTh: "Sales",
    titleEn: "Sales",
    scopeTh: "จัดการออเดอร์ ตรวจสอบสลิป ลูกค้า คิว Trade-in และยืนยันราคาสุดท้าย",
    scopeEn: "Manage orders, customer accounts, Trade-in queue and final quotes",
  },
  technician: {
    titleTh: "Technician",
    titleEn: "Technician",
    scopeTh: "คิว QC บันทึกผลเทสต์ Lab 32 จุด คิวซ่อม และคิวเคลมประกัน",
    scopeEn: "Lab 32-point QC queue, repairs, and warranty claims",
  },
  warehouse: {
    titleTh: "Warehouse",
    titleEn: "Warehouse",
    scopeTh: "สต็อกตาม Serial Number แพ็กและจัดส่ง รับของเข้า และรับ-ส่งคืนของเคลม",
    scopeEn: "Serial-tracked inventory, packing/shipping, stock intake and RMA returns",
  },
  customer: {
    titleTh: "Customer",
    titleEn: "Customer",
    scopeTh: "ประวัติออเดอร์ สเปกที่บันทึก สถานะงานซ่อม/เคลม/Trade-in แต้มและเครดิตร้าน",
    scopeEn: "Order history, saved builds, tracking status, points and store credit",
  },
};

export function hasRbacPermission(
  roleCode: string | null | undefined,
  permissions: string[] | null | undefined,
  permission: string
): boolean {
  if (!roleCode) return false;
  return (permissions ?? []).includes(permission);
}

export function canAccessAdminPath(
  roleCode: string | null | undefined,
  permissions: string[] | null | undefined,
  pathname: string
): boolean {
  if (!roleCode) return false;
  // Kept for backward compatibility with scripts/verify-phase9.mjs
  if (roleCode === "super_admin") return true;
  if (roleCode === "customer") return false;

  const cleanPath = pathname.split("?")[0];
  if (cleanPath === "/admin" || cleanPath === "/admin/") {
    return (permissions ?? []).includes("dashboard.view");
  }

  const matched = ADMIN_ROUTE_PERMISSIONS.find(
    (p) => cleanPath === p.prefix || cleanPath.startsWith(`${p.prefix}/`)
  );
  if (!matched) {
    return (permissions ?? []).includes("dashboard.view");
  }
  return (permissions ?? []).includes(matched.permission);
}

export function canVerifyPaymentSlip(
  roleCode: string | null | undefined,
  permissions: string[] | null | undefined
): boolean {
  return hasRbacPermission(roleCode, permissions, "payments.verify");
}

export function canViewTradeInKycFile(
  roleCode: string | null | undefined,
  permissions: string[] | null | undefined
): boolean {
  return hasRbacPermission(roleCode, permissions, "kyc.view");
}

export function canRevealTradeInKyc(
  roleCode: string | null | undefined,
  permissions: string[] | null | undefined
): boolean {
  return hasRbacPermission(roleCode, permissions, "kyc.reveal");
}

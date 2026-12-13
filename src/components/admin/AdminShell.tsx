"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  RefreshCw,
  Wrench,
  Users,
  TicketPercent,
  FileText,
  BarChart3,
  Settings,
  ExternalLink,
  LogOut,
  ShieldAlert,
  AlertTriangle,
  ClipboardCheck,
  Menu,
  X,
  Globe,
} from "lucide-react";
import { LoopcoreLogo } from "@/components/brand/LoopcoreLogo";
import { useApp } from "@/components/providers/AppProvider";
import { STAFF_ROLES } from "@/lib/auth-shared";
import { canAccessAdminPath } from "@/lib/rbac";
import { useFocusTrap } from "@/lib/use-focus-trap";
import {
  checkNextYearHolidaysStatus,
  DEFAULT_SHIP_SCHEDULE_CONFIG,
  type NextYearHolidaysStatus,
} from "@/lib/pc-builder-advisor";

const ADMIN_NAV = [
  { href: "/admin/dashboard", labelTh: "ภาพรวมธุรกิจ", labelEn: "Overview", icon: LayoutDashboard, perm: "dashboard.view" },
  { href: "/admin/products", labelTh: "จัดการสินค้า", labelEn: "Products", icon: Package, perm: "products.manage" },
  { href: "/admin/qc", labelTh: "คิว QC Lab 32 จุด", labelEn: "QC Lab 32-Pt", icon: ClipboardCheck, perm: "qc.manage" },
  { href: "/admin/inventory", labelTh: "คลังสินค้า & Serial", labelEn: "Inventory", icon: Boxes, perm: "inventory.manage" },
  { href: "/admin/orders", labelTh: "คำสั่งซื้อ & สลิป", labelEn: "Orders", icon: ShoppingBag, perm: "orders.manage" },
  { href: "/admin/trade-in", labelTh: "Trade-in รับซื้อ", labelEn: "Trade-in", icon: RefreshCw, perm: "trade_ins.manage" },
  { href: "/admin/repairs", labelTh: "คิวซ่อม & เคลม", labelEn: "Repairs & Claims", icon: Wrench, perm: "repairs.manage" },
  { href: "/admin/customers", labelTh: "ลูกค้า & สมาชิก", labelEn: "Customers", icon: Users, perm: "customers.manage" },
  { href: "/admin/promotions", labelTh: "โปรโมชั่น & คูปอง", labelEn: "Promotions", icon: TicketPercent, perm: "promotions.manage" },
  { href: "/admin/cms", labelTh: "จัดการเนื้อหา CMS", labelEn: "Website CMS", icon: FileText, perm: "cms.manage" },
  { href: "/admin/reports", labelTh: "รายงาน & Export", labelEn: "Reports", icon: BarChart3, perm: "reports.view" },
  { href: "/admin/settings", labelTh: "สิทธิ์ผู้ใช้ & Backup", labelEn: "Settings & RBAC", icon: Settings, perm: "settings.manage" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, t, user, authLoading, refreshAuth } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [holidayStatus, setHolidayStatus] = useState<NextYearHolidaysStatus | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useFocusTrap(
    sidebarOpen,
    mobileDrawerRef,
    () => setSidebarOpen(false),
    menuButtonRef
  );

  const isStaff = Boolean(user && STAFF_ROLES.includes(user.roleCode));

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    fetch("/api/store-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        const holidays = Array.isArray(d?.shippingConfig?.holidays)
          ? d.shippingConfig.holidays
          : DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates;
        setHolidayStatus(checkNextYearHolidaysStatus(holidays));
      })
      .catch(() => {
        if (active) {
          setHolidayStatus(
            checkNextYearHolidaysStatus(DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates)
          );
        }
      });
    return () => {
      active = false;
    };
  }, [isStaff, pathname]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshAuth();
    router.push("/account");
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center text-[var(--text)]">
        <div className="motion-safe:animate-pulse text-sm font-mono">Loading LOOPCORE Admin Console...</div>
      </div>
    );
  }

  if (!isStaff || !user) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
        <div className="loop-glass-elevated rounded-3xl p-8 max-w-md w-full text-center space-y-5 border border-[var(--danger)]/30">
          <div className="h-14 w-14 rounded-2xl bg-[var(--danger-bg)] border border-[var(--danger)]/30 flex items-center justify-center text-[var(--danger-text)] mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[var(--text)]">
            {t("พื้นที่สำหรับเจ้าหน้าที่ LOOPCORE เท่านั้น", "Staff Admin Access Required")}
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            {user
              ? t(
                  `บัญชีปัจจุบัน (${user.email} • ${user.roleName}) ไม่มีสิทธิ์เข้าถึงระบบหลังบ้าน`,
                  `Current account (${user.email}) does not have back-office permissions.`
                )
              : t(
                  "กรุณาเข้าสู่ระบบด้วยบัญชีพนักงาน (Super Admin, Admin, Sales, Technician หรือ Warehouse)",
                  "Please sign in with a staff account (Super Admin, Admin, Sales, Technician, Warehouse)."
                )}
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              href="/account"
              className="py-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-sm"
            >
              {t("ไปหน้าเข้าสู่ระบบ (มีปุ่ม Demo Admin)", "Go to Sign In / Demo Switcher")}
            </Link>
            <Link
              href="/"
              className="py-2.5 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--border)] border border-[var(--border)] text-[var(--text)] text-sm"
            >
              {t("กลับสู่หน้าร้าน", "Back to Storefront")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const canSee = (perm: string) =>
    user.roleCode === "super_admin" || user.permissions.includes(perm);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg)] no-print">
        <div className="h-16 px-4 border-b border-[var(--border)] flex items-center justify-between">
          <Link href="/admin/dashboard" className="px-3">
            <LoopcoreLogo size="sm" />
          </Link>
          <span className="px-2 py-0.5 rounded bg-[var(--grade-b-bg)] text-[var(--grade-b-text)] text-[10px] font-mono font-bold">
            ADMIN
          </span>
        </div>

        <nav
          aria-label={t("เมนูนำทางระบบหลังบ้าน", "Admin navigation")}
          className="flex-1 px-4 py-3 space-y-1 overflow-y-auto"
        >
          {ADMIN_NAV.filter((item) => canSee(item.perm)).map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)] font-semibold"
                    : "border border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{lang === "th" ? item.labelTh : item.labelEn}</span>
              </Link>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-[var(--border)] space-y-3">
          <div className="rounded-xl bg-[var(--surface-elevated)] px-3 py-3 border border-[var(--border)]">
            <div className="text-xs font-bold text-[var(--text)] truncate">{user.fullName}</div>
            <div className="text-[11px] font-mono text-[var(--grade-a-text)] mt-0.5">{user.roleName}</div>
          </div>
          <Link
            href="/"
            className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--border)] border border-[var(--border-strong)] text-xs text-[var(--text-muted)] flex items-center justify-between"
          >
            <span>{t("ดูหน้าร้านค้า", "View Storefront")}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            id="admin-mobile-drawer"
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("เมนูระบบหลังบ้าน", "Admin navigation menu")}
            tabIndex={-1}
            className="w-64 bg-[var(--bg)] border-r border-[var(--border)] flex flex-col"
          >
            <div className="h-16 px-4 border-b border-[var(--border)] flex items-center justify-between">
              <Link href="/admin/dashboard" onClick={() => setSidebarOpen(false)} className="px-3">
                <LoopcoreLogo size="sm" />
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label={t("ปิดเมนู", "Close menu")}
                className="h-11 w-11 min-h-[44px] rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav
          aria-label={t("เมนูนำทางระบบหลังบ้าน", "Admin navigation")}
          className="flex-1 px-4 py-3 space-y-1 overflow-y-auto"
        >
              {ADMIN_NAV.filter((item) => canSee(item.perm)).map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm font-medium transition-colors duration-150 ${
                      active
                        ? "bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)] font-semibold"
                        : "border border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{lang === "th" ? item.labelTh : item.labelEn}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="px-4 py-4 border-t border-[var(--border)] space-y-3">
              <div className="rounded-xl bg-[var(--surface-elevated)] px-3 py-3 border border-[var(--border)]">
                <div className="text-xs font-bold text-[var(--text)] truncate">{user.fullName}</div>
                <div className="text-[11px] font-mono text-[var(--grade-a-text)] mt-0.5">{user.roleName}</div>
              </div>
              <Link
                href="/"
                onClick={() => setSidebarOpen(false)}
                className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--border)] border border-[var(--border-strong)] text-xs text-[var(--text-muted)] flex items-center justify-between"
              >
                <span>{t("ดูหน้าร้านค้า", "View Storefront")}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-[var(--border)] bg-[var(--surface)] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              aria-controls="admin-mobile-drawer"
              aria-label={t("เปิดเมนูผู้ดูแลระบบ", "Open admin menu")}
              className="lg:hidden h-11 w-11 min-h-[44px] rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-[var(--text-muted)]">
              LOOPCORE <span className="text-[var(--text)]">Back-Office Console</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t("สลับภาษา", "Toggle language")}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[var(--grade-b-text)]" />
              {lang === "th" ? "TH" : "EN"}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label={t("ออกจากระบบ", "Sign out")}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger)]/30 text-[var(--danger-text)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t("ออกจากระบบ", "Logout")}</span>
            </button>
          </div>
        </header>

        <main key={pathname} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {holidayStatus?.isNextYearEmpty && (
            <div
              role="alert"
              className="mb-5 rounded-2xl bg-[var(--grade-c-bg)] border border-[var(--grade-c)]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs no-print"
            >
              <div className="flex items-center gap-2.5 text-[var(--grade-c-text)] font-medium">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {t(
                    `ยังไม่ได้กำหนดวันหยุดร้านสำหรับปี ${holidayStatus.nextYear} (ระบบคำนวณวันจัดส่ง PC Builder จะนับเฉพาะวันอาทิตย์เป็นวันหยุด)`,
                    `No store holidays configured for ${holidayStatus.nextYear}. PC Builder ship-date estimates will only skip closed weekdays.`
                  )}
                </span>
              </div>
              {canSee("settings.manage") && (
                <Link
                  href="/admin/settings"
                  className="px-3 py-1.5 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text)] font-semibold hover:bg-[var(--border)]"
                >
                  {t("ตั้งค่าวันหยุดร้าน", "Configure Holidays")}
                </Link>
              )}
            </div>
          )}
          {canAccessAdminPath(user.roleCode, user.permissions, pathname) ? (
            children
          ) : (
            <div className="loop-glass-elevated rounded-3xl p-8 max-w-lg mx-auto text-center space-y-4 border border-[var(--danger)]/30 mt-8">
              <div className="h-12 w-12 rounded-2xl bg-[var(--danger-bg)] border border-[var(--danger)]/30 flex items-center justify-center text-[var(--danger-text)] mx-auto">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-[var(--text)]">
                {t("ไม่มีสิทธิ์เข้าถึงหน้านี้ (403 Forbidden)", "Access Denied (403 Forbidden)")}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t(
                  `บทบาทของคุณ (${user.roleName}) ไม่ได้รับอนุญาตให้เข้าใช้งานหน้า ${pathname}`,
                  `Your role (${user.roleName}) does not have permission to open ${pathname}`
                )}
              </p>
              <Link
                href="/admin/dashboard"
                className="inline-block px-5 py-2.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-xs"
              >
                {t("กลับไปหน้าภาพรวม", "Back to Dashboard")}
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

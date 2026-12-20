"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
  User,
  ShieldCheck,
  Cpu,
  RefreshCw,
  Wrench,
  Store,
  Menu,
  X,
  LayoutDashboard,
  LogOut,
  Shield,
  Globe,
  Bell,
  Copy,
  Check,
  Truck,
  LayoutGrid,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { LoopcoreLogo } from "@/components/brand/LoopcoreLogo";
import { useApp } from "@/components/providers/AppProvider";
import { STAFF_ROLES } from "@/lib/auth-shared";
import { TERMINOLOGY } from "@/lib/standards";
import { useFocusTrap } from "@/lib/use-focus-trap";

const TOP_COUPONS = [
  { code: "LOOP10", hint: "ลด 10% (สูงสุด 2,500 บาท)" },
  { code: "UPGRADE500", hint: "ลด 500 บาท (ครบ 5,000 บาท)" },
  { code: "CERTIFIED7", hint: "ลด 7% สินค้า LOOP Certified" },
];

const NAV_CATEGORIES = [
  { slug: "cpu", labelTh: "ซีพียู (CPU)", labelEn: "Processors (CPU)" },
  { slug: "gpu", labelTh: "การ์ดจอ (GPU)", labelEn: "Graphics Cards (GPU)" },
  { slug: "ram", labelTh: "แรม (RAM)", labelEn: "Memory (RAM)" },
  { slug: "mainboard", labelTh: "เมนบอร์ด (Mainboard)", labelEn: "Motherboards" },
  { slug: "ssd-hdd", labelTh: "พื้นที่เก็บข้อมูล (SSD / HDD)", labelEn: "SSD & Storage" },
  { slug: "psu", labelTh: "พาวเวอร์ซัพพลาย (PSU)", labelEn: "Power Supplies (PSU)" },
  { slug: "computer-case", labelTh: "เคสคอมพิวเตอร์ (Case)", labelEn: "PC Cases" },
  { slug: "cooling", labelTh: "ชุดระบายความร้อน (Cooling)", labelEn: "Cooling" },
  { slug: "monitor", labelTh: "จอมอนิเตอร์ (Monitor)", labelEn: "Monitors" },
  { slug: "gaming-gear", labelTh: "เกมมิ่งเกียร์ (Gaming Gear)", labelEn: "Gaming Gear" },
  { slug: "notebook", labelTh: "โน้ตบุ๊ก (Notebook)", labelEn: "Notebooks" },
  { slug: "gaming-pc", labelTh: "คอมประกอบสำเร็จ (Gaming PC)", labelEn: "Prebuilt Gaming PCs" },
  { slug: "accessories", labelTh: "อุปกรณ์เสริม (Accessories)", labelEn: "Accessories" },
];

export function StoreNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, t, user, authLoading, refreshAuth, unreadNotifications, cartCount } =
    useApp();
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const catMenuRef = useRef<HTMLDivElement>(null);
  const catTriggerRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useFocusTrap(
    mobileOpen,
    mobileDrawerRef,
    () => setMobileOpen(false),
    mobileToggleRef
  );

  useEffect(() => {
    if (!catOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        catMenuRef.current &&
        !catMenuRef.current.contains(event.target as Node)
      ) {
        setCatOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCatOpen(false);
        catTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [catOpen]);

  useEffect(() => {
    if (!profileOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileOpen]);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await refreshAuth();
      toast.success(t("ออกจากระบบเรียบร้อยแล้ว", "Signed out successfully"));
      router.refresh();
    } catch {
      toast.error(t("ออกจากระบบไม่สำเร็จ", "Failed to sign out"));
    }
  };

  const navItems = [
    {
      href: "/shop?condition=new",
      matchPath: "/shop",
      labelTh: TERMINOLOGY.newProduct.th,
      labelEn: TERMINOLOGY.newProduct.en,
      icon: Store,
    },
    {
      href: "/certified",
      matchPath: "/certified",
      labelTh: TERMINOLOGY.certified.th,
      labelEn: TERMINOLOGY.certified.en,
      icon: ShieldCheck,
      accent: "text-[var(--grade-a-text)]",
    },
    {
      href: "/pc-builder",
      matchPath: "/pc-builder",
      labelTh: TERMINOLOGY.pcBuilder.th,
      labelEn: TERMINOLOGY.pcBuilder.en,
      icon: Cpu,
    },
    {
      href: "/trade-in",
      matchPath: "/trade-in",
      labelTh: TERMINOLOGY.tradeIn.th,
      labelEn: TERMINOLOGY.tradeIn.en,
      icon: RefreshCw,
    },
    {
      href: "/services",
      matchPath: "/services",
      labelTh: TERMINOLOGY.serviceAndTracking.th,
      labelEn: TERMINOLOGY.serviceAndTracking.en,
      icon: Wrench,
    },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    router.push(`/shop?search=${encodeURIComponent(search.trim())}`);
    setMobileOpen(false);
    setCatOpen(false);
  };

  const copyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(t(`คัดลอกโค้ด ${code} แล้ว`, `Copied code ${code}`));
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const activeUser = mounted && !authLoading ? user : null;
  const isStaff = Boolean(activeUser && STAFF_ROLES.includes(activeUser.roleCode));

  return (
    <header className="sticky top-0 z-50 no-print border-b border-[var(--border)] bg-[var(--bg)]">
      {/* Slim Top Coupon & Utility Strip */}
      <div className="bg-[var(--surface)] border-b border-[var(--border)] text-xs py-1.5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 overflow-x-auto">
            <span className="font-medium text-[var(--text)] shrink-0">
              {t("คูปองส่วนลด:", "Coupons:")}
            </span>
            {TOP_COUPONS.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => copyCoupon(c.code)}
                title={c.hint}
                aria-label={t(`คัดลอกโค้ดส่วนลด ${c.code}`, `Copy coupon code ${c.code}`)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] font-mono text-[11px] transition cursor-pointer shrink-0"
              >
                <span className="text-[var(--text)] font-semibold">{c.code}</span>
                <span className="hidden md:inline font-sans text-[var(--text-muted)]">
                  · {c.hint}
                </span>
                {copiedCode === c.code ? (
                  <Check className="w-3 h-3 text-[var(--grade-a-text)]" />
                ) : (
                  <Copy className="w-3 h-3 text-[var(--text-muted)]" />
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 ml-auto shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--text-muted)] text-[var(--text)] transition cursor-pointer"
              aria-label={t("สลับภาษาไทย / อังกฤษ", "Toggle language Thai / English")}
            >
              <Globe className="w-3 h-3 text-[var(--text-muted)]" />
              <span>{lang === "th" ? "TH / EN" : "EN / TH"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tier 1: Brand Logo + Centered Pill Search + Quick Action Icons */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-5">
        <Link
          href="/"
          onClick={() => setCatOpen(false)}
          className="shrink-0 max-sm:scale-90 max-sm:origin-left"
        >
          <LoopcoreLogo size="md" showTagline={false} />
        </Link>

        {/* Wide Centered Capsule Search Bar */}
        <form
          onSubmit={handleSearch}
          className="hidden md:flex flex-1 max-w-2xl mx-auto items-center relative"
        >
          <label htmlFor="store-search-desktop" className="sr-only">
            ค้นหาสินค้า
          </label>
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-4 pointer-events-none" />
          <input
            id="store-search-desktop"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              "ค้นหาสินค้า เช่น RTX 4070, Ryzen 7, RAM DDR5...",
              "Search products e.g. RTX 4070, Ryzen 7..."
            )}
            className="w-full h-11 min-h-[44px] pl-11 pr-20 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/20 transition"
          />
          {search.trim() ? (
            <button
              type="submit"
              className="absolute right-1.5 h-7.5 px-3 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold hover:bg-[var(--primary-hover)] transition cursor-pointer"
            >
              {t("ค้นหา", "Go")}
            </button>
          ) : null}
        </form>

        {/* Right Actions: Track Status, Account + Notifications, Cart, Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/services"
            title={t("ซ่อม & ติดตามสถานะ", "Service & Tracking")}
            aria-label={t("ซ่อม & ติดตามสถานะ", "Service & Tracking")}
            className="hidden sm:inline-flex items-center justify-center h-11 w-11 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] transition"
          >
            <Truck className="w-4 h-4 text-[var(--text-muted)]" />
          </Link>

          {activeUser ? (
            <div ref={profileMenuRef} className="relative">
              <button
                ref={profileTriggerRef}
                type="button"
                onClick={() => {
                  setCatOpen(false);
                  setProfileOpen((v) => !v);
                }}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-controls="store-profile-menu"
                aria-label={`${t("เมนูบัญชีของ", "Account menu for")} ${activeUser.fullName}`}
                className="relative inline-flex items-center justify-center gap-1 sm:gap-1.5 h-11 min-h-[44px] min-w-[44px] px-3 sm:px-3.5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-sm font-medium text-[var(--text)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer"
              >
                <User className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <span className="hidden sm:inline max-w-[104px] truncate">
                  {activeUser.fullName.split(" ")[0]}
                </span>
                {unreadNotifications > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--grade-a)] text-[var(--primary-foreground)] text-[10px] font-bold">
                    <Bell className="w-2.5 h-2.5" />
                    {unreadNotifications}
                  </span>
                )}
                <ChevronDown
                  className={`hidden sm:inline w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div
                  id="store-profile-menu"
                  role="menu"
                  aria-label={t("เมนูบัญชีผู้ใช้", "User account menu")}
                  className="loop-scale-in origin-top-right absolute right-0 top-full mt-2 w-60 p-1.5 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] shadow-2xl z-50"
                >
                  <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
                    <div className="text-sm font-semibold text-[var(--text)] truncate">
                      {activeUser.fullName}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {activeUser.email}
                    </div>
                  </div>
                  <Link
                    href="/account"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-btn)] text-sm text-[var(--text)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-colors duration-150"
                  >
                    <User className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    <span>{t("บัญชีสมาชิก / คำสั่งซื้อ", "Account & Orders")}</span>
                  </Link>
                  <Link
                    href="/services"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-btn)] text-sm text-[var(--text)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-colors duration-150"
                  >
                    <Wrench className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    <span>{t("ซ่อม & ติดตามสถานะ", "Service & Tracking")}</span>
                  </Link>
                  {isStaff && (
                    <Link
                      href="/admin/dashboard"
                      role="menuitem"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-btn)] text-sm font-medium text-[var(--grade-a-text)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-colors duration-150"
                    >
                      <Shield className="w-4 h-4 shrink-0" />
                      <span>{t("ระบบจัดการหลังบ้าน (Admin)", "Admin Console")}</span>
                    </Link>
                  )}
                  <div className="my-1 border-t border-[var(--border)]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-btn)] text-sm text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] transition-colors duration-150 cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>{t("ออกจากระบบ", "Sign Out")}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/account"
              aria-label={t("บัญชีสมาชิก / เข้าสู่ระบบ", "Account / Sign In")}
              className="relative inline-flex items-center justify-center gap-1 sm:gap-1.5 h-11 min-h-[44px] min-w-[44px] px-3 sm:px-3.5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-sm font-medium text-[var(--text)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <User className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <span className="hidden sm:inline max-w-[104px] truncate">
                {t("บัญชี", "Sign In")}
              </span>
            </Link>
          )}

          <Link
            href="/cart"
            className="relative inline-flex items-center justify-center h-11 w-11 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] transition"
            aria-label={t("ตะกร้าสินค้า", "Shopping Cart")}
          >
            <ShoppingCart className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] border border-[var(--primary)] text-[11px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          <button
            ref={mobileToggleRef}
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-controls="store-mobile-drawer"
            aria-label={
              mobileOpen
                ? t("ปิดเมนูหลัก", "Close main menu")
                : t("เปิดเมนูหลัก", "Open main menu")
            }
            className="lg:hidden inline-flex items-center justify-center h-11 w-11 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tier 2: Desktop Category Dropdown + 6 Primary Navigation Links */}
      <div className="hidden lg:block border-t border-[var(--border)]/70 bg-[var(--bg)]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-4">
          {/* Categories Dropdown */}
          <div ref={catMenuRef} className="relative shrink-0">
            <button
              ref={catTriggerRef}
              type="button"
              onClick={() => setCatOpen((v) => !v)}
              aria-expanded={catOpen}
              aria-haspopup="menu"
              aria-controls="store-category-menu"
              className={`inline-flex items-center gap-2 h-8 px-3 rounded-[var(--radius-btn)] border text-[13px] font-semibold transition cursor-pointer ${
                catOpen
                  ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]"
                  : "bg-[var(--surface)] border-[var(--border)] text-[var(--text)] hover:border-[var(--text-muted)]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[var(--text)]" />
              <span>{t("หมวดหมู่สินค้า", "Categories")}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ease-out ${
                  catOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {catOpen && (
              <div
                id="store-category-menu"
                role="menu"
                className="loop-scale-in origin-top-left absolute left-0 top-full mt-2 w-[520px] p-3 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] shadow-2xl z-50"
              >
                <div className="flex items-center justify-between px-2 pb-2 mb-2 border-b border-[var(--border)]">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t("เลือกตามหมวดหมู่ฮาร์ดแวร์", "Browse by Hardware Category")}
                  </span>
                  <Link
                    href="/shop"
                    onClick={() => setCatOpen(false)}
                    className="text-xs font-medium text-[var(--text)] underline hover:text-[var(--primary)]"
                  >
                    {t("ดูทั้งหมด →", "View all →")}
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {NAV_CATEGORIES.map((cat) => (
                    <Link
                      key={cat.slug}
                      href={`/shop?category=${cat.slug}`}
                      role="menuitem"
                      onClick={() => setCatOpen(false)}
                      className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-[var(--radius-btn)] text-[13px] text-[var(--text)] hover:bg-[var(--surface-elevated)] hover:text-[var(--primary)] loop-press"
                    >
                      <span className="truncate">
                        {lang === "th" ? cat.labelTh : cat.labelEn}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:translate-x-0.5 group-hover:text-[var(--primary)] transition-transform duration-200 shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 5 Standardized v3 Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="flex items-center gap-1 xl:gap-1.5 min-w-0"
          >
            {navItems.map((item) => {
              const active =
                pathname === item.matchPath ||
                pathname.startsWith(`${item.matchPath}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setCatOpen(false)}
                  className={`loop-press inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-[var(--radius-btn)] text-[13px] font-medium whitespace-nowrap ${
                    active
                      ? "bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] hover:-translate-y-0.5"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${item.accent ?? ""}`} />
                  <span>{lang === "th" ? item.labelTh : item.labelEn}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Mobile / Tablet Drawer (< lg) */}
      {mobileOpen && (
        <div
          id="store-mobile-drawer"
          ref={mobileDrawerRef}
          role="dialog"
          aria-modal="true"
          aria-label={t("เมนูนำทางหลัก", "Main navigation menu")}
          tabIndex={-1}
          className="loop-drawer-in lg:hidden border-t border-[var(--border)] bg-[var(--bg)] px-4 sm:px-6 py-4 space-y-4 max-h-[80vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t("เมนูนำทางหลัก", "Main Navigation")}
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t("ปิดเมนูหลัก", "Close main menu")}
              className="h-11 w-11 min-h-[44px] rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleSearch} className="relative">
            <label htmlFor="store-search-mobile" className="sr-only">
              ค้นหาสินค้า
            </label>
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="store-search-mobile"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("ค้นหาสินค้า หรือ SKU...", "Search products or SKU...")}
              className="w-full h-11 min-h-[44px] pl-10 pr-4 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--ring)]"
            />
          </form>

          <div className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 p-2.5 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-xs sm:text-sm text-[var(--text)]"
                >
                  <Icon className={`w-4 h-4 shrink-0 ${item.accent ?? "text-[var(--text)]"}`} />
                  <span className="truncate">{lang === "th" ? item.labelTh : item.labelEn}</span>
                </Link>
              );
            })}
            {isStaff && (
              <Link
                href="/admin/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 p-2.5 min-h-[44px] rounded-[var(--radius-btn)] bg-[var(--surface-elevated)] border border-[var(--border)] text-xs sm:text-sm text-[var(--grade-b-text)]"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span className="truncate">{t("ระบบหลังบ้าน Admin", "Admin Console")}</span>
              </Link>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--border)]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {t("หมวดหมู่สินค้า", "Categories")}
              </span>
              <Link
                href="/shop"
                onClick={() => setMobileOpen(false)}
                className="text-xs text-[var(--text)] underline hover:text-[var(--primary)]"
              >
                {t("ทั้งหมด", "All")}
              </Link>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NAV_CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/shop?category=${cat.slug}`}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center min-h-[44px] px-3 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {lang === "th" ? cat.labelTh : cat.labelEn}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

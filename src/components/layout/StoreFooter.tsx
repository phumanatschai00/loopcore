"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ShieldCheck,
  Recycle,
  Cpu,
  MessageCircle,
} from "lucide-react";
import { LoopcoreLogo } from "@/components/brand/LoopcoreLogo";
import { FloatingLineChat } from "@/components/shared/FloatingLineChat";
import { useApp } from "@/components/providers/AppProvider";
import {
  STORE_CONTACT_DEFAULTS,
  TERMINOLOGY,
  type StoreContactConfig,
} from "@/lib/standards";
import { PDPA_OPEN_SETTINGS_EVENT } from "@/lib/pdpa";

export function StoreFooter() {
  const { t } = useApp();
  const [contact, setContact] = useState<StoreContactConfig>(STORE_CONTACT_DEFAULTS);

  useEffect(() => {
    fetch("/api/store-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.siteIdentity) {
          setContact({ ...STORE_CONTACT_DEFAULTS, ...d.siteIdentity });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <footer className="no-print border-t border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] mt-20 pb-24 lg:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand */}
        <div className="space-y-4">
          <LoopcoreLogo size="md" showTagline />
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {t(
              "แพลตฟอร์มคอมพิวเตอร์ครบวงจร ซื้อสินค้าใหม่ มือสอง LOOP Certified เกรด A/B/C จัดสเปกคอม เทิร์นของเก่า และซ่อมบำรุงพร้อมติดตามสถานะ",
              "Complete PC hardware platform: New & LOOP Certified used hardware (Grades A/B/C), PC Builder, Trade-in upgrades, and tracked repair lab."
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md badge-grade-a text-xs font-medium">
              <Recycle className="w-3.5 h-3.5" />
              อัปเกรดได้ ไม่ต้องทิ้ง
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md badge-grade-b text-xs font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              ตรวจ Lab 32 จุด
            </span>
          </div>
        </div>

        {/* Navigation */}
        <div>
          <h3 className="text-[var(--text)] font-semibold mb-4 text-sm">
            {t("หมวดบริการหลัก", "Platform & Services")}
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/shop" className="loop-link-underline hover:text-[var(--primary)] transition-colors duration-200">
                {t("สินค้าทั้งหมด (สินค้าใหม่ & มือสอง)", "Hardware Marketplace")}
              </Link>
            </li>
            <li>
              <Link href="/certified" className="loop-link-underline hover:text-[var(--grade-a)] transition-colors duration-200">
                {t(TERMINOLOGY.certified.th, TERMINOLOGY.certified.en)}
              </Link>
            </li>
            <li>
              <Link href="/pc-builder" className="loop-link-underline hover:text-[var(--primary)] transition-colors duration-200">
                {t(TERMINOLOGY.pcBuilder.th, TERMINOLOGY.pcBuilder.en)}
              </Link>
            </li>
            <li>
              <Link href="/trade-in" className="loop-link-underline hover:text-[var(--primary)] transition-colors duration-200">
                {t(`${TERMINOLOGY.tradeIn.th} (รับเครดิตสูงสุด +10%)`, `${TERMINOLOGY.tradeIn.en} (Up to +10% Credit)`)}
              </Link>
            </li>
            <li>
              <Link href="/services" className="loop-link-underline hover:text-[var(--primary)] transition-colors duration-200">
                {t(TERMINOLOGY.serviceAndTracking.th, TERMINOLOGY.serviceAndTracking.en)}
              </Link>
            </li>
          </ul>
        </div>

        {/* Member & Admin */}
        <div>
          <h3 className="text-[var(--text)] font-semibold mb-4 text-sm">
            {t("บัญชี & การรับประกัน", "Account & Assurance")}
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/account" className="hover:text-[var(--text)] transition">
                {t("บัญชีสมาชิก / ติดตามคำสั่งซื้อ", "Member Portal & Tracking")}
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-[var(--text)] transition">
                {t("ตะกร้าสินค้า & ชำระเงิน", "Cart & Checkout")}
              </Link>
            </li>
            <li>
              <Link href="/services#track" className="hover:text-[var(--text)] transition">
                {t("ติดตามสถานะงานซ่อม 7 ขั้นตอน", "7-Step Repair & Claim Tracker")}
              </Link>
            </li>
            <li>
              <Link href="/warranty" className="hover:text-[var(--text)] transition">
                {t("นโยบายการรับประกัน & เกรดสินค้า", "Warranty & Grade Policy")}
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-[var(--text)] transition">
                {t("นโยบายคุ้มครองข้อมูล (PDPA)", "Privacy Policy (PDPA)")}
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(PDPA_OPEN_SETTINGS_EVENT))}
                className="hover:text-[var(--text)] transition cursor-pointer text-left"
              >
                {t("ตั้งค่าคุกกี้ PDPA", "PDPA Cookie Settings")}
              </button>
            </li>
            <li>
              <Link href="/terms" className="hover:text-[var(--text)] transition">
                {t("เงื่อนไขการซื้อขาย & คืนสินค้า", "Terms & Return Policy")}
              </Link>
            </li>
            <li>
              <Link href="/admin/dashboard" className="hover:text-[var(--primary)] transition inline-flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                {t("ระบบจัดการหลังบ้าน (Admin)", "Staff Admin Dashboard")}
              </Link>
            </li>
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h3 className="text-[var(--text)] font-semibold mb-4 text-sm">
            {t("ติดต่อ LOOPCORE Lab", "Contact & Lab HQ")}
          </h3>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[var(--text)] shrink-0 mt-0.5" />
              <span>{contact.address}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[var(--grade-b)] shrink-0" />
              <span>{contact.phone}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <MessageCircle className="w-4 h-4 text-[var(--grade-a)] shrink-0" />
              <span>LINE Official: {contact.line}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[var(--text)] shrink-0" />
              <span>{contact.email}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[var(--grade-b)] shrink-0" />
              <span>{contact.hours}</span>
            </li>
          </ul>
          <div className="flex items-center gap-2.5 mt-4">
            <span
              aria-label="Facebook (เร็วๆ นี้)"
              className="h-11 w-11 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M13.5 9H16V6h-2.5C11.6 6 10 7.6 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13V9.5c0-.3.2-.5.5-.5z"/></svg>
            </span>
            <span
              aria-label="YouTube (เร็วๆ นี้)"
              className="h-11 w-11 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.5 28.5 0 0 0 2 12a28.5 28.5 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.5 28.5 0 0 0 22 12a28.5 28.5 0 0 0-.4-4.8zM10 15V9l5.2 3-5.2 3z"/></svg>
            </span>
            <span
              aria-label="Instagram (เร็วๆ นี้)"
              className="h-11 w-11 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]"
            >
              <svg className="w-4 h-4 stroke-current fill-none" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--border)] py-5 px-4 sm:px-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© 2026 LOOPCORE — อัปเกรดได้ ไม่ต้องทิ้ง</p>
          <p>
            {t(
              "สินค้าใหม่ • LOOP Certified (มือสอง) • จัดสเปกคอม • เทิร์นของเก่า • ซ่อม & ติดตามสถานะ",
              "New Hardware • LOOP Certified • PC Builder • Trade-in • Service & Tracking"
            )}
          </p>
        </div>
      </div>
      <FloatingLineChat />
    </footer>
  );
}

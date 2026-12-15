"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Cookie, ShieldCheck, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  PDPA_CONSENT_EVENT,
  PDPA_CONSENT_STORAGE_KEY,
  PDPA_OPEN_SETTINGS_EVENT,
  PDPA_POLICY_VERSION,
  readPdpaCookieConsent,
  writePdpaCookieConsent,
} from "@/lib/pdpa";

function subscribeConsentStorage(callback: () => void): () => void {
  window.addEventListener(PDPA_CONSENT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PDPA_CONSENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getConsentStorageSnapshot(): string {
  try {
    return window.localStorage.getItem(PDPA_CONSENT_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function getConsentServerSnapshot(): string {
  return "__SSR__";
}

export function PdpaConsentBanner() {
  const { t } = useApp();
  const [forceOpen, setForceOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [saving, setSaving] = useState(false);

  const rawStorage = useSyncExternalStore(
    subscribeConsentStorage,
    getConsentStorageSnapshot,
    getConsentServerSnapshot
  );

  useEffect(() => {
    const handleOpenSettings = () => {
      setForceOpen(true);
      setDismissed(false);
    };

    window.addEventListener(PDPA_OPEN_SETTINGS_EVENT, handleOpenSettings);
    return () => {
      window.removeEventListener(PDPA_OPEN_SETTINGS_EVENT, handleOpenSettings);
    };
  }, []);

  if (rawStorage === "__SSR__") return null;

  const currentConsent = rawStorage ? readPdpaCookieConsent() : null;
  const visible = forceOpen || (!currentConsent && !dismissed);

  const handleSave = async (analyticsAccepted: boolean) => {
    setSaving(true);
    writePdpaCookieConsent(analyticsAccepted, PDPA_POLICY_VERSION);
    setForceOpen(false);
    setDismissed(true);

    try {
      await fetch("/api/pdpa/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consentScope: analyticsAccepted ? "all" : "necessary_only",
          analyticsAccepted,
          policyVersion: PDPA_POLICY_VERSION,
        }),
      });
    } catch {
      // Local consent already persisted; ignore transient network failure
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label={t("ตั้งค่าคุกกี้และข้อมูลส่วนบุคคล (PDPA)", "PDPA Cookie Consent")}
      className="no-print fixed left-4 right-4 sm:right-auto sm:max-w-lg bottom-[calc(4.5rem+var(--sticky-cta-offset,0px)+var(--compare-bar-offset,0px))] lg:bottom-5 lg:left-6 z-40 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border-strong)] p-4 sm:p-5 shadow-2xl space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
          <Cookie className="w-4 h-4 text-[var(--primary)] shrink-0" />
          <span>{t("การคุ้มครองข้อมูลส่วนบุคคล (PDPA)", "Cookie & PDPA Consent")}</span>
        </div>
        {currentConsent && (
          <button
            type="button"
            onClick={() => {
              setForceOpen(false);
              setDismissed(true);
            }}
            aria-label={t("ปิดหน้าต่างตั้งค่าคุกกี้", "Close cookie settings")}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
        {t(
          "LOOPCORE ใช้คุกกี้ที่จำเป็นต่อการทำงานของระบบตะกร้าสินค้าและการเข้าสู่ระบบ หากคุณอนุญาตคุกกี้วิเคราะห์ (Analytics) จะช่วยให้เราปรับปรุงประสบการณ์ใช้งานได้ดียิ่งขึ้น",
          "LOOPCORE uses essential cookies for cart and authentication. Optional analytics cookies help us improve the storefront experience."
        )}{" "}
        <Link
          href="/privacy"
          className="text-[var(--primary)] underline underline-offset-2 hover:text-[var(--primary-hover)]"
        >
          {t("อ่านนโยบาย PDPA", "Read PDPA Policy")}
        </Link>
      </p>

      {currentConsent && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--grade-a-text)]" />
          <span>
            {currentConsent.analytics
              ? t("สถานะปัจจุบัน: ยอมรับทั้งหมด", "Current: All cookies accepted")
              : t("สถานะปัจจุบัน: เฉพาะที่จำเป็น", "Current: Necessary only")}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(false)}
          className="px-3.5 py-2 rounded-[var(--radius-btn)] bg-[var(--surface-elevated)] border border-[var(--border-strong)] hover:bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--text)] cursor-pointer disabled:opacity-50"
        >
          {t("เฉพาะที่จำเป็น", "Necessary Only")}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(true)}
          className="px-4 py-2 rounded-[var(--radius-btn)] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-xs font-bold text-[var(--primary-foreground)] cursor-pointer disabled:opacity-50"
        >
          {t("ยอมรับทั้งหมด", "Accept All")}
        </button>
      </div>
    </aside>
  );
}

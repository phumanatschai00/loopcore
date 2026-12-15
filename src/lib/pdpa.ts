export interface PdpaRetentionPolicy {
  kyc_id_photo_retention_days: number;
  payment_slip_retention_days: number;
  kyc_encrypted_id_retention_years: number;
  auto_delete_enabled: boolean;
  legal_retention_verified: boolean;
  policy_note_th: string;
}

export const DEFAULT_PDPA_RETENTION_POLICY: PdpaRetentionPolicy = {
  kyc_id_photo_retention_days: 365,
  payment_slip_retention_days: 1825,
  kyc_encrypted_id_retention_years: 5,
  auto_delete_enabled: false,
  legal_retention_verified: false,
  policy_note_th:
    "ค่าชั่วคราวรอการยืนยันระยะเวลาเก็บจากนักบัญชีและสำนักงานเขต/อำเภอ — ปิดระบบลบไฟล์อัตโนมัติไว้ก่อน",
};

export const PDPA_POLICY_VERSION = "2026-12";
export const PDPA_CONSENT_STORAGE_KEY = "loopcore_pdpa_consent_v1";
export const PDPA_CONSENT_EVENT = "loopcore:pdpa-consent-updated";
export const PDPA_OPEN_SETTINGS_EVENT = "loopcore:pdpa-open-settings";

export interface PdpaCookieConsent {
  necessary: true;
  analytics: boolean;
  consentScope: "necessary_only" | "all";
  policyVersion: string;
  updatedAt: string;
}

export function mergePdpaRetentionPolicy(
  raw?: Record<string, unknown> | null
): PdpaRetentionPolicy {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PDPA_RETENTION_POLICY };
  }
  const kycDays = Number(raw.kyc_id_photo_retention_days);
  const slipDays = Number(raw.payment_slip_retention_days);
  const kycYears = Number(raw.kyc_encrypted_id_retention_years);

  return {
    kyc_id_photo_retention_days:
      Number.isFinite(kycDays) && kycDays > 0
        ? kycDays
        : DEFAULT_PDPA_RETENTION_POLICY.kyc_id_photo_retention_days,
    payment_slip_retention_days:
      Number.isFinite(slipDays) && slipDays > 0
        ? slipDays
        : DEFAULT_PDPA_RETENTION_POLICY.payment_slip_retention_days,
    kyc_encrypted_id_retention_years:
      Number.isFinite(kycYears) && kycYears > 0
        ? kycYears
        : DEFAULT_PDPA_RETENTION_POLICY.kyc_encrypted_id_retention_years,
    auto_delete_enabled: raw.auto_delete_enabled === true,
    legal_retention_verified: raw.legal_retention_verified === true,
    policy_note_th:
      typeof raw.policy_note_th === "string" && raw.policy_note_th.trim()
        ? raw.policy_note_th
        : DEFAULT_PDPA_RETENTION_POLICY.policy_note_th,
  };
}

export function readPdpaCookieConsent(): PdpaCookieConsent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PDPA_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PdpaCookieConsent>;
    if (typeof parsed.analytics !== "boolean") return null;
    return {
      necessary: true,
      analytics: parsed.analytics,
      consentScope: parsed.analytics ? "all" : "necessary_only",
      policyVersion:
        typeof parsed.policyVersion === "string" && parsed.policyVersion
          ? parsed.policyVersion
          : PDPA_POLICY_VERSION,
      updatedAt:
        typeof parsed.updatedAt === "string" && parsed.updatedAt
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writePdpaCookieConsent(
  analytics: boolean,
  policyVersion: string = PDPA_POLICY_VERSION
): PdpaCookieConsent | null {
  if (typeof window === "undefined") return null;
  const consent: PdpaCookieConsent = {
    necessary: true,
    analytics: Boolean(analytics),
    consentScope: analytics ? "all" : "necessary_only",
    policyVersion,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(
      PDPA_CONSENT_STORAGE_KEY,
      JSON.stringify(consent)
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
  window.dispatchEvent(new CustomEvent(PDPA_CONSENT_EVENT, { detail: consent }));
  return consent;
}

export function hasAnalyticsConsent(): boolean {
  const consent = readPdpaCookieConsent();
  return consent?.analytics === true;
}

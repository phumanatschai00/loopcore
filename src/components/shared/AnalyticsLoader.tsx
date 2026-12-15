"use client";

import React, { useSyncExternalStore } from "react";
import Script from "next/script";
import { hasAnalyticsConsent, PDPA_CONSENT_EVENT } from "@/lib/pdpa";

const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || ""
).trim();

function subscribeConsent(callback: () => void): () => void {
  window.addEventListener(PDPA_CONSENT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(PDPA_CONSENT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getAnalyticsSnapshot(): boolean {
  if (!GA_MEASUREMENT_ID) return false;
  return hasAnalyticsConsent();
}

function getServerSnapshot(): boolean {
  return false;
}

export function AnalyticsLoader() {
  const analyticsAllowed = useSyncExternalStore(
    subscribeConsent,
    getAnalyticsSnapshot,
    getServerSnapshot
  );

  if (!GA_MEASUREMENT_ID || !analyticsAllowed) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
          GA_MEASUREMENT_ID
        )}`}
        strategy="afterInteractive"
      />
      <Script id="loopcore-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', ${JSON.stringify(GA_MEASUREMENT_ID)}, { anonymize_ip: true });
        `}
      </Script>
    </>
  );
}

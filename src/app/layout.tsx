import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AppProvider } from "@/components/providers/AppProvider";
import { PdpaConsentBanner } from "@/components/shared/PdpaConsentBanner";
import { AnalyticsLoader } from "@/components/shared/AnalyticsLoader";
import "./globals.css";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-ibm-plex-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: "LOOPCORE — อุปกรณ์คอมพิวเตอร์มือสองผ่านตรวจ Lab 32 จุด | อัปเกรดได้ ไม่ต้องทิ้ง",
  description:
    "แพลตฟอร์มคอมพิวเตอร์ครบวงจร: สินค้าใหม่ มือสอง LOOP Certified เกรด A/B/C จัดสเปกคอม เทิร์นของเก่า และซ่อมบำรุงพร้อมติดตามสถานะ",
  keywords: [
    "LOOPCORE",
    "LOOP Certified",
    "จัดสเปกคอม",
    "PC Builder",
    "เทิร์นของเก่า",
    "Trade-in คอมพิวเตอร์",
    "การ์ดจอมือสอง",
    "ซ่อมคอมพิวเตอร์",
  ],
  openGraph: {
    siteName: "LOOPCORE",
    locale: "th_TH",
    type: "website",
    images: ["/images/hero-pc.jpg"],
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: [
      { url: "/images/brand/loopcore-favicon.svg", type: "image/svg+xml" },
      { url: "/images/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/images/brand/loopcore-favicon.svg",
    apple: [
      { url: "/images/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "LOOPCORE",
  url: BASE_URL,
  logo: `${BASE_URL}/images/brand/loopcore-logo-dark.svg`,
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "LOOPCORE",
  url: BASE_URL,
  potentialAction: {
    "@type": "SearchAction",
    target: `${BASE_URL}/shop?search={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="th"
      data-scroll-behavior="smooth"
      className={`${ibmPlexThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen antialiased bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--primary)]/25 selection:text-[var(--text)]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <AppProvider>
          {children}
          <PdpaConsentBanner />
          <AnalyticsLoader />
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "var(--surface)",
                border: "1px solid var(--border)",
                color: "var(--text)",
              },
            }}
          />
        </AppProvider>
      </body>
    </html>
  );
}

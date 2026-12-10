import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Noto_Sans_Thai, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { AppProvider } from "@/components/providers/AppProvider";
import "./globals.css";

const ibmPlexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-thai",
  display: "swap",
});

const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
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
      className={`${ibmPlexThai.variable} ${notoThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen antialiased bg-[var(--bg)] text-[var(--text)] selection:bg-[var(--primary)]/25 selection:text-[var(--text)]">
        <AppProvider>
          {children}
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

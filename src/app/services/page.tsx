import type { Metadata } from "next";
import { Suspense } from "react";
import { ServicesClient } from "@/components/services/ServicesClient";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: "ศูนย์ซ่อม เคลมประกัน และติดตามสถานะ | LOOPCORE",
  description:
    "ติดตามสถานะงานซ่อม เคลมประกัน และคำสั่งซื้อแบบเรียลไทม์ พร้อมบริการประกอบเครื่อง อัปเกรด แฟลช BIOS และจองคิวซ่อมกับช่างผู้เชี่ยวชาญ",
  openGraph: {
    title: "ศูนย์ซ่อม เคลมประกัน และติดตามสถานะ | LOOPCORE",
    description:
      "ติดตามสถานะงานซ่อม เคลมประกัน และคำสั่งซื้อแบบเรียลไทม์ พร้อมบริการประกอบเครื่อง อัปเกรด แฟลช BIOS และจองคิวซ่อมกับช่างผู้เชี่ยวชาญ",
    url: `${BASE_URL}/services`,
    type: "website",
  },
};

const serviceJsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "ศูนย์ซ่อม เคลมประกัน และบริการช่าง LOOPCORE",
  url: `${BASE_URL}/services`,
  provider: {
    "@type": "Organization",
    name: "LOOPCORE",
  },
  description:
    "ติดตามสถานะงานซ่อม เคลมประกัน และคำสั่งซื้อแบบเรียลไทม์ พร้อมบริการประกอบเครื่อง อัปเกรด แฟลช BIOS",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "ศูนย์ซ่อมและบริการ", item: `${BASE_URL}/services` },
  ],
};

export default function ServicesPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Suspense fallback={null}>
        <ServicesClient />
      </Suspense>
    </>
  );
}

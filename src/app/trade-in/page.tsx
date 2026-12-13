import type { Metadata } from "next";
import { Suspense } from "react";
import { TradeInClient } from "@/components/trade-in/TradeInClient";
import { getTradeInPublicData } from "@/lib/store-queries";
import type { TradeInCatalogItem } from "@/lib/trade-in-pricing";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: "เทิร์นของเก่า Trade-In | LOOPCORE",
  description:
    "ประเมินราคาอุปกรณ์คอมพิวเตอร์มือสองออนไลน์ รับเงินสดหรือ Trade-in Credit โบนัสเพิ่มสูงสุด เพื่อนำไปซื้อสินค้าหรือจัดสเปกใหม่ที่ LOOPCORE",
  openGraph: {
    title: "เทิร์นของเก่า Trade-In | LOOPCORE",
    description:
      "ประเมินราคาอุปกรณ์คอมพิวเตอร์มือสองออนไลน์ รับเงินสดหรือ Trade-in Credit โบนัสเพิ่มสูงสุด เพื่อนำไปซื้อสินค้าหรือจัดสเปกใหม่ที่ LOOPCORE",
    url: `${BASE_URL}/trade-in`,
    type: "website",
  },
};

const serviceJsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "LOOPCORE Trade-In เทิร์นอุปกรณ์คอมพิวเตอร์",
  url: `${BASE_URL}/trade-in`,
  provider: {
    "@type": "Organization",
    name: "LOOPCORE",
  },
  description:
    "ประเมินราคาอุปกรณ์คอมพิวเตอร์มือสองออนไลน์ รับเงินสดหรือ Trade-in Credit โบนัสเพิ่มสูงสุด",
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "หน้าแรก", item: `${BASE_URL}/` },
    { "@type": "ListItem", position: 2, name: "เทิร์นของเก่า Trade-In", item: `${BASE_URL}/trade-in` },
  ],
};

export default async function TradeInPage() {
  let initialCatalog: TradeInCatalogItem[] = [];
  let initialBonusPercent = 10;
  let initialCampaignTitle = "";

  try {
    const data = await getTradeInPublicData();
    initialCatalog = data.catalog ?? [];
    initialBonusPercent = data.bonusPercent ?? 10;
    initialCampaignTitle = data.bonusPromoName ?? "";
  } catch {
    initialCatalog = [];
    initialBonusPercent = 10;
    initialCampaignTitle = "";
  }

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
        <TradeInClient
          initialCatalog={initialCatalog}
          initialBonusPercent={initialBonusPercent}
          initialCampaignTitle={initialCampaignTitle}
        />
      </Suspense>
    </>
  );
}

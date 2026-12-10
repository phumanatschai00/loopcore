import type { Metadata } from "next";
import { Suspense } from "react";
import { TradeInClient } from "@/components/trade-in/TradeInClient";
import { getTradeInPublicData } from "@/lib/store-queries";
import type { TradeInCatalogItem } from "@/lib/trade-in-pricing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เทิร์นของเก่า Trade-In | LOOPCORE",
  description:
    "ประเมินราคาอุปกรณ์คอมพิวเตอร์มือสองออนไลน์ รับเงินสดหรือ Trade-in Credit โบนัสเพิ่มสูงสุด เพื่อนำไปซื้อสินค้าหรือจัดสเปกใหม่ที่ LOOPCORE",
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
    <Suspense fallback={null}>
      <TradeInClient
        initialCatalog={initialCatalog}
        initialBonusPercent={initialBonusPercent}
        initialCampaignTitle={initialCampaignTitle}
      />
    </Suspense>
  );
}

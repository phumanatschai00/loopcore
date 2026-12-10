import type { Metadata } from "next";
import { Suspense } from "react";
import { PcBuilderClient } from "@/components/pc-builder/PcBuilderClient";
import type { PcPartItem } from "@/lib/pc-compatibility";
import { getPcBuilderInitialData } from "@/lib/store-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "จัดสเปกคอม PC Builder | LOOPCORE",
  description:
    "จัดสเปกคอมพิวเตอร์ออนไลน์ เช็กความเข้ากันได้อัตโนมัติ 7 จุด ผสมสินค้าใหม่และมือสอง LOOP Certified ประหยัดงบ พร้อมแชร์ลิงก์และส่งประกอบโดยช่างผู้เชี่ยวชาญ",
};

interface PcBuilderPageProps {
  searchParams: Promise<{ build?: string; [key: string]: string | string[] | undefined }>;
}

export default async function PcBuilderPage({ searchParams }: PcBuilderPageProps) {
  const params = await searchParams;
  const shareCode = typeof params?.build === "string" ? params.build : undefined;

  let initialParts: PcPartItem[] = [];
  let initialSharedBuild: Record<string, unknown> | null = null;

  try {
    const data = await getPcBuilderInitialData(shareCode ? { shareCode } : undefined);
    initialParts = (data.parts ?? []) as unknown as PcPartItem[];
    initialSharedBuild = data.sharedBuild ?? null;
  } catch {
    initialParts = [];
    initialSharedBuild = null;
  }

  return (
    <Suspense fallback={null}>
      <PcBuilderClient
        initialParts={initialParts}
        initialSharedBuild={initialSharedBuild}
      />
    </Suspense>
  );
}

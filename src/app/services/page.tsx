import type { Metadata } from "next";
import { Suspense } from "react";
import { ServicesClient } from "@/components/services/ServicesClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ศูนย์ซ่อม เคลมประกัน และติดตามสถานะ | LOOPCORE",
  description:
    "ติดตามสถานะงานซ่อม เคลมประกัน และคำสั่งซื้อแบบเรียลไทม์ พร้อมบริการประกอบเครื่อง อัปเกรด แฟลช BIOS และจองคิวซ่อมกับช่างผู้เชี่ยวชาญ",
};

export default function ServicesPage() {
  return (
    <Suspense fallback={null}>
      <ServicesClient />
    </Suspense>
  );
}

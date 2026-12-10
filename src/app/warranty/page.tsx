import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { Button } from "@/components/ui/button";
import { GRADE_STANDARDS } from "@/lib/standards";

export const metadata: Metadata = {
  title: "นโยบายการรับประกันและมาตรฐานเกรด | LOOPCORE",
  description: "มาตรฐานการตรวจสภาพ Lab 32 จุด เกรด A/B/C/Clearance ระยะเวลารับประกัน และเส้นทางการแจ้งเคลม 3 รูปแบบ",
};

export default function WarrantyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-a text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>มาตรฐานเกรดและการรับประกัน</span>
          </div>
          <h1 className="type-h1 text-[var(--text)]">นโยบายการรับประกันและมาตรฐานเกรดสินค้า</h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            สินค้ามือสอง LOOP Certified ทุกชิ้นผ่านการตรวจสอบจาก LOOPCORE Lab 32 จุด และ Burn-in 24 ชม. ก่อนวางจำหน่าย พร้อมบันทึก Serial Number ป้องกันการสลับของเคลม
          </p>

          <div className="overflow-x-auto border border-[var(--border)] rounded-[var(--radius-card)]">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-[var(--bg)] border-b border-[var(--border)] text-[var(--text-muted)]">
                <tr>
                  <th className="p-3.5">เกรด / ประเภท</th>
                  <th className="p-3.5">สภาพ</th>
                  <th className="p-3.5">ประกัน</th>
                  <th className="p-3.5">เงื่อนไขเพิ่มเติม</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[var(--text)]">
                <tr>
                  <td className="p-3.5 font-semibold">สินค้าใหม่ (New)</td>
                  <td className="p-3.5 text-[var(--text-muted)]">ของใหม่มือหนึ่ง 100%</td>
                  <td className="p-3.5 font-mono">ประกันศูนย์ 1–3 ปี</td>
                  <td className="p-3.5 text-[var(--text-muted)]">ส่งเคลมศูนย์บริการผู้ผลิตอย่างเป็นทางการ</td>
                </tr>
                {Object.values(GRADE_STANDARDS).map((g) => (
                  <tr key={g.grade}>
                    <td className="p-3.5 font-semibold">{g.labelTh}</td>
                    <td className="p-3.5 text-[var(--text-muted)]">สภาพ {g.conditionRange}</td>
                    <td className="p-3.5 font-mono">
                      {g.warrantyDays > 0 ? `ประกันร้าน ${g.warrantyDays} วัน` : "ไม่มี (คืนได้ 7 วัน)"}
                    </td>
                    <td className="p-3.5 text-[var(--text-muted)]">{g.inspectionNoteTh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">เส้นทางการเคลมและซ่อมอัตโนมัติ</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li><strong className="text-[var(--text)]">ประกันศูนย์:</strong> ระบบส่งต่อศูนย์ผู้ผลิตและอัปเดตสถานะ 7 ขั้นให้ต่อเนื่อง</li>
              <li><strong className="text-[var(--text)]">ประกันร้าน (LOOP Certified):</strong> ทีมช่าง LOOPCORE Lab ตรวจเช็ก ซ่อม หรือเปลี่ยนตัวให้ทันที</li>
              <li><strong className="text-[var(--text)]">หมดประกัน:</strong> เสนอซ่อมแบบมีค่าใช้จ่าย พร้อมแจ้งยอดประเมินก่อนเริ่มงานทุกครั้ง</li>
            </ul>
          </section>

          <div className="pt-2">
            <Button asChild>
              <Link href="/services">ไปหน้าซ่อม & ติดตามสถานะ</Link>
            </Button>
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

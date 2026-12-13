import React from "react";
import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";

export const metadata: Metadata = {
  title: "เงื่อนไขการซื้อขายและการคืนสินค้า | LOOPCORE",
  description: "ข้อกำหนดการสั่งซื้อ การชำระเงิน QR PromptPay, COD, คูปองส่วนลด, การจัดส่ง และการคืนสินค้า LOOPCORE",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-b text-xs font-semibold">
            <FileText className="w-3.5 h-3.5" />
            <span>เงื่อนไขการซื้อขายและบริการ</span>
          </div>
          <h1 className="type-h1 text-[var(--text)]">เงื่อนไขการซื้อขาย การชำระเงิน และคืนสินค้า</h1>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">1. การชำระเงินและคูปองส่วนลด</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>รองรับ PromptPay QR ตามยอดจริงของคำสั่งซื้อ, บัตรเครดิต/เดบิต, ผ่อนชำระ 0% (ขั้นต่ำ ฿3,000 นาน 3/6/10 เดือน โดยไม่สามารถใช้ร่วมกับคูปองส่วนลดได้ตามค่าเริ่มต้น) และเก็บเงินปลายทาง (COD สูงสุดไม่เกิน ฿10,000)</li>
              <li>คูปองส่วนลดใช้ได้ 1 ใบต่อ 1 คำสั่งซื้อ ตามเงื่อนไขขั้นต่ำและหมวดสินค้าที่กำหนด</li>
              <li>รองรับการสั่งซื้อแบบ Guest Checkout และสามารถแปลงเป็นบัญชีสมาชิกเพื่อรับแต้ม LOOP Points ได้หลังชำระเงิน</li>
            </ul>
          </section>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">2. การจัดส่งและการคืนสินค้า</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>ค่าจัดส่งคำนวณจากน้ำหนักและหมวดสินค้า (ส่งมาตรฐานฟรีเมื่อยอดหลังหักคูปองครบ ฿3,000, ขนส่งพิเศษกันกระแทกสำหรับ GPU/จอ/คอมประกอบ ฐาน ฿180 + ฿25/กก. ส่วนเกิน 3 กก. ฟรีเมื่อยอดหลังหักคูปองครบ ฿15,000 และส่งด่วน กทม./ปริมณฑล รองรับน้ำหนักไม่เกิน 15 กก.)</li>
              <li>สินค้า Clearance ไม่มีประกันร้าน แต่ลูกค้าสามารถตรวจสอบรายการตำหนิพร้อมรูปจริงก่อนกดยอมรับ และขอคืนสินค้าได้ภายใน 7 วันหากพบว่าไม่สามารถใช้งานได้ตามที่ระบุ</li>
            </ul>
          </section>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">3. เงื่อนไขการรับซื้อ / เทิร์นของเก่า (Trade-in)</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              ช่วงราคาหน้าเว็บเป็นการประเมินเบื้องต้น ราคาสุดท้ายจะยืนยันหลังทีมช่าง LOOPCORE Lab ตรวจสภาพจริง หากสภาพไม่ตรงกับที่แจ้ง ร้านจะเสนอราคาใหม่ให้ลูกค้าเลือกยอมรับหรือขอรับสินค้าคืนได้
            </p>
          </section>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

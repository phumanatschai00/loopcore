import React from "react";
import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";

export const metadata: Metadata = {
  title: "นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) | LOOPCORE",
  description: "แนวทางการเก็บรวบรวม ใช้ และคุ้มครองข้อมูลส่วนบุคคลของลูกค้า LOOPCORE ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-a text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)</span>
          </div>
          <h1 className="type-h1 text-[var(--text)]">นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)</h1>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed">
            LOOPCORE ให้ความสำคัญกับการคุ้มครองข้อมูลส่วนบุคคลตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
            โดยเก็บรวบรวม ใช้ และเปิดเผยข้อมูลเท่าที่จำเป็นต่อการให้บริการซื้อขาย จัดส่ง การรับประกัน และบริการเทิร์นของเก่า
          </p>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">1. ข้อมูลที่จัดเก็บและวัตถุประสงค์</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>ข้อมูลคำสั่งซื้อและการจัดส่ง: ชื่อ-นามสกุล เบอร์โทรศัพท์ อีเมล และที่อยู่จัดส่ง (ใช้สำหรับออกใบเสร็จ จัดส่ง และแจ้งเตือนสถานะ)</li>
              <li>ข้อมูลยืนยันตัวตนผู้ขายในระบบเทิร์นของเก่า (KYC): ชื่อ-นามสกุล เบอร์โทร และเลขบัตรประชาชน 13 หลัก ตามข้อกำหนด พ.ร.บ. ควบคุมการขายทอดตลาดและค้าของเก่า</li>
              <li>การปกปิดและเข้ารหัสข้อมูลบัตรประชาชน: ระบบจัดเก็บเลขบัตรแบบปิดบังบางส่วน (Masked ID), เข้ารหัสเลขเต็มด้วย AES-256-GCM (จำกัดสิทธิ์ถอดรหัสเฉพาะ Super Admin / Admin พร้อมบันทึก Audit Log ทุกครั้ง) และใช้ HMAC-SHA256 Blind Index สำหรับตรวจข้อมูลซ้ำ</li>
            </ul>
          </section>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">2. การแจ้งเตือนและการเชื่อมบัญชีภายนอก</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              ลูกค้าสามารถเลือกผูกบัญชี LINE หรือ Google เพื่อเข้าสู่ระบบและรับการแจ้งเตือนสถานะคำสั่งซื้อ งานเคลม งานซ่อม และ Trade-in ได้ตามความยินยอมที่กำหนด
            </p>
          </section>

          <section className="space-y-2 border-t border-[var(--border)] pt-4">
            <h2 className="type-h2 text-[var(--text)]">3. สิทธิของเจ้าของข้อมูลและช่องทางติดต่อ</h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              คุณมีสิทธิขอเข้าถึง แก้ไข ลบ หรือเพิกถอนความยินยอมข้อมูลส่วนบุคคลได้ตลอดเวลา ติดต่อทีมงาน LOOPCORE ผ่าน LINE Official: @loopcore หรืออีเมลตามข้อมูลติดต่อด้านล่างเว็บไซต์
            </p>
          </section>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

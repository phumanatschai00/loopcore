import React from "react";
import type { Metadata } from "next";
import { ShieldCheck, Clock, Cookie, FileText } from "lucide-react";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";

export const metadata: Metadata = {
  title: "นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) | LOOPCORE",
  description:
    "แนวทางการเก็บรวบรวม ใช้ คุ้มครอง และระยะเวลาจัดเก็บข้อมูลส่วนบุคคลของลูกค้า LOOPCORE ตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562",
};

const RETENTION_SCHEDULE = [
  {
    category: "ภาพถ่ายบัตรประชาชนผู้ขาย Trade-in (KYC Photo)",
    period: "365 วัน (ค่าชั่วคราว)",
    basis: "ตรวจสอบตัวตนผู้ขายสินค้ามือสอง ป้องกันการรับซื้อของโจร และใช้ประกอบการตรวจสอบย้อนหลัง",
    status: "ปิดลบอัตโนมัติ (OFF)",
  },
  {
    category: "สลิปโอนเงินและหลักฐานการชำระเงิน (Payment Slip)",
    period: "5 ปี (1,825 วัน — ค่าชั่วคราว)",
    basis: "จัดทำบัญชี ภาษีอากร และตรวจสอบธุรกรรมทางการเงินตามกฎหมายบัญชีและประมวลรัษฎากร",
    status: "ปิดลบอัตโนมัติ (OFF)",
  },
  {
    category: "ทะเบียนรับซื้อของเก่าและเลขบัตรประชาชนที่เข้ารหัส (Encrypted Trade-in Ledger)",
    period: "5 ปี",
    basis: "ปฏิบัติตาม พ.ร.บ. ควบคุมการขายทอดตลาดและค้าของเก่า (เข้ารหัส AES-256-GCM พร้อม Audit Log)",
    status: "ปิดลบอัตโนมัติ (OFF)",
  },
  {
    category: "ข้อมูลคำสั่งซื้อ การรับประกัน และงานซ่อม (Orders, Warranty & Repair Logs)",
    period: "ตลอดอายุการรับประกัน + 5 ปี",
    basis: "การปฏิบัติตามสัญญาซื้อขาย การให้บริการหลังการขาย และหลักฐานทางบัญชี",
    status: "จัดเก็บตามรอบบัญชี",
  },
  {
    category: "บันทึกความยินยอมคุกกี้ (PDPA Consent Logs)",
    period: "5 ปี",
    basis: "หลักฐานการให้ความยินยอมหรือเพิกถอนความยินยอมตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล",
    status: "จัดเก็บเพื่อการตรวจสอบ",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-a text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA) • ฉบับปรับปรุง 2026-12</span>
            </div>
            <h1 className="type-h1 text-[var(--text)]">
              นโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              LOOPCORE ให้ความสำคัญกับการคุ้มครองข้อมูลส่วนบุคคลตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)
              โดยเก็บรวบรวม ใช้ และเปิดเผยข้อมูลเท่าที่จำเป็นต่อการให้บริการซื้อขาย จัดส่ง การรับประกัน งานซ่อมบำรุง
              และบริการเทิร์นของเก่า (Trade-in) อย่างโปร่งใสและตรวจสอบได้
            </p>
          </div>

          <section className="space-y-2.5 border-t border-[var(--border)] pt-5">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--primary)]" />
              <span>1. ข้อมูลที่จัดเก็บและวัตถุประสงค์การใช้งาน</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>
                ข้อมูลคำสั่งซื้อและการจัดส่ง: ชื่อ-นามสกุล เบอร์โทรศัพท์ อีเมล และที่อยู่จัดส่ง
                (ใช้สำหรับออกใบเสร็จ จัดส่งสินค้า ติดตามสถานะ และให้บริการรับประกัน)
              </li>
              <li>
                ข้อมูลยืนยันตัวตนผู้ขายในระบบเทิร์นของเก่า (KYC): ชื่อ-นามสกุล เบอร์โทรศัพท์ ภาพถ่ายบัตรประชาชน
                และเลขบัตรประชาชน 13 หลัก ตามข้อกำหนด พ.ร.บ. ควบคุมการขายทอดตลาดและค้าของเก่า
              </li>
              <li>
                การปกปิดและเข้ารหัสข้อมูลบัตรประชาชน: ระบบจัดเก็บเลขบัตรแบบปิดบังบางส่วน (Masked ID),
                เข้ารหัสเลขเต็มด้วย AES-256-GCM (จำกัดสิทธิ์ถอดรหัสเฉพาะผู้ดูแลระบบที่ได้รับอนุญาตพร้อมบันทึก Audit Log ทุกครั้ง)
                และใช้ HMAC-SHA256 Blind Index สำหรับตรวจสอบข้อมูลซ้ำโดยไม่เปิดเผยเลขจริง
              </li>
              <li>
                ข้อมูลการเชื่อมบัญชีภายนอก: หากลูกค้าเลือกเข้าสู่ระบบด้วย LINE หรือ Google ระบบจะจัดเก็บเฉพาะตัวระบุบัญชีและข้อมูลพื้นฐานที่จำเป็นตามความยินยอม
              </li>
            </ul>
          </section>

          <section className="space-y-3 border-t border-[var(--border)] pt-5">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--grade-b-text)]" />
              <span>2. ตารางระยะเวลาจัดเก็บข้อมูล (Retention Schedule)</span>
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              ระยะเวลาจัดเก็บด้านล่างเป็นค่ามาตรฐานชั่วคราว และระบบได้ปิดการทำงานของการลบไฟล์อัตโนมัติ
              (Auto-Delete OFF) ไว้จนกว่าจะได้รับการยืนยันอย่างเป็นทางการจากนักบัญชีและสำนักงานเขต/อำเภอ
            </p>

            <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg)]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)]">
                    <th className="py-3 px-4 font-semibold">ประเภทข้อมูล</th>
                    <th className="py-3 px-4 font-semibold">ระยะเวลาจัดเก็บ</th>
                    <th className="py-3 px-4 font-semibold">ฐานกฎหมาย / วัตถุประสงค์</th>
                    <th className="py-3 px-4 font-semibold">สถานะระบบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[var(--text-muted)]">
                  {RETENTION_SCHEDULE.map((row) => (
                    <tr key={row.category}>
                      <td className="py-3 px-4 font-medium text-[var(--text)]">
                        {row.category}
                      </td>
                      <td className="py-3 px-4 font-mono text-[var(--grade-b-text)] whitespace-nowrap">
                        {row.period}
                      </td>
                      <td className="py-3 px-4">{row.basis}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-0.5 rounded bg-[var(--surface-elevated)] border border-[var(--border)] text-[11px] font-medium text-[var(--text)]">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[var(--grade-c-bg)] border border-[var(--grade-c)]/40 p-3.5 text-xs text-[var(--grade-c-text)] leading-relaxed">
              หมายเหตุทางกฎหมาย: การลบไฟล์เอกสาร KYC และสลิปโอนเงินอัตโนมัติ (auto_delete_enabled)
              ถูกตั้งค่าเป็นปิด (false) ไว้เป็นการชั่วคราว เพื่อรอการยืนยันระยะเวลาจัดเก็บขั้นต่ำจากนักบัญชีและสำนักงานเขต/อำเภอที่รับผิดชอบ
            </div>
          </section>

          <section className="space-y-2.5 border-t border-[var(--border)] pt-5">
            <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
              <Cookie className="w-4 h-4 text-[var(--primary)]" />
              <span>3. ประเภทคุกกี้ที่ใช้บนเว็บไซต์</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>
                <strong className="text-[var(--text)]">คุกกี้ที่จำเป็น (Strictly Necessary Cookies):</strong>{" "}
                จำเป็นต่อการทำงานพื้นฐานของเว็บไซต์ เช่น การคงสถานะการเข้าสู่ระบบ (Session), ตะกร้าสินค้า,
                ความปลอดภัย CSRF/OAuth และความยินยอม PDPA ของคุณ (เปิดใช้งานตลอดเวลา)
              </li>
              <li>
                <strong className="text-[var(--text)]">คุกกี้เพื่อการวิเคราะห์ (Analytics Cookies):</strong>{" "}
                ใช้เพื่อวัดผลการใช้งานเว็บไซต์และปรับปรุงประสิทธิภาพหน้าร้าน (เช่น Google Analytics 4)
                ระบบจะ<strong className="text-[var(--text)]">ไม่โหลดสคริปต์และไม่ส่งข้อมูลใดๆ</strong>{" "}
                หากคุณไม่ได้กดปุ่ม &ldquo;ยอมรับทั้งหมด&rdquo; ในแบนเนอร์ตั้งค่าคุกกี้
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 border-t border-[var(--border)] pt-5">
            <h2 className="type-h2 text-[var(--text)]">
              4. สิทธิของเจ้าของข้อมูลส่วนบุคคล (Data Subject Rights)
            </h2>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              ภายใต้ พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 คุณมีสิทธิดังต่อไปนี้:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--text-muted)]">
              <li>สิทธิในการขอเข้าถึงและขอรับสำเนาข้อมูลส่วนบุคคลที่อยู่ในความรับผิดชอบของ LOOPCORE</li>
              <li>สิทธิในการขอแก้ไขข้อมูลส่วนบุคคลให้ถูกต้อง เป็นปัจจุบัน และไม่ก่อให้เกิดความเข้าใจผิด</li>
              <li>สิทธิในการขอลบ ทำลาย หรือทำให้ข้อมูลไม่สามารถระบุตัวตนได้ (ภายใต้ข้อจำกัดของกฎหมายบัญชีและ พ.ร.บ. ค้าของเก่า)</li>
              <li>สิทธิในการขอระงับการใช้ข้อมูล คัดค้านการประมวลผล และขอโอนย้ายข้อมูล</li>
              <li>สิทธิในการเพิกถอนความยินยอมคุกกี้ได้ทุกเมื่อผ่านปุ่ม &ldquo;ตั้งค่าคุกกี้ PDPA&rdquo; ที่ส่วนท้ายเว็บไซต์</li>
            </ul>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed pt-1">
              หากต้องการใช้สิทธิหรือสอบถามรายละเอียดเพิ่มเติม สามารถติดต่อเจ้าหน้าที่คุ้มครองข้อมูลส่วนบุคคลของ LOOPCORE
              ได้ทาง LINE Official: <span className="font-mono text-[var(--text)]">@loopcore</span>{" "}
              หรืออีเมล <span className="font-mono text-[var(--text)]">support@loopcore.th</span>
            </p>
          </section>
        </div>
      </main>
      <StoreFooter />
    </div>
  );
}

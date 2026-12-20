"use client";

import React, { useId, useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface GuideItem {
  id: string;
  title: string;
  body: string;
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: "socket",
    title: "จับคู่ Socket ซีพียูกับเมนบอร์ด (AM5 vs LGA1700)",
    body: "ซีพียูและเมนบอร์ดต้องใช้ Socket ตรงกันเท่านั้น เช่น AMD Ryzen 7000/9000 ใช้ AM5 ส่วน Intel Core Gen 12–14 ใช้ LGA1700 โดยระบบจะกรองและแจ้งเตือนให้อัตโนมัติหากเลือกไม่ตรงรุ่น",
  },
  {
    id: "ram",
    title: "เลือกแรม DDR4 / DDR5 และเทคนิค Dual-Channel",
    body: "แรม DDR4 และ DDR5 ใช้สล็อตต่างกันและใส่สลับกันไม่ได้ ต้องเช็กให้ตรงกับทั้งเมนบอร์ดและซีพียู แนะนำเลือกเป็นชุดคู่แบบ Dual-Channel (เช่น 2×16GB แทน 1×32GB) เพื่อให้แบนด์วิธสูงขึ้นและเล่นเกมได้ลื่นไหลกว่า",
  },
  {
    id: "psu",
    title: "คำนวณกำลังไฟ PSU และหัวไฟการ์ดจอ (12V-2x6 / 8-pin)",
    body: "ควรเผื่อกำลังไฟ PSU สูงกว่าค่ารวมของ CPU + GPU และระบบราว 35% เพื่อความเสถียรและรองรับไฟกระชาก สำหรับการ์ดจอรุ่นใหม่ที่ใช้หัวไฟ 12V-2x6 หรือ 12VHPWR แนะนำจับคู่กับ PSU มาตรฐาน ATX 3.0/3.1 เพื่อเสียบสายตรงได้ปลอดภัยกว่าสายแปลง",
  },
  {
    id: "clearance",
    title: "เช็กพื้นที่เคส ความยาวการ์ดจอ และความสูงซิงค์/หม้อน้ำ",
    body: "ก่อนยืนยันสเปคควรเช็กขนาดกายภาพ 4 จุด ได้แก่ ขนาดเมนบอร์ดที่เคสรองรับ (ATX / mATX / ITX), ความยาวการ์ดจอ (mm), ความสูงฮีตซิงก์ลม (mm) และขนาดหม้อน้ำชุดน้ำปิด AIO (240mm / 360mm) ไม่ให้เกินพื้นที่สูงสุดของเคส",
  },
  {
    id: "hybrid",
    title: "ผสมสินค้าใหม่กับ LOOP Certified เพื่อประหยัดงบอย่างมั่นใจ",
    body: "แนวทางยอดนิยมคือเลือกสินค้าใหม่ในจุดที่เน้นอายุการใช้งานยาว (เช่น PSU, SSD, เคส) แล้วผสมชิ้นส่วน LOOP Certified อย่าง CPU หรือ GPU เพื่อลดงบประมาณ ทุกชิ้นผ่าน QC Lab 32 จุด และ Stress Test 24 ชม. พร้อมประกันร้านเกรด A 90 วัน / เกรด B 60 วัน / เกรด C 30 วัน ส่วนสินค้า Clearance ไม่มีประกันร้าน (0 วัน) แต่คืนได้ภายใน 7 วัน",
  },
];

export function PcBuilderGuideAccordion({ className }: { className?: string }) {
  const baseId = useId();
  const [openIds, setOpenIds] = useState<string[]>([]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section
      aria-labelledby={`${baseId}-heading`}
      className={cn("w-full", className)}
    >
      <div className="mb-3 flex items-center gap-2.5">
        <span
          className="inline-flex size-8 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--grade-a-text)]"
          aria-hidden="true"
        >
          <BookOpen className="size-4" />
        </span>
        <div>
          <h2
            id={`${baseId}-heading`}
            className="text-base sm:text-lg font-semibold text-[var(--text)] leading-snug"
          >
            คู่มือจัดสเปคคอมเบื้องต้น
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            เช็กลิสต์สำคัญ 5 ข้อสำหรับมือใหม่ก่อนสั่งประกอบเครื่อง
          </p>
        </div>
      </div>

      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden divide-y divide-[var(--border)]">
        {GUIDE_ITEMS.map((item, index) => {
          const isOpen = openIds.includes(item.id);
          const btnId = `${baseId}-btn-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;
          const stepNumber = String(index + 1).padStart(2, "0");

          return (
            <div key={item.id}>
              <h3 className="m-0">
                <button
                  type="button"
                  id={btnId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(item.id)}
                  className="w-full min-h-12 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left text-sm font-medium text-[var(--text)] bg-transparent hover:bg-[var(--surface-elevated)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ring)] cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] shrink-0">
                      {stepNumber}
                    </span>
                    <span className="leading-snug">{item.title}</span>
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-[var(--text-muted)] transition-transform duration-[180ms]",
                      isOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </h3>

              <div
                id={panelId}
                role="region"
                aria-labelledby={btnId}
                aria-hidden={!isOpen}
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-[180ms] ease-out",
                  isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                )}
              >
                <div className="overflow-hidden">
                  <p className="px-4 sm:px-5 pb-4 pt-0.5 pl-11 sm:pl-12 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                    {item.body}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

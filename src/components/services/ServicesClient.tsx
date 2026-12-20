"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  Calendar,
  ChevronRight,
  Clock,
  Cpu,
  Search,
  ShieldCheck,
  Upload,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StatusTimeline, type WorkHistoryEntry } from "@/components/shared/StatusTimeline";
import { AlertBox } from "@/components/shared/AlertBox";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import {
  formatDate,
  formatTHB,
  REPAIR_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
} from "@/lib/format";
import { WORK_STATUS_LABELS } from "@/lib/work-status";

const SERVICE_OPTIONS = [
  { id: "custom_build", priceHint: "฿1,200 - ฿2,500", descTh: "ประกอบเครื่องใหม่ จัดสาย Airflow + จูน BIOS + Stress Test", descEn: "Full PC build, cable management, BIOS tune & stress test" },
  { id: "upgrade", priceHint: "฿500 - ฿1,200", descTh: "อัปเกรดการ์ดจอ แรม SSD CPU ชุดระบายความร้อน", descEn: "Install & tune new GPU, RAM, SSD, CPU, or AIO cooler" },
  { id: "repair", priceHint: "เช็กอาการฟรีก่อนซ่อม", descTh: "แก้ไขเปิดไม่ติด จอฟ้า ความร้อนสูง พอร์ตเสีย", descEn: "Troubleshoot boot failures, BSOD, overheating, and faults" },
  { id: "bios_flash", priceHint: "฿350 - ฿650", descTh: "แก้ไข / แฟลช BIOS เมนบอร์ด อัปเดตรองรับ CPU รุ่นใหม่", descEn: "Motherboard BIOS recovery, flash & CPU microcode update" },
  { id: "cleaning", priceHint: "฿790 - ฿1,490", descTh: "ล้างฝุ่น Ultrasonic เปลี่ยนซิลิโคน PTM7950 ทั้งระบบ", descEn: "Deep clean & PTM7950 thermal repaste for CPU/GPU" },
  { id: "diagnostic", priceHint: "฿350", descTh: "ตรวจเช็ก Benchmark, Thermal, RAM, Power Supply", descEn: "Full 32-point hardware stress & health check" },
  { id: "os_software", priceHint: "฿590", descTh: "ค่าบริการติดตั้ง (ลูกค้ามี License เอง) พร้อมลงไดรเวอร์ครบ", descEn: "OS installation service (customer provides own license) & drivers" },
] as const;

interface TrackedRecord {
  entityType: "claim" | "repair" | "trade_in" | "order" | "warranty";
  code: string;
  title: string;
  subtitle: string;
  serialNumber?: string | null;
  orderNumber?: string | null;
  slipImageUrl?: string | null;
  workStatus: string;
  timelineMode: "full" | "trade_in";
  quotedTotal?: number;
  technicianName?: string | null;
  technicianNotes?: string;
  warrantyRouting?: {
    route: string;
    labelTh: string;
    actionTh: string;
    badgeClass: string;
    isCovered: boolean;
  };
  history: WorkHistoryEntry[];
  updatedAt: string;
}

interface ClaimRecord {
  id: string;
  claim_code: string;
  serial_number?: string;
  order_number?: string;
  product_name?: string;
  issue_description: string;
  work_status: string;
  warranty_route?: string;
  created_at: string;
  history: WorkHistoryEntry[];
}

interface RepairJob {
  id: string;
  repair_code: string;
  service_type: string;
  device_description: string;
  symptom_description: string;
  appointment_date: string;
  appointment_slot: string;
  quoted_total: number;
  status: string;
  work_status?: string;
}

export function ServicesClient() {
  const searchParams = useSearchParams();
  const { lang, t, user } = useApp();

  const initialQuery = (searchParams.get("q") || "LC-20261209-4001").trim();
  const initialToken = searchParams.get("token") || "";
  const initialTab = searchParams.get("tab") === "booking" ? "booking" : "claim";
  const initialService = searchParams.get("service") || "custom_build";

  // Unified Multi-Key Tracker
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedRecords, setTrackedRecords] = useState<TrackedRecord[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const trackingResultsRef = useRef<HTMLDivElement>(null);

  // Active Tab
  const [activeTab, setActiveTab] = useState<"claim" | "booking">(initialTab);

  // Tab 1: Claim Form + Auto Warranty Lookup
  const [claimLookup, setClaimLookup] = useState("");
  const [claimOrderNumber, setClaimOrderNumber] = useState("");
  const [claimProductName, setClaimProductName] = useState("");
  const [claimIssue, setClaimIssue] = useState("");
  const [claimWarrantyId, setClaimWarrantyId] = useState<string | null>(null);
  const [claimRoutingPreview, setClaimRoutingPreview] = useState<{
    found: boolean;
    routing: { route: string; labelTh: string; actionTh: string; badgeClass: string };
    warranty?: { id: string; productName: string; serialNumber?: string; orderNumber?: string } | null;
  } | null>(null);
  const [myClaims, setMyClaims] = useState<ClaimRecord[]>([]);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  // Tab 2: Service / Repair / BIOS Flash Booking
  const [serviceType, setServiceType] = useState<string>(initialService);
  const [deviceDescription, setDeviceDescription] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [symptomDescription, setSymptomDescription] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [appointmentSlot, setAppointmentSlot] = useState("13:00 - 15:00");
  const [customerBudget, setCustomerBudget] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [submittingRepair, setSubmittingRepair] = useState(false);
  const [myRepairs, setMyRepairs] = useState<RepairJob[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const scrollToTrackingResults = () => {
    requestAnimationFrame(() => {
      const el = trackingResultsRef.current;
      if (!el) return;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "start",
      });
    });
  };

  const runTrackingSearch = async (
    queryStr: string,
    opts?: { scrollToResults?: boolean }
  ) => {
    const clean = queryStr.trim();
    if (!clean) return;
    setTrackingLoading(true);
    try {
      const tokenQ = initialToken ? `&token=${encodeURIComponent(initialToken)}` : "";
      const res = await fetch(`/api/tracking?q=${encodeURIComponent(clean)}${tokenQ}`);
      const d = await res.json();
      if (res.ok) {
        setTrackedRecords(d.records || []);
      } else {
        setTrackedRecords([]);
      }
      setHasSearched(true);
      if (opts?.scrollToResults) {
        scrollToTrackingResults();
      }
    } finally {
      setTrackingLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const cleanInitial = initialQuery.trim();
    if (!cleanInitial) return;
    const tokenQ = initialToken ? `&token=${encodeURIComponent(initialToken)}` : "";
    fetch(`/api/tracking?q=${encodeURIComponent(cleanInitial)}${tokenQ}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setTrackedRecords(d.records || []);
        setHasSearched(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialQuery, initialToken]);

  useEffect(() => {
    let active = true;
    if (!user) return;
    Promise.all([
      fetch("/api/claims").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/repairs").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([claimsData, repairsData]) => {
        if (!active) return;
        if (claimsData?.claims) setMyClaims(claimsData.claims);
        if (repairsData?.repairs) setMyRepairs(repairsData.repairs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, refreshTick]);

  const handleCheckWarrantyRoute = async () => {
    const key = claimLookup.trim() || claimOrderNumber.trim();
    if (!key) {
      toast.error("กรุณากรอก Serial Number หรือเลขออเดอร์ก่อนตรวจสอบ");
      return;
    }
    const res = await fetch(`/api/claims?lookup=${encodeURIComponent(key)}`);
    if (res.ok) {
      const d = await res.json();
      setClaimRoutingPreview(d);
      if (d.warranty) {
        setClaimWarrantyId(d.warranty.id);
        setClaimProductName(d.warranty.productName || "");
        if (d.warranty.orderNumber) setClaimOrderNumber(d.warranty.orderNumber);
      } else {
        setClaimWarrantyId(null);
      }
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("กรุณาเข้าสู่ระบบก่อนแจ้งเคลม");
      return;
    }
    setSubmittingClaim(true);
    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serialNumber: claimLookup,
          orderNumber: claimOrderNumber,
          warrantyId: claimWarrantyId,
          productName: claimProductName,
          issueDescription: claimIssue,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "ส่งเรื่องเคลมไม่สำเร็จ");
      } else {
        toast.success(json.message);
        setClaimIssue("");
        setSearchQuery(json.claim.claim_code);
        runTrackingSearch(json.claim.claim_code);
        setRefreshTick((n) => n + 1);
      }
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("bucket", "repairs");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const json = await res.json();
    if (res.ok) {
      setPhotos((prev) => [...prev, json.url]);
      toast.success(t("อัปโหลดรูปสำเร็จ", "Photo uploaded"));
    } else {
      toast.error(json.error || "Upload error");
    }
  };

  const handleSubmitRepair = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error(t("กรุณาเข้าสู่ระบบก่อนจองบริการ", "Please sign in first"));
      return;
    }
    setSubmittingRepair(true);
    try {
      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceType,
          deviceDescription,
          serialNumber,
          symptomDescription,
          appointmentDate,
          appointmentSlot,
          customerBudget: customerBudget ? Number(customerBudget) : null,
          photos,
        }),
      });
      const json = await res.json();
      if (!res.ok) toast.error(json.error || "Failed");
      else {
        toast.success(json.message);
        setDeviceDescription("");
        setSerialNumber("");
        setSymptomDescription("");
        setPhotos([]);
        setSearchQuery(json.repair.repair_code);
        runTrackingSearch(json.repair.repair_code);
        setRefreshTick((n) => n + 1);
      }
    } finally {
      setSubmittingRepair(false);
    }
  };

  const handleQuoteDecision = async (repairId: string, approve: boolean) => {
    const res = await fetch("/api/repairs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ repairId, approve }),
    });
    const json = await res.json();
    if (res.ok) {
      toast.success(json.message);
      setRefreshTick((n) => n + 1);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Hero & Unified Multi-Key Status Search */}
        <section
          id="track"
          className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 sm:p-8 space-y-5 scroll-mt-24"
        >
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full badge-grade-b text-xs font-semibold">
              <Wrench className="w-3.5 h-3.5" />
              <span>ศูนย์ซ่อม เคลม และติดตามสถานะ</span>
            </span>
            <h1 className="type-h1 text-[var(--text)]">
              {t("ซ่อม & ติดตามสถานะ", "Repairs, Claims & Status Center")}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              ค้นหาได้ทันทีด้วยเลขออเดอร์, Serial Number, เลขเคลม `LC-`, เลขงานซ่อม `REP-` หรือเลขเทิร์น `TI-` พร้อมแยกเส้นทางตามประกันอัตโนมัติ
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runTrackingSearch(searchQuery);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="ค้นหาสถานะด้วยรหัสเคลม งานซ่อม เทิร์น ออเดอร์ หรือ Serial Number"
                placeholder="กรอก LC-..., REP-..., TI-..., เลขออเดอร์ หรือ Serial Number"
                className="w-full pl-10 pr-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border-strong)] text-sm font-mono text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
            </div>
            <Button type="submit" size="lg" disabled={trackingLoading} className="cursor-pointer shrink-0">
              {trackingLoading ? "กำลังค้นหา..." : "ค้นหาสถานะ"}
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[var(--text-muted)]">ตัวอย่างค้นหาเร็ว:</span>
            {["LC-20261209-4001", "REP-20261128-3001", "TI-20261127-2001", "LC-GPU-3080-USED-SN1001"].map(
              (sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setSearchQuery(sample);
                    runTrackingSearch(sample);
                  }}
                  className="px-2.5 py-1 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] font-mono text-[var(--text)] cursor-pointer"
                >
                  {sample}
                </button>
              )
            )}
          </div>

          {/* Search Results */}
          {hasSearched && (
            <div
              ref={trackingResultsRef}
              className="loop-drawer-in space-y-4 pt-2 border-t border-[var(--border)] scroll-mt-28"
            >
              {trackedRecords.length === 0 ? (
                <AlertBox variant="info" title="ไม่พบรายการที่ค้นหา">
                  <p className="text-xs">
                    กรุณาตรวจสอบตัวสะกดของรหัส `LC-`, `REP-`, `TI-`, เลขออเดอร์ หรือ Serial Number อีกครั้ง
                  </p>
                </AlertBox>
              ) : (
                trackedRecords.map((rec) => (
                  <div
                    key={`${rec.entityType}-${rec.code}`}
                    className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm text-[var(--text)] font-semibold">
                          {rec.code}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold badge-grade-b">
                          {WORK_STATUS_LABELS[rec.workStatus]?.labelTh || rec.workStatus}
                        </span>
                        {rec.warrantyRouting && (
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${rec.warrantyRouting.badgeClass}`}>
                            {rec.warrantyRouting.labelTh}
                          </span>
                        )}
                      </div>
                      {rec.serialNumber && (
                        <span className="text-xs font-mono text-[var(--text-muted)]">
                          S/N: {rec.serialNumber}
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="font-semibold text-[var(--text)]">{rec.title}</div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">{rec.subtitle}</p>
                      {rec.warrantyRouting && (
                        <p className="text-xs text-[var(--grade-a-text)] mt-1">
                          แนวทางดำเนินการ: {rec.warrantyRouting.actionTh}
                        </p>
                      )}
                      {rec.technicianNotes && (
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          บันทึกช่าง: {rec.technicianNotes}
                        </p>
                      )}
                    </div>

                    {rec.slipImageUrl && (
                      <div className="rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] p-3 flex items-center gap-3">
                        <Image
                          src={rec.slipImageUrl}
                          alt={`หลักฐานการโอนเงิน ${rec.code}`}
                          width={128}
                          height={128}
                          unoptimized
                          className="max-h-32 w-auto rounded-[var(--radius-btn)] border border-[var(--border)] object-contain"
                        />
                        <div className="text-xs text-[var(--text-muted)]">
                          หลักฐานสลิปการโอนเงินสำหรับคำสั่งซื้อ {rec.code}
                        </div>
                      </div>
                    )}

                    <StatusTimeline
                      mode={rec.timelineMode}
                      currentStatus={rec.workStatus}
                      history={rec.history}
                    />
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* Action Tabs: 1) Warranty Claim with Auto Routing, 2) Repair & BIOS Flash Booking */}
        <section className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("claim")}
              className={`loop-press px-4 py-2.5 rounded-[var(--radius-btn)] text-sm font-semibold border cursor-pointer ${
                activeTab === "claim"
                  ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)]"
                  : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)]"
              }`}
            >
              แจ้งเคลมประกัน (แยกเส้นทางอัตโนมัติ)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("booking")}
              className={`loop-press px-4 py-2.5 rounded-[var(--radius-btn)] text-sm font-semibold border cursor-pointer ${
                activeTab === "booking"
                  ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)]"
                  : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)]"
              }`}
            >
              จองคิวประกอบ / ซ่อม / อัปเกรด / แฟลช BIOS
            </button>
          </div>

          {activeTab === "claim" ? (
            <div key="claim-tab" className="loop-tab-in grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleSubmitClaim}
                className="lg:col-span-7 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-4"
              >
                <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[var(--grade-a-text)]" />
                  <span>เปิดใบแจ้งเคลม (Auto Warranty Routing)</span>
                </h2>

                {!user && (
                  <AlertBox variant="info" title="กรุณาเข้าสู่ระบบก่อนเปิดใบเคลม">
                    <Button asChild size="sm" variant="outline" className="mt-1">
                      <Link href="/account">เข้าสู่ระบบ</Link>
                    </Button>
                  </AlertBox>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">Serial Number หรือรหัสประกัน</label>
                    <input
                      type="text"
                      value={claimLookup}
                      onChange={(e) => setClaimLookup(e.target.value)}
                      placeholder="เช่น LC-GPU-3080-USED-SN1001"
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">เลขออเดอร์ (ถ้ามี)</label>
                    <input
                      type="text"
                      value={claimOrderNumber}
                      onChange={(e) => setClaimOrderNumber(e.target.value)}
                      placeholder="LC-YYYYMMDD-XXXX"
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCheckWarrantyRoute}
                    className="cursor-pointer"
                  >
                    ตรวจสอบสิทธิ์ประกันและเส้นทางอัตโนมัติ
                  </Button>
                </div>

                {claimRoutingPreview && (
                  <AlertBox
                    variant={claimRoutingPreview.found ? "success" : "warning"}
                    title={claimRoutingPreview.routing.labelTh}
                  >
                    <p className="text-xs">{claimRoutingPreview.routing.actionTh}</p>
                  </AlertBox>
                )}

                <div>
                  <label className="text-xs text-[var(--text-muted)]">ชื่อรุ่นสินค้า</label>
                  <input
                    type="text"
                    required
                    value={claimProductName}
                    onChange={(e) => setClaimProductName(e.target.value)}
                    placeholder="เช่น ASUS TUF RTX 3080 10GB"
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>

                <div>
                  <label className="text-xs text-[var(--text-muted)]">อาการเสียที่พบ</label>
                  <textarea
                    required
                    rows={3}
                    value={claimIssue}
                    onChange={(e) => setClaimIssue(e.target.value)}
                    placeholder="อธิบายอาการที่พบ เช่น พัดลมดัง เปิดไม่ขึ้นภาพ..."
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submittingClaim || !user}
                  className="w-full h-11 cursor-pointer"
                >
                  {submittingClaim ? "กำลังบันทึกใบเคลม..." : "ส่งเรื่องแจ้งเคลม"}
                </Button>
              </form>

              {/* Customer's Claims */}
              <div className="lg:col-span-5 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-4">
                <h3 className="font-semibold text-[var(--text)] text-base">รายการเคลมของคุณ</h3>
                {!user ? (
                  <p className="text-xs text-[var(--text-muted)]">เข้าสู่ระบบเพื่อดูประวัติการแจ้งเคลม</p>
                ) : myClaims.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">ยังไม่มีรายการแจ้งเคลมในบัญชีนี้</p>
                ) : (
                  <div className="space-y-3">
                    {myClaims.map((c) => {
                      const isActive = trackedRecords.some(
                        (rec) =>
                          rec.entityType === "claim" &&
                          rec.code.trim().toUpperCase() === c.claim_code.trim().toUpperCase()
                      );
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            const code = c.claim_code.trim();
                            setSearchQuery(code);
                            runTrackingSearch(code, { scrollToResults: true });
                          }}
                          aria-label={`ตรวจสอบสถานะใบเคลม ${c.claim_code}${c.product_name ? ` ${c.product_name}` : ""}`}
                          aria-pressed={isActive}
                          className={`group w-full text-left rounded-[var(--radius-btn)] p-3.5 space-y-1.5 border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] ${
                            isActive
                              ? "bg-[var(--surface-elevated)] border-[var(--border-strong)]"
                              : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[var(--grade-b-text)] group-hover:underline">
                              {c.claim_code}
                            </span>
                            <span className="text-[11px] font-semibold text-[var(--grade-a-text)]">
                              {WORK_STATUS_LABELS[c.work_status]?.labelTh || c.work_status}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-[var(--text)]">
                            {c.product_name}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {c.issue_description}
                          </div>
                          <div className="flex items-center justify-end gap-1 pt-1 text-[11px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text)]">
                            <span>ดูไทม์ไลน์ 7 ขั้น</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div key="booking-tab" className="loop-step-advance grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Service Booking Form (includes bios_flash moved from Trade-in) */}
              <form
                onSubmit={handleSubmitRepair}
                className="lg:col-span-7 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5"
              >
                <h2 className="type-h2 text-[var(--text)] flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-[var(--text)]" />
                  <span>จองคิวบริการประกอบ / ซ่อม / อัปเกรด / แฟลช BIOS</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SERVICE_OPTIONS.map((opt) => {
                    const label = SERVICE_TYPE_LABELS[opt.id];
                    const active = serviceType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setServiceType(opt.id)}
                        className={`p-3.5 rounded-[var(--radius-btn)] text-left border transition cursor-pointer ${
                          active
                            ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--text)]"
                            : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]"
                        }`}
                      >
                        <div className="font-semibold text-xs sm:text-sm text-[var(--text)]">
                          {lang === "th" ? label.th : label.en}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-1">
                          {lang === "th" ? opt.descTh : opt.descEn}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--grade-a-text)] mt-1.5">
                          {opt.priceHint}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">รุ่นเครื่อง / อุปกรณ์</label>
                    <input
                      type="text"
                      required
                      value={deviceDescription}
                      onChange={(e) => setDeviceDescription(e.target.value)}
                      placeholder="เช่น Mainboard ASUS B650M / Custom PC"
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">Serial Number (ถ้ามี)</label>
                    <input
                      type="text"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      placeholder="S/N อุปกรณ์"
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[var(--text-muted)]">อาการหรือรายละเอียดงานที่ต้องการ</label>
                  <textarea
                    required
                    rows={3}
                    value={symptomDescription}
                    onChange={(e) => setSymptomDescription(e.target.value)}
                    placeholder="เช่น แฟลช BIOS รองรับ Ryzen 9000 / เปิดไม่ติด / ประกอบจัดสาย..."
                    className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[var(--grade-b-text)]" />
                      วันนัดหมาย
                    </label>
                    <input
                      type="date"
                      required
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[var(--text)]" />
                      ช่วงเวลา
                    </label>
                    <select
                      value={appointmentSlot}
                      onChange={(e) => setAppointmentSlot(e.target.value)}
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                    >
                      <option value="10:30 - 12:30">10:30 - 12:30</option>
                      <option value="13:00 - 15:00">13:00 - 15:00</option>
                      <option value="15:30 - 17:30">15:30 - 17:30</option>
                      <option value="18:00 - 20:00">18:00 - 20:00</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-[var(--text-muted)]">งบประมาณเบื้องต้น (฿)</label>
                    <input
                      type="number"
                      value={customerBudget}
                      onChange={(e) => setCustomerBudget(e.target.value)}
                      placeholder="1500"
                      className="w-full mt-1 px-3 py-2.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm font-mono text-[var(--text)]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="px-4 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-dashed border-[var(--border)] hover:border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4 text-[var(--text)]" />
                    <span>อัปโหลดรูปอาการ / ตัวเครื่อง</span>
                    <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                  </label>
                  {photos.map((url, idx) => (
                    <Image
                      key={idx}
                      src={url}
                      alt="Repair"
                      width={96}
                      height={96}
                      unoptimized
                      className="w-12 h-12 rounded-[var(--radius-btn)] object-cover border border-[var(--border)]"
                    />
                  ))}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submittingRepair || !user}
                  className="w-full h-11 cursor-pointer"
                >
                  {submittingRepair ? "กำลังบันทึก..." : "ยืนยันจองคิวบริการ"}
                </Button>
              </form>

              {/* Customer's Repair History */}
              <div className="lg:col-span-5 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-6 space-y-4">
                <h3 className="font-semibold text-[var(--text)] text-base">ประวัติการจองบริการของคุณ</h3>
                {!user ? (
                  <p className="text-xs text-[var(--text-muted)]">เข้าสู่ระบบเพื่อดูประวัติงานบริการของคุณ</p>
                ) : myRepairs.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">ยังไม่มีประวัติการจองบริการ</p>
                ) : (
                  <div className="space-y-3">
                    {myRepairs.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery(r.repair_code);
                              runTrackingSearch(r.repair_code);
                            }}
                            className="font-mono text-xs font-bold text-[var(--grade-b-text)] hover:underline cursor-pointer"
                          >
                            {r.repair_code}
                          </button>
                          <span className="text-[11px] font-semibold text-[var(--grade-a-text)]">
                            {REPAIR_STATUS_LABELS[r.status]?.[lang] || r.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[var(--text)]">{r.device_description}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {formatDate(r.appointment_date, lang)} • {r.appointment_slot} •{" "}
                          <span className="font-mono">{formatTHB(r.quoted_total)}</span>
                        </div>
                        {r.status === "awaiting_approval" && (
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleQuoteDecision(r.id, true)}
                              className="cursor-pointer text-xs"
                            >
                              อนุมัติซ่อม
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleQuoteDecision(r.id, false)}
                              className="cursor-pointer text-xs text-[var(--danger-text)]"
                            >
                              ยกเลิกซ่อม
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      <StoreFooter />
    </div>
  );
}

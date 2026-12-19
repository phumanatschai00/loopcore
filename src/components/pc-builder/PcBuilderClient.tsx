"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Bookmark,
  Box,
  Check,
  CheckCircle2,
  CircuitBoard,
  Clock,
  Copy,
  Cpu,
  Fan,
  Gamepad2,
  HardDrive,
  MemoryStick,
  Minus,
  Monitor,
  MonitorPlay,
  Palette,
  Plus,
  Search,
  Send,
  Share2,
  ShoppingCart,
  Sparkles,
  Trash2,
  Wrench,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { StoreNavbar } from "@/components/layout/StoreNavbar";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AlertBox } from "@/components/shared/AlertBox";
import { StickyCtaBar } from "@/components/shared/StickyCtaBar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import {
  evaluatePcCompatibility,
  type BuilderSlotKey,
  type CompatibilityCheckStatus,
  type PcPartItem,
} from "@/lib/pc-compatibility";
import {
  calculateBuilderAddons,
  decodeBuildShareParams,
  DEFAULT_BUILDER_ADDONS,
  DEFAULT_SHIP_SCHEDULE_CONFIG,
  encodeBuildShareParams,
  evaluateCandidateForSlot,
  findCertifiedSavings,
  formatBuildSummaryForLine,
  generateRecommendedBuild,
  type BuilderAddonsState,
  type BuilderUseCase,
  type ShipScheduleConfig,
} from "@/lib/pc-builder-advisor";

const SLOTS: Array<{
  key: BuilderSlotKey;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "cpu", labelTh: "ซีพียู (CPU)", labelEn: "Processor (CPU)", shortTh: "ซีพียู", icon: Cpu },
  {
    key: "mainboard",
    labelTh: "เมนบอร์ด (Mainboard)",
    labelEn: "Motherboard",
    shortTh: "เมนบอร์ด",
    icon: CircuitBoard,
  },
  {
    key: "ram",
    labelTh: "หน่วยความจำ (RAM)",
    labelEn: "Memory (RAM)",
    shortTh: "แรม",
    icon: MemoryStick,
  },
  {
    key: "gpu",
    labelTh: "การ์ดจอ (GPU)",
    labelEn: "Graphics Card (GPU)",
    shortTh: "การ์ดจอ",
    icon: Gamepad2,
  },
  {
    key: "storage",
    labelTh: "พื้นที่เก็บข้อมูล (SSD)",
    labelEn: "NVMe SSD Storage",
    shortTh: "SSD / เก็บข้อมูล",
    icon: HardDrive,
  },
  {
    key: "cooling",
    labelTh: "ชุดระบายความร้อน (Cooling)",
    labelEn: "CPU Cooler",
    shortTh: "ระบายความร้อน",
    icon: Fan,
  },
  {
    key: "psu",
    labelTh: "พาวเวอร์ซัพพลาย (PSU)",
    labelEn: "Power Supply (PSU)",
    shortTh: "พาวเวอร์ซัพพลาย",
    icon: Zap,
  },
  {
    key: "case",
    labelTh: "เคสคอมพิวเตอร์ (Case)",
    labelEn: "PC Chassis (Case)",
    shortTh: "เคส",
    icon: Box,
  },
  {
    key: "monitor",
    labelTh: "จอมอนิเตอร์ (Monitor)",
    labelEn: "Monitor (Optional)",
    shortTh: "จอมอนิเตอร์",
    icon: Monitor,
  },
];

const BUDGET_PRESETS = [
  { label: "15K", value: 15000 },
  { label: "25K", value: 25000 },
  { label: "35K", value: 35000 },
  { label: "50K", value: 50000 },
  { label: "80K+", value: 80000 },
];

const USE_CASE_PRESETS: Array<{
  id: BuilderUseCase;
  titleTh: string;
  subtitleTh: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "gaming",
    titleTh: "เล่นเกม (Gaming)",
    subtitleTh: "เน้นเฟรมเรตสูง + X3D/การ์ดจอแรง",
    icon: Gamepad2,
  },
  {
    id: "streaming",
    titleTh: "สตรีม (Streaming)",
    subtitleTh: "หลายคอร์ + NVENC + SSD เร็ว",
    icon: MonitorPlay,
  },
  {
    id: "creator",
    titleTh: "กราฟิก & ตัดต่อ",
    subtitleTh: "SSD 2TB + ระบายความร้อนเต็มระบบ",
    icon: Palette,
  },
];

function getPartSpecChips(part: PcPartItem): string[] {
  const m = part.compatibility_meta || {};
  const chips: string[] = [];
  if (m.socket) chips.push(`Socket ${String(m.socket)}`);
  if (m.ram_type || m.memory_type) chips.push(String(m.ram_type || m.memory_type));
  if (m.form_factor) chips.push(String(m.form_factor));
  if (Array.isArray(m.supported_form_factors)) {
    chips.push(`รองรับ ${(m.supported_form_factors as string[]).join("/")}`);
  }
  if (m.length_mm) chips.push(`ยาว ${m.length_mm}mm`);
  if (m.max_gpu_length_mm) chips.push(`GPU สูงสุด ${m.max_gpu_length_mm}mm`);
  if (m.radiator_mm) chips.push(`หม้อน้ำ ${m.radiator_mm}mm`);
  if (m.cooler_height_mm) chips.push(`สูง ${m.cooler_height_mm}mm`);
  if (m.max_cooler_height_mm) chips.push(`ซิงค์สูงสุด ${m.max_cooler_height_mm}mm`);
  if (m.wattage) chips.push(`${m.wattage}W`);
  if (m.power_connector) chips.push(String(m.power_connector));
  if (m.capacity_gb) chips.push(`${m.capacity_gb}GB`);
  return chips.slice(0, 3);
}

function CheckStatusIcon({ status }: { status: CompatibilityCheckStatus }) {
  if (status === "pass") {
    return <CheckCircle2 className="w-4 h-4 text-[var(--grade-a-text)] shrink-0" />;
  }
  if (status === "warning") {
    return <AlertTriangle className="w-4 h-4 text-[var(--grade-c-text)] shrink-0" />;
  }
  if (status === "error") {
    return <XCircle className="w-4 h-4 text-[var(--danger-text)] shrink-0" />;
  }
  return <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" />;
}

function PartImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Cpu className="w-7 h-7 text-[var(--text-muted)] opacity-60" />;
  }

  const isOfficialPhoto =
    src.startsWith("/images/products/") ||
    (src.startsWith("/images/hardware/") &&
      !src.startsWith("/images/hardware/used/") &&
      src.endsWith(".webp"));
  const resolvedClassName = isOfficialPhoto
    ? `${className ?? ""} object-contain p-1.5`.trim()
    : className;

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="160px"
      unoptimized={src.startsWith("data:") || src.startsWith("/api/")}
      onError={() => setFailed(true)}
      className={resolvedClassName}
    />
  );
}

export interface PcBuilderClientProps {
  initialParts: PcPartItem[];
  initialSharedBuild?: Record<string, unknown> | null;
}

interface SharedBuildPayload {
  share_code?: string;
  build_name?: string;
  budget?: number | null;
  selected_parts?: Record<string, { id?: string; sku?: string }>;
  addons?: Partial<BuilderAddonsState>;
  customer_notes?: string;
}

function computeInitialBuilderState(
  initialParts: PcPartItem[],
  initialSharedBuild: Record<string, unknown> | null | undefined,
  urlBuildCode: string | null,
  urlPartsParam: string | null,
  urlAddonsParam: string | null,
  urlBudgetParam: string | null
) {
  const parsedBudget = Number(urlBudgetParam || 60000);
  const fallbackBudget = Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 60000;

  if (initialSharedBuild && initialParts.length > 0) {
    const sb = initialSharedBuild as SharedBuildPayload;
    const hydrated: Partial<Record<BuilderSlotKey, PcPartItem | null>> = {};
    for (const [slot, val] of Object.entries(sb.selected_parts || {})) {
      const match = initialParts.find(
        (p) => (val?.sku && p.sku === val.sku) || (val?.id && p.id === val.id)
      );
      if (match) hydrated[slot as BuilderSlotKey] = match;
    }
    return {
      startMode: "custom" as const,
      selected: hydrated,
      buildName: sb.build_name || "สเปกคอม LOOPCORE ของฉัน",
      budget: sb.budget ? Number(sb.budget) : fallbackBudget,
      addons: sb.addons ? { ...DEFAULT_BUILDER_ADDONS, ...sb.addons } : DEFAULT_BUILDER_ADDONS,
      customerNotes: sb.customer_notes || "",
      activeShareCode: sb.share_code || urlBuildCode,
      budgetNoteTh: null as string | null,
    };
  }

  if (urlPartsParam && initialParts.length > 0) {
    const decoded = decodeBuildShareParams(urlPartsParam, urlAddonsParam, initialParts);
    return {
      startMode: "custom" as const,
      selected: decoded.selected,
      buildName: "สเปกคอม LOOPCORE ของฉัน",
      budget: fallbackBudget,
      addons: decoded.addons,
      customerNotes: "",
      activeShareCode: urlBuildCode,
      budgetNoteTh: null as string | null,
    };
  }

  if (urlBudgetParam && Number(urlBudgetParam) > 0 && initialParts.length > 0) {
    const rec = generateRecommendedBuild(initialParts, {
      mode: "budget",
      budget: Number(urlBudgetParam),
    });
    return {
      startMode: "budget" as const,
      selected: rec.selected,
      buildName: rec.buildName,
      budget: rec.targetBudget,
      addons: DEFAULT_BUILDER_ADDONS,
      customerNotes: "",
      activeShareCode: urlBuildCode,
      budgetNoteTh: rec.budgetNoteTh,
    };
  }

  return {
    startMode: "budget" as const,
    selected: {} as Partial<Record<BuilderSlotKey, PcPartItem | null>>,
    buildName: "สเปกคอม LOOPCORE ของฉัน",
    budget: fallbackBudget,
    addons: DEFAULT_BUILDER_ADDONS,
    customerNotes: "",
    activeShareCode: urlBuildCode,
    budgetNoteTh: null as string | null,
  };
}

export function PcBuilderClient({
  initialParts,
  initialSharedBuild = null,
}: PcBuilderClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t, user, addToCart } = useApp();

  const urlBudgetParam = searchParams.get("budget");
  const urlBuildCode = searchParams.get("build");
  const urlPartsParam = searchParams.get("parts");
  const urlAddonsParam = searchParams.get("addons");

  const [initialState] = useState(() =>
    computeInitialBuilderState(
      initialParts,
      initialSharedBuild,
      urlBuildCode,
      urlPartsParam,
      urlAddonsParam,
      urlBudgetParam
    )
  );

  const [startMode, setStartMode] = useState<"budget" | "use_case" | "custom">(
    initialState.startMode
  );
  const [parts, setParts] = useState<PcPartItem[]>(initialParts);
  const [selected, setSelected] = useState<Partial<Record<BuilderSlotKey, PcPartItem | null>>>(
    initialState.selected
  );
  const [budget, setBudget] = useState<number>(initialState.budget);
  const [buildName, setBuildName] = useState(initialState.buildName);
  const [customerNotes, setCustomerNotes] = useState(initialState.customerNotes);
  const [addons, setAddons] = useState<BuilderAddonsState>(initialState.addons);
  const [budgetNoteTh, setBudgetNoteTh] = useState<string | null>(initialState.budgetNoteTh);
  const [activeShareCode, setActiveShareCode] = useState<string | null>(
    initialState.activeShareCode
  );

  const [activeSlot, setActiveSlot] = useState<BuilderSlotKey>("cpu");
  const [conditionFilter, setConditionFilter] = useState<
    "all" | "new" | "used_certified" | "clearance"
  >("all");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<"recommended" | "price_asc" | "price_desc">(
    "recommended"
  );
  const [hideIncompatible, setHideIncompatible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shipScheduleConfig, setShipScheduleConfig] = useState<ShipScheduleConfig>(
    DEFAULT_SHIP_SCHEDULE_CONFIG
  );

  useEffect(() => {
    let active = true;
    fetch("/api/store-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.shippingConfig) return;
        const sc = d.shippingConfig as {
          cutoff_time?: string;
          closed_weekdays?: number[];
          holidays?: string[];
        };
        setShipScheduleConfig({
          cutoffTimeBkk: sc.cutoff_time || DEFAULT_SHIP_SCHEDULE_CONFIG.cutoffTimeBkk,
          closedWeekdays: Array.isArray(sc.closed_weekdays)
            ? sc.closed_weekdays
            : DEFAULT_SHIP_SCHEDULE_CONFIG.closedWeekdays,
          holidayDates: Array.isArray(sc.holidays)
            ? sc.holidays
            : DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const sbCode = (initialSharedBuild as SharedBuildPayload | null)?.share_code;
    const needsShareFetch = Boolean(urlBuildCode && urlBuildCode !== sbCode);
    const needsPartsFetch = parts.length === 0;
    if (!needsShareFetch && !needsPartsFetch) return;

    let active = true;
    const apiUrl = urlBuildCode
      ? `/api/pc-builds?shareCode=${encodeURIComponent(urlBuildCode)}`
      : "/api/pc-builds";

    fetch(apiUrl)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const loadedParts: PcPartItem[] = d.parts || [];
        setParts(loadedParts);

        if (d.sharedBuild && loadedParts.length > 0) {
          const sb = d.sharedBuild as SharedBuildPayload;
          const hydrated: Partial<Record<BuilderSlotKey, PcPartItem | null>> = {};
          for (const [slot, val] of Object.entries(sb.selected_parts || {})) {
            const match = loadedParts.find(
              (p) => (val?.sku && p.sku === val.sku) || (val?.id && p.id === val.id)
            );
            if (match) hydrated[slot as BuilderSlotKey] = match;
          }
          setSelected(hydrated);
          if (sb.build_name) setBuildName(sb.build_name);
          if (sb.budget) setBudget(Number(sb.budget));
          if (sb.addons) setAddons({ ...DEFAULT_BUILDER_ADDONS, ...sb.addons });
          if (sb.customer_notes) setCustomerNotes(sb.customer_notes);
          if (sb.share_code) setActiveShareCode(sb.share_code);
          setStartMode("custom");
        } else if (urlPartsParam && loadedParts.length > 0) {
          const decoded = decodeBuildShareParams(urlPartsParam, urlAddonsParam, loadedParts);
          setSelected(decoded.selected);
          setAddons(decoded.addons);
          setStartMode("custom");
        } else if (urlBudgetParam && Number(urlBudgetParam) > 0 && loadedParts.length > 0) {
          const rec = generateRecommendedBuild(loadedParts, {
            mode: "budget",
            budget: Number(urlBudgetParam),
          });
          setSelected(rec.selected);
          setBuildName(rec.buildName);
          setBudget(rec.targetBudget);
          setBudgetNoteTh(rec.budgetNoteTh);
          setStartMode("budget");
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    urlBuildCode,
    urlPartsParam,
    urlAddonsParam,
    urlBudgetParam,
    initialSharedBuild,
    parts.length,
  ]);

  const report = useMemo(() => evaluatePcCompatibility(selected), [selected]);
  const addonCalc = useMemo(
    () => calculateBuilderAddons(addons, selected, undefined, shipScheduleConfig),
    [addons, selected, shipScheduleConfig]
  );
  const grandTotal = report.totalPrice + addonCalc.totalAddonFee;

  const savingsAdvisor = useMemo(
    () => findCertifiedSavings(selected, parts),
    [selected, parts]
  );

  const activeSlotMeta = useMemo(
    () => SLOTS.find((s) => s.key === activeSlot) ?? SLOTS[0],
    [activeSlot]
  );

  const slotCandidates = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const base = parts.filter((p) => {
      if (p.pc_builder_role !== activeSlot) return false;
      if (conditionFilter !== "all" && p.condition_type !== conditionFilter) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.name_th} ${p.brand} ${p.sku} ${JSON.stringify(
          p.compatibility_meta || {}
        )}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const evaluated = base
      .map((cand) => ({
        part: cand,
        evalResult: evaluateCandidateForSlot(selected, activeSlot, cand),
      }))
      .filter((item) => (!hideIncompatible ? true : item.evalResult.isCompatible));

    if (sortOrder === "price_asc") {
      evaluated.sort((a, b) => a.part.sale_price - b.part.sale_price);
    } else if (sortOrder === "price_desc") {
      evaluated.sort((a, b) => b.part.sale_price - a.part.sale_price);
    } else {
      // Compatible first, then keep natural order
      evaluated.sort((a, b) => Number(b.evalResult.isCompatible) - Number(a.evalResult.isCompatible));
    }
    return evaluated;
  }, [parts, activeSlot, conditionFilter, catalogSearch, sortOrder, hideIncompatible, selected]);

  const budgetPct = budget > 0 ? Math.min(100, Math.round((grandTotal / budget) * 100)) : 0;

  const handleSelectSlotTab = (slotKey: BuilderSlotKey) => {
    setActiveSlot(slotKey);
    setCatalogSearch("");
  };

  const handleToggleCandidate = (cand: PcPartItem) => {
    const isCurrentlySelected = selected[activeSlot]?.id === cand.id;
    if (isCurrentlySelected) {
      setSelected((prev) => ({ ...prev, [activeSlot]: null }));
      setActiveShareCode(null);
      toast.info(t(`นำ ${cand.name_th} ออกจากสเปกแล้ว`, `Removed ${cand.name}`));
      return;
    }

    setSelected((prev) => ({ ...prev, [activeSlot]: cand }));
    setActiveShareCode(null);
    toast.success(
      t(
        `เพิ่มสินค้าในหมวดหมู่ ${activeSlotMeta.shortTh} แล้ว`,
        `Added to ${activeSlotMeta.labelEn}`
      )
    );
  };

  const handleApplyBudgetBuild = (targetBudget: number) => {
    if (parts.length === 0) return;
    const rec = generateRecommendedBuild(parts, { mode: "budget", budget: targetBudget });
    setSelected(rec.selected);
    setBuildName(rec.buildName);
    setBudget(rec.targetBudget);
    setBudgetNoteTh(rec.budgetNoteTh);
    setActiveShareCode(null);
    toast.success(rec.descriptionTh);
  };

  const handleApplyUseCaseBuild = (useCase: BuilderUseCase) => {
    if (parts.length === 0) return;
    const rec = generateRecommendedBuild(parts, { mode: "use_case", useCase });
    setSelected(rec.selected);
    setBuildName(rec.buildName);
    setBudget(rec.targetBudget);
    setBudgetNoteTh(rec.budgetNoteTh);
    setActiveShareCode(null);
    toast.success(rec.descriptionTh);
  };

  const buildCompactPayload = () => {
    const compactParts: Record<string, { id: string; sku: string; name: string; price: number }> =
      {};
    for (const [k, v] of Object.entries(selected)) {
      if (v) {
        compactParts[k] = {
          id: v.id,
          sku: v.sku,
          name: v.name_th,
          price: v.sale_price,
        };
      }
    }
    return compactParts;
  };

  const handleSaveOrSubmit = async (status: "saved" | "submitted_for_review") => {
    if (!user) {
      toast.error(t("กรุณาเข้าสู่ระบบก่อนบันทึกหรือส่งประเมินสเปก", "Please sign in first"));
      router.push("/account");
      return;
    }
    if (report.partCount === 0) {
      toast.error(t("กรุณาเลือกอุปกรณ์อย่างน้อย 1 ชิ้น", "Select at least 1 component"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/pc-builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildName,
          budget,
          selectedParts: buildCompactPayload(),
          totalPrice: grandTotal,
          estimatedWattage: report.estimatedWattage,
          compatibilityWarnings: report.issues,
          addons,
          status,
          action: status === "submitted_for_review" ? "review" : "save",
          customerNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || "Error");
      } else {
        if (json.shareCode) setActiveShareCode(json.shareCode);
        toast.success(json.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const createOrGetShareUrl = async (): Promise<string> => {
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    if (activeShareCode) {
      return `${origin}/pc-builder?build=${activeShareCode}`;
    }

    const fallbackParams = encodeBuildShareParams(selected, addons);
    const fallbackUrl = `${origin}/pc-builder${fallbackParams ? `?${fallbackParams}` : ""}`;

    try {
      const res = await fetch("/api/pc-builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buildName: buildName || "สเปกคอม LOOPCORE",
          budget,
          selectedParts: buildCompactPayload(),
          totalPrice: grandTotal,
          estimatedWattage: report.estimatedWattage,
          compatibilityWarnings: report.issues,
          addons,
          action: "share",
          customerNotes,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.shareCode) {
          setActiveShareCode(json.shareCode);
          return `${origin}/pc-builder?build=${json.shareCode}`;
        }
      }
    } catch {
      // fall back to stateless query URL
    }
    return fallbackUrl;
  };

  const handleCopyShareLink = async () => {
    if (report.partCount === 0) {
      toast.error(t("กรุณาเลือกอุปกรณ์อย่างน้อย 1 ชิ้นก่อนแชร์", "Select at least 1 part to share"));
      return;
    }
    setSharing(true);
    try {
      const url = await createOrGetShareUrl();
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      toast.success("คัดลอกลิงก์แชร์สเปกแล้ว สามารถส่งให้เพื่อนหรือทีมช่างเปิดดูได้ทันที");
    } finally {
      setSharing(false);
    }
  };

  const handleSendToLineAdmin = async () => {
    if (report.partCount === 0) {
      toast.error(t("กรุณาเลือกอุปกรณ์อย่างน้อย 1 ชิ้นก่อน", "Select at least 1 part first"));
      return;
    }
    setSharing(true);
    try {
      const shareUrl = await createOrGetShareUrl();
      const { text, lineShareUrl } = formatBuildSummaryForLine({
        buildName,
        selected,
        report,
        addons,
        shareUrl,
      });
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(text).catch(() => {});
      }
      toast.success("คัดลอกสรุปสเปกและกำลังเปิดหน้าต่าง LINE เพื่อให้แอดมินช่วยตรวจสอบ");
      window.open(lineShareUrl, "_blank", "noopener,noreferrer");
    } finally {
      setSharing(false);
    }
  };

  const handleAddBundleToCart = () => {
    const chosen = Object.values(selected).filter(Boolean) as PcPartItem[];
    if (chosen.length === 0) {
      toast.error(t("กรุณาเลือกชิ้นส่วนก่อน", "Select components first"));
      return;
    }
    if (!report.isCompatible) {
      toast.error(
        t("พบอุปกรณ์ที่ไม่เข้ากัน กรุณาแก้ไขก่อนสั่งซื้อ", "Please resolve compatibility errors first")
      );
      return;
    }
    try {
      const summaryParts = [
        ...addonCalc.summaryLinesTh,
        customerNotes.trim() ? `หมายเหตุช่าง: ${customerNotes.trim()}` : "",
      ].filter(Boolean);
      if (summaryParts.length > 0) {
        window.localStorage.setItem(
          "loopcore_builder_addons_v1",
          JSON.stringify({
            addons,
            totalAddonFee: addonCalc.totalAddonFee,
            summaryText: summaryParts.join(" | "),
          })
        );
      } else {
        window.localStorage.removeItem("loopcore_builder_addons_v1");
      }
    } catch {
      // ignore storage errors
    }

    let added = 0;
    for (const part of chosen) {
      if (part.stock_qty > 0) {
        addToCart({
          productId: part.id,
          slug: part.slug,
          sku: part.sku,
          name: part.name,
          nameTh: part.name_th,
          salePrice: part.sale_price,
          imageUrl: part.image_url,
          conditionType: part.condition_type,
          conditionGrade: part.condition_grade,
          warrantyDays: part.warranty_days ?? 90,
          requiresConsent: part.requires_consent ?? part.condition_type === "clearance",
          stockQty: part.stock_qty,
        });
        added++;
      }
    }
    if (added > 0) {
      router.push("/cart");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-28 lg:pb-14 space-y-6">
        {/* Top Hero + Quick Start Strip */}
        <section className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--grade-a-text)]">
                <Cpu className="w-4 h-4 shrink-0" />
                <span>จัดสเปกคอม เช็กความเข้ากันได้อัตโนมัติ 7 จุด</span>
              </div>
              <h1 className="type-h1 text-[var(--text)]">{t("จัดสเปกคอม", "PC Builder")}</h1>
              <p className="text-sm text-[var(--text-muted)]">
                {t(
                  "คลิกเลือกหมวดหมู่ทางซ้ายแล้วกดเลือกสินค้าฝั่งขวาได้ทันที พร้อมเช็ก Socket, RAM, ขนาดเคส, ความสูงซิงค์, หัวไฟ GPU และกำลังไฟ PSU",
                  "Click a category on the left and pick parts directly from the grid on the right with live 7-point compatibility checks."
                )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelected({});
                  setBudgetNoteTh(null);
                  setActiveShareCode(null);
                }}
                className="cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                ล้างสเปกทั้งหมด
              </Button>
            </div>
          </div>

          {/* 3-Mode Quick Start Tabs */}
          <div className="border-t border-[var(--border)] pt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "budget", label: "1. เริ่มตามงบประมาณ" },
                { id: "use_case", label: "2. เริ่มตามการใช้งาน" },
                { id: "custom", label: "3. เลือกเองทีละชิ้น" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStartMode(tab.id as typeof startMode)}
                  className={`px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium border transition cursor-pointer ${
                    startMode === tab.id
                      ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)]"
                      : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {startMode === "budget" && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--text-muted)] mr-1">เลือกช่วงงบ:</span>
                {BUDGET_PRESETS.map((preset) => (
                  <Button
                    key={preset.value}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleApplyBudgetBuild(preset.value)}
                    className="font-mono cursor-pointer rounded-full"
                  >
                    ฿{preset.label}
                  </Button>
                ))}
              </div>
            )}

            {startMode === "use_case" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {USE_CASE_PRESETS.map((uc) => {
                  const Icon = uc.icon;
                  return (
                    <button
                      key={uc.id}
                      type="button"
                      onClick={() => handleApplyUseCaseBuild(uc.id)}
                      className="text-left rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--border-strong)] p-3.5 flex items-start gap-3 transition cursor-pointer"
                    >
                      <div className="p-2 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text)]">{uc.titleTh}</div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">{uc.subtitleTh}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {budgetNoteTh && (
              <AlertBox variant="info" title="คำแนะนำเรื่องงบประมาณ">
                <p className="text-xs">{budgetNoteTh}</p>
              </AlertBox>
            )}
          </div>
        </section>

        {/* Main iHAVECPU-inspired 2-Column Builder Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT SIDEBAR (Slots Navigation + Selected Preview + Build Summary & Actions) */}
          <aside className="lg:col-span-4 min-w-0 w-full space-y-4">
            {/* Slot Selector List Card */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">ยอดรวมทั้งสิ้น</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                    เลือกแล้ว {report.partCount}/{SLOTS.length} ชิ้น • {report.estimatedWattage}W
                  </div>
                </div>
                <span className="font-mono text-xl sm:text-2xl font-bold text-[var(--price)]">
                  {formatTHB(grandTotal)}
                </span>
              </div>

              <div className="space-y-2">
                {SLOTS.map((slot) => {
                  const Icon = slot.icon;
                  const part = selected[slot.key];
                  const isActive = activeSlot === slot.key;

                  return (
                    <div
                      key={slot.key}
                      onClick={() => handleSelectSlotTab(slot.key)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectSlotTab(slot.key);
                        }
                      }}
                      className={`loop-press w-full text-left rounded-[var(--radius-btn)] border p-3 cursor-pointer ${
                        isActive
                          ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] ring-1 ring-[var(--border-strong)]/30"
                          : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--text-muted)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? "text-[var(--text)]" : "text-[var(--text-muted)]"
                            }`}
                          />
                          <span
                            className={`text-sm font-medium truncate ${
                              isActive ? "text-[var(--text)]" : "text-[var(--text)]"
                            }`}
                          >
                            {lang === "th" ? slot.labelTh : slot.labelEn}
                          </span>
                        </div>
                        {!part && (
                          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                            {isActive ? "กำลังเลือก" : "เลือก"}
                          </span>
                        )}
                      </div>

                      {part && (
                        <div
                          key={part.id}
                          className="mt-2.5 pt-2.5 border-t border-[var(--border)]/70 flex items-center gap-2.5"
                        >
                          <div className="relative w-10 h-10 rounded bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                            <PartImage
                              src={part.image_url}
                              alt={part.name_th}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-[var(--text)] line-clamp-1">
                              {lang === "th" ? part.name_th : part.name}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-xs font-bold text-[var(--price)]">
                                {formatTHB(part.sale_price)}
                              </span>
                              <StatusBadge
                                conditionType={part.condition_type}
                                conditionGrade={part.condition_grade}
                                warrantyType={part.warranty_type}
                                warrantyDays={part.warranty_days ?? 90}
                                compact
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected((prev) => ({ ...prev, [slot.key]: null }));
                              setActiveShareCode(null);
                            }}
                            title="ลบออก"
                            aria-label={`ลบ ${slot.labelTh}`}
                            className="p-1.5 rounded bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--danger)] text-[var(--text-muted)] hover:text-[var(--danger-text)] shrink-0 cursor-pointer transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compatibility, Target Budget, Add-ons & Actions Card */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 space-y-4">
              {/* Build Name & Budget */}
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-[var(--text-muted)]">ชื่อชุดสเปก</label>
                  <input
                    type="text"
                    value={buildName}
                    onChange={(e) => setBuildName(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--text-muted)]">งบประมาณเป้าหมาย (บาท)</span>
                    <span
                      className={
                        grandTotal > budget
                          ? "text-[var(--danger-text)] font-mono font-bold"
                          : "text-[var(--grade-a-text)] font-mono font-bold"
                      }
                    >
                      {budgetPct}%
                    </span>
                  </div>
                  <input
                    type="number"
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] font-mono"
                  />
                  <div className="w-full h-2 rounded-full bg-[var(--bg)] mt-2 overflow-hidden">
                    <div
                      className={`h-full w-full origin-left transition-transform duration-180 ease-[var(--ease-emil)] ${
                        grandTotal > budget ? "bg-[var(--danger)]" : "bg-[var(--grade-a)]"
                      }`}
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, budgetPct / 100))})` }}
                    />
                  </div>
                </div>
              </div>

              {/* Power & Price Summary */}
              <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>ราคาอะไหล่ ({report.partCount} ชิ้น)</span>
                  <span className="font-mono text-[var(--text)]">{formatTHB(report.totalPrice)}</span>
                </div>
                {addonCalc.totalAddonFee > 0 && (
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>บริการเสริมที่เลือก</span>
                    <span className="font-mono text-[var(--text)]">
                      +{formatTHB(addonCalc.totalAddonFee)}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-t border-[var(--border)] pt-2">
                  <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-[var(--grade-b-text)]" />
                    การใช้ไฟรวม
                  </span>
                  <span className="font-mono font-semibold text-[var(--text)]">
                    {report.estimatedWattage}W{" "}
                    {report.recommendedPsuWattage > 0 && (
                      <span className="text-[var(--grade-b-text)]">
                        (แนะนำ PSU {report.recommendedPsuWattage}W+)
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* 7-Point Compatibility Checklist */}
              <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-[var(--text)]">
                  รายการตรวจความเข้ากันได้ 7 จุด
                </div>
                <div className="space-y-2">
                  {report.checks.map((chk) => (
                    <div key={chk.id} className="flex items-start gap-2 text-xs">
                      <CheckStatusIcon status={chk.status} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[var(--text)]">
                          {lang === "th" ? chk.labelTh : chk.labelEn}
                        </div>
                        <div
                          className={
                            chk.status === "error"
                              ? "text-[var(--danger-text)]"
                              : chk.status === "warning"
                                ? "text-[var(--grade-c-text)]"
                                : chk.status === "pass"
                                  ? "text-[var(--grade-a-text)]"
                                  : "text-[var(--text-muted)]"
                          }
                        >
                          {lang === "th" ? chk.detailTh : chk.detailEn}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overall Compatibility Alert */}
              <AlertBox
                variant={
                  report.issues.some((i) => i.severity === "error")
                    ? "error"
                    : report.issues.length > 0
                      ? "warning"
                      : "success"
                }
                title={
                  report.isCompatible
                    ? "อุปกรณ์เข้ากันได้ 100%"
                    : "พบจุดที่อุปกรณ์ไม่รองรับกัน"
                }
              >
                {report.issues.length === 0 ? (
                  <p className="text-xs">พร้อมสั่งประกอบหรือเพิ่มทั้งชุดลงตะกร้าได้ทันที</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {report.issues.map((issue, idx) => (
                      <li key={idx}>• {lang === "th" ? issue.messageTh : issue.messageEn}</li>
                    ))}
                  </ul>
                )}
              </AlertBox>

              {/* Add-on Services */}
              <div className="rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                  <Wrench className="w-3.5 h-3.5 text-[var(--text)]" />
                  <span>บริการเสริมในขั้นสรุป</span>
                </div>

                <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                  <span className="flex items-start gap-2 text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={addons.assembly}
                      onChange={(e) => setAddons((a) => ({ ...a, assembly: e.target.checked }))}
                      className="mt-0.5 accent-[var(--primary)]"
                    />
                    <span className="space-y-0.5">
                      <span className="block">ประกอบและจัดสาย + Stress Test 24 ชม.</span>
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        ฟรีเมื่อเลือกชิ้นหลักครบ 6 ชิ้น (CPU, MB, RAM, Storage, PSU, Case) • เลือกแล้ว {addonCalc.corePartCount}/6
                      </span>
                    </span>
                  </span>
                  <span className="font-mono text-[var(--grade-a-text)] shrink-0">
                    {addonCalc.assemblyFree ? "ฟรี" : "+฿1,200"}
                  </span>
                </label>

                <div className="rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--grade-a-text)]">
                  {addonCalc.estimatedShipLabelTh}
                </div>

                <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                  <span className="flex items-start gap-2 text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={addons.windows}
                      onChange={(e) => setAddons((a) => ({ ...a, windows: e.target.checked }))}
                      className="mt-0.5 accent-[var(--primary)]"
                    />
                    <span>ค่าบริการติดตั้ง (ลูกค้ามี License เอง)</span>
                  </span>
                  <span className="font-mono text-[var(--text-muted)] shrink-0">+฿590</span>
                </label>

                <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                  <span className="flex items-start gap-2 text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={addons.tradeIn}
                      onChange={(e) => setAddons((a) => ({ ...a, tradeIn: e.target.checked }))}
                      className="mt-0.5 accent-[var(--primary)]"
                    />
                    <span>ต้องการเทิร์นเครื่องเก่าลดเพิ่ม</span>
                  </span>
                  <Link href="/trade-in" className="text-[var(--text)] underline hover:text-[var(--primary)] shrink-0">
                    ประเมินราคา
                  </Link>
                </label>
              </div>

              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="หมายเหตุถึงทีมช่าง (เช่น เน้นเงียบ / อยากเทิร์นการ์ดจอเก่า)..."
                className="w-full px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--text)]"
              />

              {/* Actions */}
              <div className="space-y-2.5">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleAddBundleToCart}
                  className="w-full h-11 cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 mr-1.5" />
                  ใส่ตะกร้าทั้งชุด ({report.partCount} ชิ้น)
                </Button>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => handleSaveOrSubmit("saved")}
                    className="cursor-pointer text-xs"
                  >
                    <Bookmark className="w-3.5 h-3.5 mr-1" />
                    บันทึกสเปก
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={() => handleSaveOrSubmit("submitted_for_review")}
                    className="cursor-pointer text-xs"
                  >
                    <Send className="w-3.5 h-3.5 mr-1" />
                    ส่งให้ร้านประเมิน
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={sharing}
                    onClick={handleCopyShareLink}
                    className="cursor-pointer text-xs"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" />
                    คัดลอกลิงก์แชร์สเปก
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={sharing}
                    onClick={handleSendToLineAdmin}
                    className="cursor-pointer text-xs"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1" />
                    ส่งให้แอดมินผ่าน LINE
                  </Button>
                </div>
              </div>
            </div>
          </aside>

          {/* RIGHT WIDE CATALOG (Search + Filters + 3-Col Spacious Product Grid) */}
          <section id="builder-catalog" className="lg:col-span-8 min-w-0 w-full space-y-4">
            {savingsAdvisor.suggestions.length > 0 && (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--grade-a)]/45 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--grade-a-text)]">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>
                      แนะนำสลับเป็น LOOP Certified ประหยัดได้สูงสุด{" "}
                      <span className="font-mono">
                        {formatTHB(savingsAdvisor.totalPotentialSavingsThb)}
                      </span>
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    ผ่าน Lab 32 จุด + Burn-in 24 ชม. และเข้ากันได้กับสเปกนี้ 100%
                  </span>
                </div>

                <div className="space-y-2">
                  {savingsAdvisor.suggestions.slice(0, 3).map((sug) => (
                    <div
                      key={sug.slot}
                      className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs text-[var(--text)]">{sug.headlineTh}</div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelected((prev) => ({
                            ...prev,
                            [sug.slot]: sug.suggestedPart,
                          }));
                          setActiveShareCode(null);
                          toast.success(
                            `สลับเป็น ${sug.suggestedPart.name_th} แล้ว (ประหยัด ${formatTHB(sug.savingsThb)})`
                          );
                        }}
                        className="shrink-0 text-xs cursor-pointer"
                      >
                        สลับเป็นชิ้นนี้
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Catalog Header & Controls Box */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <activeSlotMeta.icon className="w-5 h-5 text-[var(--text)]" />
                  <h2 className="text-lg sm:text-xl font-bold text-[var(--text)]">
                    {lang === "th" ? activeSlotMeta.labelTh : activeSlotMeta.labelEn}
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-xs font-mono text-[var(--text-muted)]">
                  แสดง {slotCandidates.length} รายการ
                </span>
              </div>

              {/* Search & Sort Row (iHAVECPU-style) */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={t(
                      `ค้นหา${activeSlotMeta.shortTh} เช่น รุ่น, แบรนด์, Socket...`,
                      `Search ${activeSlotMeta.labelEn}...`
                    )}
                    className="w-full h-10 pl-10 pr-4 rounded-full bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--ring)]"
                  />
                </div>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                  aria-label="เรียงลำดับราคา"
                  className="h-10 px-3.5 rounded-full bg-[var(--bg)] border border-[var(--border)] text-xs sm:text-sm text-[var(--text)] focus:outline-none focus:border-[var(--ring)] cursor-pointer shrink-0"
                >
                  <option value="recommended">{t("เรียง: แนะนำ / เข้ากันได้", "Sort: Compatible First")}</option>
                  <option value="price_asc">{t("ราคาต่ำ - สูง", "Price: Low to High")}</option>
                  <option value="price_desc">{t("ราคาสูง - ต่ำ", "Price: High to Low")}</option>
                </select>
              </div>

              {/* Condition Filter Pills & Hide Incompatible Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border)]/70">
                <div className="flex flex-wrap items-center gap-1.5 pt-2">
                  {[
                    { id: "all", label: "ทั้งหมด" },
                    { id: "new", label: "สินค้าใหม่" },
                    { id: "used_certified", label: "LOOP Certified" },
                    { id: "clearance", label: "Clearance" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setConditionFilter(f.id as typeof conditionFilter)}
                      className={`px-3 py-1.5 rounded-full border text-xs transition cursor-pointer ${
                        conditionFilter === f.id
                          ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)] font-semibold"
                          : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 pt-2 cursor-pointer text-xs text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={hideIncompatible}
                    onChange={(e) => setHideIncompatible(e.target.checked)}
                    className="accent-[var(--primary)]"
                  />
                  <span>ซ่อนชิ้นส่วนที่ไม่รองรับกับสเปกที่เลือก</span>
                </label>
              </div>
            </div>

            {/* Wide 3-Column Vertical Product Cards Grid */}
            {slotCandidates.length === 0 ? (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] py-14 px-6 text-center space-y-2">
                <p className="text-sm text-[var(--text-muted)]">
                  ไม่พบอุปกรณ์ในหมวด {activeSlotMeta.labelTh} ที่ตรงกับเงื่อนไข
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  ลองล้างคำค้นหา, เปลี่ยนสภาพสินค้า หรือปิดตัวกรอง &ldquo;ซ่อนชิ้นส่วนที่ไม่รองรับ&rdquo;
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {slotCandidates.map(({ part: cand, evalResult }, idx) => {
                  const chips = getPartSpecChips(cand);
                  const isSelected = selected[activeSlot]?.id === cand.id;
                  return (
                    <div
                      key={`${activeSlot}-${cand.id}`}
                      style={{ animationDelay: `${Math.min(idx * 35, 175)}ms` }}
                      className={`group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border p-4 flex flex-col justify-between gap-3 ${
                        isSelected
                          ? "border-[var(--border-strong)] ring-1 ring-[var(--border-strong)]/40"
                          : "border-[var(--border)] hover:border-[var(--text-muted)]"
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Top Product Image Box */}
                        <div className="relative h-40 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center p-3 overflow-hidden">
                          <PartImage
                            src={cand.image_url}
                            alt={cand.name_th}
                            className="w-full h-full object-contain transition-transform duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                          />
                          <div className="absolute top-2 left-2">
                            <StatusBadge
                              conditionType={cand.condition_type}
                              conditionGrade={cand.condition_grade}
                              warrantyType={cand.warranty_type}
                              warrantyDays={cand.warranty_days ?? 90}
                              compact
                            />
                          </div>
                          {isSelected && (
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)] text-[10px] font-bold">
                              <Check className="w-3 h-3" />
                              เลือกอยู่
                            </span>
                          )}
                        </div>

                        {/* Compatibility Pill */}
                        {!evalResult.isCompatible && (
                          <div className="space-y-1">
                            <span className="inline-block px-2 py-0.5 rounded-full badge-danger text-[10px] font-semibold">
                              ไม่รองรับกับสเปกที่เลือก
                            </span>
                            {evalResult.primaryReasonTh && (
                              <div className="text-[11px] text-[var(--danger-text)] leading-snug">
                                • {evalResult.primaryReasonTh}
                              </div>
                            )}
                          </div>
                        )}
                        {evalResult.isCompatible && evalResult.hasWarnings && (
                          <span className="inline-block px-2 py-0.5 rounded-full badge-grade-c text-[10px] font-semibold">
                            ใช้ได้ (มีข้อแนะนำ)
                          </span>
                        )}

                        {/* Brand + Full 2-line Title */}
                        <div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {cand.brand} • {cand.sku}
                          </div>
                          <h3 className="font-semibold text-sm text-[var(--text)] leading-snug line-clamp-2 min-h-[2.5rem] mt-1">
                            {lang === "th" ? cand.name_th : cand.name}
                          </h3>
                        </div>

                        {/* Spec Chips */}
                        {chips.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {chips.map((c) => (
                              <span
                                key={c}
                                className="font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)]"
                              >
                                {c}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Card Footer: Price + Square Toggle Button matching Image 4 */}
                      <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono text-lg font-bold text-[var(--price)]">
                            {formatTHB(cand.sale_price)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              cand.stock_qty > 0 ? "text-[var(--grade-a-text)]" : "text-[var(--danger-text)]"
                            }`}
                          >
                            {cand.stock_qty > 0 ? `คงเหลือ ${cand.stock_qty}` : "สินค้าหมด"}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleCandidate(cand)}
                          aria-label={isSelected ? "นำออกจากสเปก" : "เพิ่มลงสเปก"}
                          className={`loop-press inline-flex items-center justify-center h-9 px-3.5 rounded-[var(--radius-btn)] border text-xs font-semibold cursor-pointer shrink-0 ${
                            isSelected
                              ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--border-strong)] hover:bg-[var(--danger)]/15 hover:text-[var(--danger-text)] hover:border-[var(--danger)]"
                              : "bg-[var(--bg)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-[var(--primary)]"
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Minus className="w-3.5 h-3.5 mr-1" />
                              <span>นำออก</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5 mr-1" />
                              <span>เลือก</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      <StickyCtaBar
        priceLabel={`รวม ${report.partCount} ชิ้น (${report.estimatedWattage}W)`}
        price={grandTotal}
        sublabel={report.isCompatible ? "อุปกรณ์เข้ากันได้ 100%" : "พบจุดที่ต้องแก้ไข"}
        ctaLabel="ใส่ตะกร้าทั้งชุด"
        onCtaClick={handleAddBundleToCart}
      />

      <StoreFooter />
    </div>
  );
}

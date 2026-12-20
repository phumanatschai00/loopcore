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
  RotateCcw,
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
import {
  StickyCtaBar,
  type StickyCtaBadgeVariant,
} from "@/components/shared/StickyCtaBar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/AppProvider";
import { formatTHB } from "@/lib/format";
import {
  evaluatePcCompatibility,
  getSlotMaxQuantity,
  isMultiQtySlot,
  type BuilderQuantities,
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
  WINDOWS_INSTALL_LABEL_TH,
  type BuilderAddonsState,
  type BuilderUseCase,
  type ShipScheduleConfig,
} from "@/lib/pc-builder-advisor";
import { PcBuilderGuideAccordion } from "@/components/pc-builder/PcBuilderGuideAccordion";
import {
  extractCategoryFilterGroups,
  getPartSpecPairs,
  matchesCategoryFilters,
} from "@/components/pc-builder/PcBuilderPartSpecs";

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

function getNormalizedSlotQty(
  slot: BuilderSlotKey,
  quantities: BuilderQuantities
): number {
  if (!isMultiQtySlot(slot)) return 1;
  const raw = quantities[slot];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.floor(raw));
}

function hydrateSharedBuild(
  sb: SharedBuildPayload,
  availableParts: PcPartItem[]
): {
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>;
  quantities: BuilderQuantities;
} {
  const hydrated: Partial<Record<BuilderSlotKey, PcPartItem | null>> = {};
  const quantities: BuilderQuantities = {};
  for (const [slot, val] of Object.entries(sb.selected_parts || {})) {
    const slotKey = slot as BuilderSlotKey;
    const match = availableParts.find(
      (p) => (val?.sku && p.sku === val.sku) || (val?.id && p.id === val.id)
    );
    if (!match) continue;
    hydrated[slotKey] = match;
    if (isMultiQtySlot(slotKey) && typeof val?.qty === "number" && Number.isFinite(val.qty)) {
      const normalized = Math.max(1, Math.floor(val.qty));
      if (normalized > 1) {
        quantities[slotKey] = normalized;
      }
    }
  }
  return { selected: hydrated, quantities };
}

function CheckStatusIcon({ status }: { status: CompatibilityCheckStatus }) {
  if (status === "pass") {
    return <CheckCircle2 className="w-4 h-4 text-[var(--grade-a-text)] shrink-0" aria-hidden="true" />;
  }
  if (status === "warning") {
    return <AlertTriangle className="w-4 h-4 text-[var(--grade-c-text)] shrink-0" aria-hidden="true" />;
  }
  if (status === "error") {
    return <XCircle className="w-4 h-4 text-[var(--danger-text)] shrink-0" aria-hidden="true" />;
  }
  return <Clock className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />;
}

function PartImage({
  src,
  alt,
  className,
  sizes = "160px",
}: {
  src: string;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Cpu className="w-6 h-6 text-[var(--text-muted)] opacity-60" aria-hidden="true" />;
  }

  const isUsedLabPhoto = src.startsWith("/images/hardware/used/");
  const isOfficialCutout =
    !isUsedLabPhoto &&
    (src.startsWith("/images/products/") ||
      (src.startsWith("/images/hardware/") && src.endsWith(".webp")));

  const resolvedClassName = isUsedLabPhoto
    ? `${className ?? ""} object-cover`.trim()
    : isOfficialCutout
      ? `${className ?? ""} object-contain p-1.5`.trim()
      : `${className ?? ""} object-contain`.trim();

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={src.startsWith("data:") || src.startsWith("/api/")}
      onError={() => setFailed(true)}
      className={resolvedClassName}
    />
  );
}

function scrollToSectionId(id: string) {
  if (typeof window === "undefined") return;
  const el = document.getElementById(id);
  if (!el) return;
  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({
    behavior: prefersReduced ? "auto" : "smooth",
    block: "start",
  });
}

export interface PcBuilderClientProps {
  initialParts: PcPartItem[];
  initialSharedBuild?: Record<string, unknown> | null;
}

interface SharedBuildPayload {
  share_code?: string;
  build_name?: string;
  budget?: number | null;
  selected_parts?: Record<string, { id?: string; sku?: string; qty?: number }>;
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
    const { selected, quantities } = hydrateSharedBuild(sb, initialParts);
    return {
      startMode: "custom" as const,
      selected,
      quantities,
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
      quantities: decoded.quantities,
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
      quantities: {} as BuilderQuantities,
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
    quantities: {} as BuilderQuantities,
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
  const [quantities, setQuantities] = useState<BuilderQuantities>(initialState.quantities);
  const [budget, setBudget] = useState<number>(initialState.budget);
  const [buildName, setBuildName] = useState(initialState.buildName);
  const [customerNotes, setCustomerNotes] = useState(initialState.customerNotes);
  const [addons, setAddons] = useState<BuilderAddonsState>(initialState.addons);
  const [budgetNoteTh, setBudgetNoteTh] = useState<string | null>(initialState.budgetNoteTh);
  const [activeShareCode, setActiveShareCode] = useState<string | null>(
    initialState.activeShareCode
  );

  const [activeSlot, setActiveSlot] = useState<BuilderSlotKey>("cpu");
  const [activeMobileSection, setActiveMobileSection] = useState<
    "slots" | "catalog" | "summary"
  >("slots");
  const [conditionFilter, setConditionFilter] = useState<
    "all" | "new" | "used_certified" | "clearance"
  >("all");
  const [attributeFilters, setAttributeFilters] = useState<Record<string, string>>({});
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
          const hydrated = hydrateSharedBuild(sb, loadedParts);
          setSelected(hydrated.selected);
          setQuantities(hydrated.quantities);
          if (sb.build_name) setBuildName(sb.build_name);
          if (sb.budget) setBudget(Number(sb.budget));
          if (sb.addons) setAddons({ ...DEFAULT_BUILDER_ADDONS, ...sb.addons });
          if (sb.customer_notes) setCustomerNotes(sb.customer_notes);
          if (sb.share_code) setActiveShareCode(sb.share_code);
          setStartMode("custom");
        } else if (urlPartsParam && loadedParts.length > 0) {
          const decoded = decodeBuildShareParams(urlPartsParam, urlAddonsParam, loadedParts);
          setSelected(decoded.selected);
          setQuantities(decoded.quantities);
          setAddons(decoded.addons);
          setStartMode("custom");
        } else if (urlBudgetParam && Number(urlBudgetParam) > 0 && loadedParts.length > 0) {
          const rec = generateRecommendedBuild(loadedParts, {
            mode: "budget",
            budget: Number(urlBudgetParam),
          });
          setSelected(rec.selected);
          setQuantities({});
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

  const report = useMemo(
    () => evaluatePcCompatibility(selected, quantities),
    [selected, quantities]
  );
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

  const activeSlotAllParts = useMemo(
    () => parts.filter((p) => p.pc_builder_role === activeSlot),
    [parts, activeSlot]
  );

  const hasClearanceInSlot = useMemo(
    () => activeSlotAllParts.some((p) => p.condition_type === "clearance"),
    [activeSlotAllParts]
  );

  const filterGroups = useMemo(
    () => extractCategoryFilterGroups(activeSlotAllParts, activeSlot),
    [activeSlotAllParts, activeSlot]
  );

  const activeFilterCount = useMemo(() => {
    let count = conditionFilter !== "all" ? 1 : 0;
    for (const val of Object.values(attributeFilters)) {
      if (val && val !== "all") count++;
    }
    if (catalogSearch.trim()) count++;
    if (hideIncompatible) count++;
    return count;
  }, [conditionFilter, attributeFilters, catalogSearch, hideIncompatible]);

  const slotCandidates = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const base = activeSlotAllParts.filter((p) => {
      if (conditionFilter !== "all" && p.condition_type !== conditionFilter) {
        return false;
      }
      if (!matchesCategoryFilters(p, activeSlot, attributeFilters)) {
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
        evalResult: evaluateCandidateForSlot(selected, activeSlot, cand, quantities),
      }))
      .filter((item) => (!hideIncompatible ? true : item.evalResult.isCompatible));

    if (sortOrder === "price_asc") {
      evaluated.sort((a, b) => a.part.sale_price - b.part.sale_price);
    } else if (sortOrder === "price_desc") {
      evaluated.sort((a, b) => b.part.sale_price - a.part.sale_price);
    } else {
      evaluated.sort((a, b) => Number(b.evalResult.isCompatible) - Number(a.evalResult.isCompatible));
    }
    return evaluated;
  }, [
    activeSlotAllParts,
    activeSlot,
    conditionFilter,
    attributeFilters,
    catalogSearch,
    sortOrder,
    hideIncompatible,
    selected,
    quantities,
  ]);

  const budgetPct = budget > 0 ? Math.min(100, Math.round((grandTotal / budget) * 100)) : 0;

  const hasErrorIssue = report.issues.some((i) => i.severity === "error");
  const stickyBadgeVariant: StickyCtaBadgeVariant = hasErrorIssue
    ? "error"
    : report.issues.length > 0
      ? "warning"
      : "pass";
  const stickyBadgeText =
    report.partCount === 0
      ? "ยังไม่เลือก"
      : hasErrorIssue
        ? "ไม่เข้ากัน"
        : report.issues.length > 0
          ? "มีข้อแนะนำ"
          : "เข้ากันได้";

  const handleSelectSlotTab = (slotKey: BuilderSlotKey) => {
    setActiveSlot(slotKey);
    setCatalogSearch("");
    setAttributeFilters({});
    setConditionFilter((prev) => {
      if (prev === "clearance") {
        const nextHasClearance = parts.some(
          (p) => p.pc_builder_role === slotKey && p.condition_type === "clearance"
        );
        return nextHasClearance ? prev : "all";
      }
      return prev;
    });
  };

  const handleClearFilters = () => {
    setConditionFilter("all");
    setAttributeFilters({});
    setCatalogSearch("");
    setHideIncompatible(false);
  };

  const handleToggleAttributeFilter = (groupKey: string, value: string) => {
    setAttributeFilters((prev) => {
      const next = { ...prev };
      if (next[groupKey] === value) {
        delete next[groupKey];
      } else {
        next[groupKey] = value;
      }
      return next;
    });
  };

  const handleRemoveSlotPart = (slotKey: BuilderSlotKey) => {
    setSelected((prev) => ({ ...prev, [slotKey]: null }));
    setQuantities((prev) => {
      if (!(slotKey in prev)) return prev;
      const next = { ...prev };
      delete next[slotKey];
      return next;
    });
    setActiveShareCode(null);
  };

  const handleStepSlotQty = (slotKey: BuilderSlotKey, delta: number) => {
    if (!isMultiQtySlot(slotKey) || !selected[slotKey]) return;
    const maxQty = getSlotMaxQuantity(slotKey, selected);
    const current = getNormalizedSlotQty(slotKey, quantities);
    const nextQty = Math.max(1, Math.min(maxQty, current + delta));
    if (nextQty === current) return;
    setQuantities((prev) => ({ ...prev, [slotKey]: nextQty }));
    setActiveShareCode(null);
  };

  const handleToggleCandidate = (cand: PcPartItem) => {
    const isCurrentlySelected = selected[activeSlot]?.id === cand.id;
    if (isCurrentlySelected) {
      handleRemoveSlotPart(activeSlot);
      toast.info(t(`นำ ${cand.name_th} ออกจากสเปกแล้ว`, `Removed ${cand.name}`));
      return;
    }

    const nextSelected = { ...selected, [activeSlot]: cand };
    setSelected(nextSelected);
    if (isMultiQtySlot(activeSlot)) {
      const maxQty = getSlotMaxQuantity(activeSlot, nextSelected);
      const existingQty = getNormalizedSlotQty(activeSlot, quantities);
      const clampedQty = Math.max(1, Math.min(maxQty, existingQty));
      setQuantities((prev) => ({ ...prev, [activeSlot]: clampedQty }));
    } else {
      setQuantities((prev) => {
        if (!(activeSlot in prev)) return prev;
        const next = { ...prev };
        delete next[activeSlot];
        return next;
      });
    }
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
    setQuantities({});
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
    setQuantities({});
    setBuildName(rec.buildName);
    setBudget(rec.targetBudget);
    setBudgetNoteTh(rec.budgetNoteTh);
    setActiveShareCode(null);
    toast.success(rec.descriptionTh);
  };

  const handleJumpSection = (section: "slots" | "catalog" | "summary") => {
    setActiveMobileSection(section);
    const idMap = {
      slots: "builder-slots",
      catalog: "builder-catalog",
      summary: "builder-summary",
    };
    scrollToSectionId(idMap[section]);
  };

  const buildCompactPayload = () => {
    const compactParts: Record<
      string,
      { id: string; sku: string; name: string; price: number; qty: number }
    > = {};
    for (const [k, v] of Object.entries(selected)) {
      if (v) {
        const slotKey = k as BuilderSlotKey;
        const qty = getNormalizedSlotQty(slotKey, quantities);
        compactParts[k] = {
          id: v.id,
          sku: v.sku,
          name: v.name_th,
          price: v.sale_price,
          qty,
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

    const fallbackParams = encodeBuildShareParams(selected, addons, quantities);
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
        quantities,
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
    const entries = SLOTS.map((slot) => ({
      slotKey: slot.key,
      part: selected[slot.key],
    })).filter((entry): entry is { slotKey: BuilderSlotKey; part: PcPartItem } =>
      Boolean(entry.part)
    );

    if (entries.length === 0) {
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
    for (const { slotKey, part } of entries) {
      if (part.stock_qty > 0) {
        const qty = getNormalizedSlotQty(slotKey, quantities);
        addToCart(
          {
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
          },
          qty
        );
        added++;
      }
    }
    if (added > 0) {
      router.push("/cart");
    }
  };

  const countLabelTh =
    report.totalUnitCount > report.partCount
      ? `${report.partCount}/${SLOTS.length} ชิ้น (${report.totalUnitCount} หน่วย)`
      : `${report.partCount}/${SLOTS.length} ชิ้น`;

  return (
    <div className="min-h-screen flex flex-col">
      <StoreNavbar />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-28 lg:pb-14 space-y-5">
        {/* Top Hero + Quick Start Strip */}
        <section className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--grade-a-text)]">
                <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>จัดสเปกคอม เช็กความเข้ากันได้อัตโนมัติ 7 จุด</span>
              </div>
              <h1 className="type-h1 text-[var(--text)]">{t("จัดสเปกคอม", "PC Builder")}</h1>
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                {t(
                  "เลือกหมวดหมู่ทางซ้าย เปรียบเทียบสเปกตรงกลาง และตรวจสรุปราคา + ความเข้ากันได้แบบเรียลไทม์ทางขวา",
                  "Pick a category on the left, compare specs in the center, and monitor live compatibility & totals on the right."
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
                  setQuantities({});
                  setBudgetNoteTh(null);
                  setActiveShareCode(null);
                }}
                className="cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                ล้างสเปกทั้งหมด
              </Button>
            </div>
          </div>

          {/* 3-Mode Quick Start Tabs */}
          <div className="border-t border-[var(--border)] pt-3.5 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "budget", label: "1. เริ่มตามงบประมาณ" },
                { id: "use_case", label: "2. เริ่มตามการใช้งาน" },
                { id: "custom", label: "3. เลือกเองทีละชิ้น" },
              ].map((tab) => {
                const active = startMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStartMode(tab.id as typeof startMode)}
                    className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer ${
                      active
                        ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--ring)]"
                        : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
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
                    className="font-mono tabular-nums cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
                      className="text-left rounded-[var(--radius-card)] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--ring)] p-3 flex items-start gap-3 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer"
                    >
                      <div className="p-2 rounded-[var(--radius-btn)] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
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

        {/* Mobile / Tablet Section Jump Tabs */}
        <nav
          aria-label="ทางลัดส่วนจัดสเปก"
          className="lg:hidden grid grid-cols-3 gap-2 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-1.5"
        >
          {[
            { id: "slots" as const, label: `หมวดหมู่ (${report.partCount}/${SLOTS.length})` },
            { id: "catalog" as const, label: `เลือก${activeSlotMeta.shortTh}` },
            { id: "summary" as const, label: "สรุปสเปก" },
          ].map((tab) => {
            const active = activeMobileSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => handleJumpSection(tab.id)}
                className={`min-h-10 px-2 rounded-[var(--radius-btn)] text-xs font-medium border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer truncate ${
                  active
                    ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--ring)]"
                    : "bg-transparent text-[var(--text-muted)] border-transparent hover:text-[var(--text)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* 3-Column Desktop PC Builder Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 xl:gap-5 items-start">
          {/* LEFT RAIL: Compact 9-Slot Hardware Rail */}
          <aside
            id="builder-slots"
            aria-label="หมวดหมู่อุปกรณ์ทั้ง 9 ช่อง"
            className="lg:col-span-3 min-w-0 w-full scroll-mt-24"
          >
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-[var(--border)]">
                <h2 className="text-xs font-semibold text-[var(--text)]">
                  รายการอุปกรณ์ ({SLOTS.length} หมวด)
                </h2>
                <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                  {countLabelTh}
                </span>
              </div>

              <div className="space-y-1.5">
                {SLOTS.map((slot) => {
                  const Icon = slot.icon;
                  const part = selected[slot.key];
                  const isActive = activeSlot === slot.key;
                  const allowMulti = isMultiQtySlot(slot.key);
                  const slotQty = part ? getNormalizedSlotQty(slot.key, quantities) : 1;
                  const maxQty = part && allowMulti ? getSlotMaxQuantity(slot.key, selected) : 1;

                  return (
                    <div
                      key={slot.key}
                      className={`rounded-[var(--radius-btn)] border p-2 transition-colors duration-150 ${
                        isActive
                          ? "bg-[var(--surface-elevated)] border-[var(--ring)]"
                          : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <button
                        type="button"
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => handleSelectSlotTab(slot.key)}
                        className="w-full text-left flex items-center justify-between gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isActive
                                ? "text-[var(--grade-a-text)]"
                                : part
                                  ? "text-[var(--text)]"
                                  : "text-[var(--text-muted)]"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium text-[var(--text)] truncate">
                            {lang === "th" ? slot.shortTh : slot.labelEn}
                          </span>
                        </span>
                        {!part ? (
                          <span
                            className={`text-[11px] shrink-0 ${
                              isActive ? "text-[var(--grade-a-text)]" : "text-[var(--text-muted)]"
                            }`}
                          >
                            {isActive ? "กำลังเลือก" : "เลือก"}
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--price)] shrink-0">
                            {formatTHB(part.sale_price * slotQty)}
                          </span>
                        )}
                      </button>

                      {part && (
                        <div className="mt-1.5 pt-1.5 border-t border-[var(--border)]/70 flex items-center gap-2">
                          <div className="relative w-9 h-9 rounded bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0 overflow-hidden">
                            <PartImage
                              src={part.image_url}
                              alt={part.name_th}
                              sizes="40px"
                              className="w-full h-full"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-[var(--text)] truncate">
                              {lang === "th" ? part.name_th : part.name}
                            </div>

                            <div className="flex items-center justify-between gap-1.5 mt-1">
                              {allowMulti ? (
                                <div
                                  className="inline-flex items-center rounded border border-[var(--border)] bg-[var(--surface)]"
                                  role="group"
                                  aria-label={`จำนวน ${slot.shortTh}`}
                                >
                                  <button
                                    type="button"
                                    disabled={slotQty <= 1}
                                    onClick={() => handleStepSlotQty(slot.key, -1)}
                                    aria-label={`ลดจำนวน ${slot.shortTh}`}
                                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-elevated)] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-l cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                  <span
                                    aria-live="polite"
                                    className="w-6 text-center font-mono tabular-nums text-[11px] font-semibold text-[var(--text)]"
                                  >
                                    {slotQty}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={slotQty >= maxQty}
                                    onClick={() => handleStepSlotQty(slot.key, 1)}
                                    aria-label={`เพิ่มจำนวน ${slot.shortTh}`}
                                    className="w-6 h-6 inline-flex items-center justify-center text-[var(--text)] hover:bg-[var(--surface-elevated)] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded-r cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                                  1 ชิ้น
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => handleRemoveSlotPart(slot.key)}
                                aria-label={`ลบ ${slot.labelTh}`}
                                title="ลบออก"
                                className="p-1 rounded bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--danger)] text-[var(--text-muted)] hover:text-[var(--danger-text)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* CENTER CATALOG: Search + Sort + Dynamic Filter Pills + 2-Col Part Grid */}
          <section
            id="builder-catalog"
            aria-label={`เลือก${activeSlotMeta.labelTh}`}
            className="lg:col-span-5 xl:col-span-6 min-w-0 w-full space-y-4 scroll-mt-24"
          >
            {/* Catalog Header & Dynamic Filters Card */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <activeSlotMeta.icon
                    className="w-5 h-5 text-[var(--grade-a-text)] shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-base sm:text-lg font-bold text-[var(--text)] truncate">
                    {lang === "th" ? activeSlotMeta.labelTh : activeSlotMeta.labelEn}
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      ล้างตัวกรอง
                    </button>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-[var(--bg)] border border-[var(--border)] text-xs font-mono tabular-nums text-[var(--text-muted)]">
                    {slotCandidates.length} รายการ
                  </span>
                </div>
              </div>

              {/* Search & Sort Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder={t(
                      `ค้นหา${activeSlotMeta.shortTh} เช่น รุ่น, แบรนด์, Socket...`,
                      `Search ${activeSlotMeta.labelEn}...`
                    )}
                    className="w-full h-10 pl-10 pr-4 rounded-full bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus:border-[var(--ring)]"
                  />
                </div>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                  aria-label="เรียงลำดับราคา"
                  className="h-10 px-3.5 rounded-full bg-[var(--bg)] border border-[var(--border)] text-xs sm:text-sm text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus:border-[var(--ring)] cursor-pointer shrink-0"
                >
                  <option value="recommended">{t("แนะนำ / เข้ากันได้", "Compatible First")}</option>
                  <option value="price_asc">{t("ราคาต่ำ - สูง", "Price: Low to High")}</option>
                  <option value="price_desc">{t("ราคาสูง - ต่ำ", "Price: High to Low")}</option>
                </select>
              </div>

              {/* Dynamic Filter Pills Bar */}
              <div className="space-y-2.5 pt-2.5 border-t border-[var(--border)]/80">
                {/* Condition Filter Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="สภาพสินค้า">
                    <span className="text-[11px] text-[var(--text-muted)] mr-1">สภาพ:</span>
                    {[
                      { id: "all" as const, label: "ทั้งหมด" },
                      { id: "new" as const, label: "มือหนึ่ง" },
                      { id: "used_certified" as const, label: "LOOP Certified" },
                      ...(hasClearanceInSlot
                        ? [{ id: "clearance" as const, label: "Clearance" }]
                        : []),
                    ].map((f) => {
                      const active = conditionFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setConditionFilter(f.id)}
                          className={`px-2.5 py-1 rounded-full border text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer ${
                            active
                              ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--ring)] font-semibold"
                              : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={hideIncompatible}
                      onChange={(e) => setHideIncompatible(e.target.checked)}
                      className="accent-[var(--ring)] cursor-pointer"
                    />
                    <span>ซ่อนรุ่นที่ไม่รองรับ</span>
                  </label>
                </div>

                {/* Slot-Scoped Dynamic Attribute Pills */}
                {filterGroups.length > 0 && (
                  <div className="space-y-1.5">
                    {filterGroups.map((group) => (
                      <div
                        key={group.key}
                        className="flex flex-wrap items-center gap-1.5"
                        role="group"
                        aria-label={`กรองตาม${group.labelTh}`}
                      >
                        <span className="text-[11px] text-[var(--text-muted)] mr-1 shrink-0">
                          {group.labelTh}:
                        </span>
                        {group.options.map((opt) => {
                          const active = attributeFilters[group.key] === opt.value;
                          return (
                            <button
                              key={`${group.key}-${opt.value}`}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleToggleAttributeFilter(group.key, opt.value)}
                              className={`px-2.5 py-1 rounded-full border text-[11px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] cursor-pointer ${
                                active
                                  ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--ring)] font-semibold"
                                  : "bg-[var(--bg)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 2-Column Part Card Grid */}
            {slotCandidates.length === 0 ? (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] py-14 px-6 text-center space-y-3">
                <p className="text-sm text-[var(--text-muted)]">
                  ไม่พบอุปกรณ์ในหมวด {activeSlotMeta.labelTh} ที่ตรงกับเงื่อนไข
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  ลองล้างตัวกรอง, เปลี่ยนคำค้นหา หรือปิดตัวเลือก &ldquo;ซ่อนรุ่นที่ไม่รองรับ&rdquo;
                </p>
                {activeFilterCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleClearFilters}
                    className="cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
                    ล้างตัวกรองทั้งหมด
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {slotCandidates.map(({ part: cand, evalResult }) => {
                  const specPairs = getPartSpecPairs(cand);
                  const isSelected = selected[activeSlot]?.id === cand.id;
                  return (
                    <article
                      key={`${activeSlot}-${cand.id}`}
                      className={`group loop-card-hover rounded-[var(--radius-card)] bg-[var(--surface)] border p-4 flex flex-col justify-between gap-3 ${
                        isSelected
                          ? "border-[var(--ring)]"
                          : "border-[var(--border)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Product Image Box */}
                        <div className="relative h-40 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center overflow-hidden">
                          <PartImage
                            src={cand.image_url}
                            alt={cand.name_th}
                            sizes="(max-width: 640px) 100vw, 320px"
                            className="w-full h-full transition-transform duration-[180ms] ease-[var(--ease-smooth)] group-hover:scale-105"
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
                            <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--grade-a-text)] border border-[var(--ring)] text-[10px] font-semibold">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              เลือกอยู่
                            </span>
                          )}
                        </div>

                        {/* Compatibility Badge + Explicit Reason */}
                        {!evalResult.isCompatible && (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full badge-danger text-[11px] font-semibold">
                              <XCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              ไม่รองรับกับสเปกที่เลือก
                            </span>
                            {evalResult.primaryReasonTh && (
                              <p className="text-[11px] text-[var(--danger-text)] leading-snug">
                                {evalResult.primaryReasonTh}
                              </p>
                            )}
                          </div>
                        )}
                        {evalResult.isCompatible && evalResult.hasWarnings && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full badge-grade-c text-[11px] font-semibold">
                            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                            ใช้ได้ (มีข้อแนะนำ)
                          </span>
                        )}

                        {/* Brand + SKU + Title */}
                        <div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {cand.brand} • {cand.sku}
                          </div>
                          <h3 className="font-semibold text-sm text-[var(--text)] leading-snug line-clamp-2 min-h-[2.5rem] mt-0.5">
                            {lang === "th" ? cand.name_th : cand.name}
                          </h3>
                        </div>

                        {/* 2-Column Label + Value Spec Grid */}
                        {specPairs.length > 0 && (
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-2.5 text-[11px]">
                            {specPairs.map((pair) => (
                              <div key={pair.label} className="min-w-0">
                                <dt className="text-[var(--text-muted)] leading-tight">
                                  {pair.label}
                                </dt>
                                <dd className="font-mono tabular-nums font-medium text-[var(--text)] leading-snug break-words">
                                  {pair.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>

                      {/* Footer: Price + Toggle Button */}
                      <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono tabular-nums text-lg font-bold text-[var(--price)] leading-tight">
                            {formatTHB(cand.sale_price)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              cand.stock_qty > 0
                                ? "text-[var(--grade-a-text)]"
                                : "text-[var(--danger-text)]"
                            }`}
                          >
                            {cand.stock_qty > 0 ? `คงเหลือ ${cand.stock_qty}` : "สินค้าหมด"}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleCandidate(cand)}
                          aria-label={
                            isSelected ? `นำ ${cand.name_th} ออกจากสเปก` : `เพิ่ม ${cand.name_th} ลงสเปก`
                          }
                          className={`loop-press inline-flex items-center justify-center h-9 px-3.5 rounded-[var(--radius-btn)] border text-xs font-semibold cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                            isSelected
                              ? "bg-[var(--surface-elevated)] text-[var(--text)] border-[var(--ring)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)] hover:border-[var(--danger)]"
                              : "bg-[var(--bg)] border-[var(--border)] text-[var(--text)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-[var(--primary)]"
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Minus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                              <span>นำออก</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                              <span>เลือก</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT STICKY SUMMARY RAIL */}
          <aside
            id="builder-summary"
            aria-label="สรุปสเปกและราคาสุทธิ"
            className="lg:col-span-4 xl:col-span-3 min-w-0 w-full lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto space-y-4 scroll-mt-24 pr-0.5"
          >
            {/* Primary Total + Actions Card */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>ยอดรวมทั้งสิ้น</span>
                  <span className="font-mono tabular-nums">
                    {countLabelTh} • {report.estimatedWattage}W
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="font-mono tabular-nums text-2xl font-bold text-[var(--price)] leading-tight">
                    {formatTHB(grandTotal)}
                  </span>
                  {addonCalc.assemblyMicroLabelTh && (
                    <span className="text-[11px] font-medium text-[var(--grade-a-text)]">
                      {addonCalc.assemblyMicroLabelTh}
                    </span>
                  )}
                </div>

                {report.recommendedPsuWattage > 0 && (
                  <div className="text-[11px] text-[var(--grade-b-text)] inline-flex items-center gap-1">
                    <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      แนะนำ PSU {report.recommendedPsuWattage}W+
                    </span>
                  </div>
                )}
              </div>

              {/* Primary CTA + Secondary Actions Immediately Accessible */}
              <div className="space-y-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleAddBundleToCart}
                  className="w-full h-11 cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <ShoppingCart className="w-4 h-4 mr-1.5" aria-hidden="true" />
                  ใส่ตะกร้าทั้งชุด
                </Button>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => handleSaveOrSubmit("saved")}
                    className="cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <Bookmark className="w-3.5 h-3.5 mr-1 shrink-0" aria-hidden="true" />
                    <span className="truncate">บันทึกสเปก</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => handleSaveOrSubmit("submitted_for_review")}
                    className="cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <Send className="w-3.5 h-3.5 mr-1 shrink-0" aria-hidden="true" />
                    <span className="truncate">ส่งประเมิน</span>
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={sharing}
                    onClick={handleCopyShareLink}
                    className="cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1 shrink-0" aria-hidden="true" />
                    <span className="truncate">คัดลอกลิงก์</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={sharing}
                    onClick={handleSendToLineAdmin}
                    className="cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1 shrink-0" aria-hidden="true" />
                    <span className="truncate">ส่งทาง LINE</span>
                  </Button>
                </div>
              </div>

              {/* Price Breakdown */}
              <div className="pt-3 border-t border-[var(--border)] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-[var(--text-muted)]">
                  <span>ราคาอะไหล่ ({countLabelTh})</span>
                  <span className="font-mono tabular-nums text-[var(--text)]">
                    {formatTHB(report.totalPrice)}
                  </span>
                </div>
                {addonCalc.hasSelectedParts && addonCalc.totalAddonFee > 0 && (
                  <div className="flex items-center justify-between gap-2 text-[var(--text-muted)]">
                    <span>บริการเสริมที่เลือก</span>
                    <span className="font-mono tabular-nums text-[var(--text)]">
                      +{formatTHB(addonCalc.totalAddonFee)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* LOOP Certified Swap-to-Save Card */}
            {savingsAdvisor.suggestions.length > 0 && (
              <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--grade-a)]/45 p-3.5 space-y-2.5">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--grade-a-text)]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      ประหยัดได้สูงสุด{" "}
                      <span className="font-mono tabular-nums">
                        {formatTHB(savingsAdvisor.totalPotentialSavingsThb)}
                      </span>
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    สลับเป็น LOOP Certified (QC 32 จุด + Stress Test 24 ชม.)
                  </p>
                </div>

                <div className="space-y-2">
                  {savingsAdvisor.suggestions.slice(0, 3).map((sug) => (
                    <div
                      key={sug.slot}
                      className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] p-2.5 space-y-2"
                    >
                      <div className="text-[11px] text-[var(--text)] leading-snug">
                        {sug.headlineTh}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const nextSelected = {
                            ...selected,
                            [sug.slot]: sug.suggestedPart,
                          };
                          setSelected(nextSelected);
                          if (isMultiQtySlot(sug.slot)) {
                            const maxQty = getSlotMaxQuantity(sug.slot, nextSelected);
                            const preservedQty = Math.max(
                              1,
                              Math.min(maxQty, getNormalizedSlotQty(sug.slot, quantities))
                            );
                            setQuantities((prev) => ({ ...prev, [sug.slot]: preservedQty }));
                          }
                          setActiveShareCode(null);
                          toast.success(
                            `สลับเป็น ${sug.suggestedPart.name_th} แล้ว (ประหยัด ${formatTHB(sug.savingsThb)})`
                          );
                        }}
                        className="w-full h-8 text-[11px] cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                      >
                        สลับเป็นชิ้นนี้
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Compatibility Alert + 7-Point Checklist */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
              <AlertBox
                variant={
                  hasErrorIssue
                    ? "error"
                    : report.issues.length > 0
                      ? "warning"
                      : "success"
                }
                title={
                  report.partCount === 0
                    ? "พร้อมเริ่มจัดสเปก"
                    : report.isCompatible
                      ? "อุปกรณ์เข้ากันได้ 100%"
                      : "พบจุดที่อุปกรณ์ไม่รองรับกัน"
                }
                className="p-3"
              >
                {report.issues.length === 0 ? (
                  <p className="text-xs">
                    {report.partCount === 0
                      ? "เลือกชิ้นส่วนเพื่อตรวจความเข้ากันได้อัตโนมัติ 7 จุด"
                      : "พร้อมสั่งประกอบหรือเพิ่มทั้งชุดลงตะกร้าได้ทันที"}
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {report.issues.map((issue, idx) => (
                      <li key={idx}>• {lang === "th" ? issue.messageTh : issue.messageEn}</li>
                    ))}
                  </ul>
                )}
              </AlertBox>

              <div className="space-y-2">
                <h2 className="text-xs font-semibold text-[var(--text)]">
                  รายการตรวจความเข้ากันได้ 7 จุด
                </h2>
                <div className="space-y-2">
                  {report.checks.map((chk) => (
                    <div key={chk.id} className="flex items-start gap-2 text-xs">
                      <CheckStatusIcon status={chk.status} />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[var(--text)] leading-snug">
                          {lang === "th" ? chk.labelTh : chk.labelEn}
                        </div>
                        <div
                          className={`leading-snug ${
                            chk.status === "error"
                              ? "text-[var(--danger-text)]"
                              : chk.status === "warning"
                                ? "text-[var(--grade-c-text)]"
                                : chk.status === "pass"
                                  ? "text-[var(--grade-a-text)]"
                                  : "text-[var(--text-muted)]"
                          }`}
                        >
                          {lang === "th" ? chk.detailTh : chk.detailEn}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Add-on Services & Estimated Ship Date */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                <Wrench className="w-3.5 h-3.5 text-[var(--text)]" aria-hidden="true" />
                <span>บริการเสริมในขั้นสรุป</span>
              </div>

              <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                <span className="flex items-start gap-2 text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={addons.assembly}
                    onChange={(e) => setAddons((a) => ({ ...a, assembly: e.target.checked }))}
                    className="mt-0.5 accent-[var(--ring)] cursor-pointer"
                  />
                  <span className="space-y-0.5">
                    <span className="block">ประกอบและจัดสาย + Stress Test 24 ชม.</span>
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      ฟรีเมื่อครบ 6 ชิ้นหลัก • เลือกแล้ว {addonCalc.corePartCount}/6
                    </span>
                  </span>
                </span>
                <span className="font-mono tabular-nums text-[var(--grade-a-text)] shrink-0">
                  {!addonCalc.hasSelectedParts
                    ? "฿0"
                    : addonCalc.assemblyFree
                      ? "ฟรี"
                      : "+฿1,200"}
                </span>
              </label>

              <div className="rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--grade-a-text)]">
                {addonCalc.estimatedShipLabelTh}
              </div>

              <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                <span className="flex items-start gap-2 text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={addons.windows}
                    onChange={(e) => setAddons((a) => ({ ...a, windows: e.target.checked }))}
                    className="mt-0.5 accent-[var(--ring)] cursor-pointer"
                  />
                  <span>{WINDOWS_INSTALL_LABEL_TH}</span>
                </span>
                <span className="font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                  {addonCalc.hasSelectedParts ? "+฿590" : "฿0"}
                </span>
              </label>

              <label className="flex items-start justify-between gap-2 text-xs cursor-pointer">
                <span className="flex items-start gap-2 text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={addons.tradeIn}
                    onChange={(e) => setAddons((a) => ({ ...a, tradeIn: e.target.checked }))}
                    className="mt-0.5 accent-[var(--ring)] cursor-pointer"
                  />
                  <span>ต้องการเทิร์นเครื่องเก่าลดเพิ่ม</span>
                </span>
                <Link
                  href="/trade-in"
                  className="text-[var(--text)] underline hover:text-[var(--primary)] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] rounded"
                >
                  ประเมินราคา
                </Link>
              </label>
            </div>

            {/* Build Name, Target Budget Progress Bar & Notes */}
            <div className="rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] p-4 space-y-3">
              <div>
                <label
                  htmlFor="builder-build-name"
                  className="text-xs text-[var(--text-muted)] block"
                >
                  ชื่อชุดสเปก
                </label>
                <input
                  id="builder-build-name"
                  type="text"
                  value={buildName}
                  onChange={(e) => setBuildName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus:border-[var(--ring)]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="builder-budget" className="text-[var(--text-muted)]">
                    งบประมาณเป้าหมาย (บาท)
                  </label>
                  <span
                    className={
                      grandTotal > budget
                        ? "text-[var(--danger-text)] font-mono tabular-nums font-bold"
                        : "text-[var(--grade-a-text)] font-mono tabular-nums font-bold"
                    }
                  >
                    {budgetPct}%
                  </span>
                </div>
                <input
                  id="builder-budget"
                  type="number"
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text)] font-mono tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus:border-[var(--ring)]"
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

              <div>
                <label
                  htmlFor="builder-notes"
                  className="text-xs text-[var(--text-muted)] block mb-1"
                >
                  หมายเหตุถึงทีมช่าง
                </label>
                <textarea
                  id="builder-notes"
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="เช่น เน้นเงียบ / อยากเทิร์นการ์ดจอเก่า..."
                  className="w-full px-3 py-2 rounded-[var(--radius-btn)] bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus:border-[var(--ring)]"
                />
              </div>
            </div>
          </aside>
        </div>

        {/* Bottom Collapsible SEO Beginner Guide */}
        <PcBuilderGuideAccordion className="pt-2" />
      </main>

      <StickyCtaBar
        priceLabel={countLabelTh}
        price={grandTotal}
        badgeText={stickyBadgeText}
        badgeVariant={stickyBadgeVariant}
        sublabel={
          addonCalc.assemblyMicroLabelTh ||
          (report.partCount === 0
            ? "เลือกอุปกรณ์เพื่อเริ่มจัดสเปก"
            : `${report.estimatedWattage}W`)
        }
        secondaryLabel="ดูสรุป"
        onSecondaryClick={() => handleJumpSection("summary")}
        ctaLabel="ใส่ตะกร้าทั้งชุด"
        onCtaClick={handleAddBundleToCart}
      />

      <StoreFooter />
    </div>
  );
}

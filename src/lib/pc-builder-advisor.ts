import {
  evaluatePcCompatibility,
  isMultiQtySlot,
  type BuilderQuantities,
  type BuilderSlotKey,
  type CompatibilityIssue,
  type CompatibilityReport,
  type PcPartItem,
} from "./pc-compatibility";

export type BuilderUseCase = "gaming" | "streaming" | "creator";

export interface BuilderAddonsState {
  assembly: boolean;
  windows: boolean;
  tradeIn: boolean;
}

export const DEFAULT_BUILDER_ADDONS: BuilderAddonsState = {
  assembly: true,
  windows: false,
  tradeIn: false,
};

export const CORE_ASSEMBLY_SLOTS: readonly BuilderSlotKey[] = [
  "cpu",
  "mainboard",
  "ram",
  "storage",
  "psu",
  "case",
] as const;

export const WINDOWS_INSTALL_LABEL_TH = "ค่าบริการติดตั้ง (ลูกค้ามี License เอง)";
export const WINDOWS_INSTALL_LABEL_EN = "OS Installation Service (Customer Own License)";

export const BUILDER_ADDON_PRICING = {
  assemblyBaseFee: 1200,
  assemblyFreeMinParts: 6,
  windowsFee: 590,
} as const;

export interface AddonBreakdown {
  hasSelectedParts: boolean;
  assemblyFee: number;
  assemblyFree: boolean;
  assemblyMicroLabelTh: string;
  corePartCount: number;
  windowsFee: number;
  totalAddonFee: number;
  estimatedShipDateIso: string;
  estimatedShipLeadDays: number;
  afterCutoff: boolean;
  cutoffTimeBkk: string;
  estimatedShipLabelTh: string;
  summaryLinesTh: string[];
}

export interface ShipScheduleConfig {
  /** Daily cutoff time in HH:mm (Asia/Bangkok, default "15:00") */
  cutoffTimeBkk?: string;
  /** Closed weekdays in Asia/Bangkok (0=Sunday .. 6=Saturday, default [0]) */
  closedWeekdays?: number[];
  /** Explicit store holiday dates in YYYY-MM-DD (Asia/Bangkok) */
  holidayDates?: string[];
}

export const DEFAULT_SHIP_SCHEDULE_CONFIG: Required<ShipScheduleConfig> = {
  cutoffTimeBkk: "15:00",
  closedWeekdays: [0],
  holidayDates: ["2026-12-31"],
};

const BKK_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function getBkkParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  ymd: string;
} {
  const parts = BKK_FORMATTER.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = p.value;
    }
  }
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const weekday = WEEKDAY_MAP[map.weekday] ?? 0;
  const ymd = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, hour, minute, second, weekday, ymd };
}

export interface NextYearHolidaysStatus {
  currentYear: number;
  nextYear: number;
  nextYearCount: number;
  isNextYearEmpty: boolean;
}

export function checkNextYearHolidaysStatus(
  holidayDates: string[] = DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates,
  referenceDate: Date = new Date()
): NextYearHolidaysStatus {
  const currentYear = getBkkParts(referenceDate).year;
  const nextYear = currentYear + 1;
  const prefix = `${nextYear}-`;
  const nextYearCount = (holidayDates || []).filter(
    (d) => typeof d === "string" && d.trim().startsWith(prefix)
  ).length;
  return {
    currentYear,
    nextYear,
    nextYearCount,
    isNextYearEmpty: nextYearCount === 0,
  };
}

function parseCutoffMinutes(cutoffTimeBkk: string): {
  label: string;
  totalMinutes: number;
} {
  const m = /^(\d{1,2}):(\d{2})$/.exec((cutoffTimeBkk || "").trim());
  if (!m) return { label: "15:00", totalMinutes: 15 * 60 };
  const hh = Math.min(23, Math.max(0, Number(m[1])));
  const mm = Math.min(59, Math.max(0, Number(m[2])));
  return {
    label: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
    totalMinutes: hh * 60 + mm,
  };
}

export function countCoreAssemblyParts(
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null | undefined>>
): number {
  let count = 0;
  for (const slot of CORE_ASSEMBLY_SLOTS) {
    if (selected[slot]) count++;
  }
  return count;
}

export function calculateEstimatedShipDate(
  addons: BuilderAddonsState,
  referenceDate: Date = new Date(),
  scheduleConfig?: ShipScheduleConfig
): {
  estimatedShipDateIso: string;
  estimatedShipLeadDays: number;
  afterCutoff: boolean;
  cutoffTimeBkk: string;
  estimatedShipLabelTh: string;
} {
  const cutoffParsed = parseCutoffMinutes(
    scheduleConfig?.cutoffTimeBkk ?? DEFAULT_SHIP_SCHEDULE_CONFIG.cutoffTimeBkk
  );
  const closedWeekdays =
    scheduleConfig?.closedWeekdays ?? DEFAULT_SHIP_SCHEDULE_CONFIG.closedWeekdays;
  const holidaySet = new Set(
    scheduleConfig?.holidayDates ?? DEFAULT_SHIP_SCHEDULE_CONFIG.holidayDates
  );

  const bkkNow = getBkkParts(referenceDate);
  const nowMinutes = bkkNow.hour * 60 + bkkNow.minute + bkkNow.second / 60;
  const afterCutoff = nowMinutes > cutoffParsed.totalMinutes;

  // Use 12:00 Bangkok (05:00 UTC) as day anchor so Intl.DateTimeFormat(..., timeZone: "Asia/Bangkok") is unambiguous
  const todayNoonUtc = new Date(
    Date.UTC(bkkNow.year, bkkNow.month - 1, bkkNow.day, 5, 0, 0)
  );
  const cursor = new Date(todayNoonUtc.getTime());

  const isStoreHoliday = (d: Date) => {
    const bkkDay = getBkkParts(d);
    return closedWeekdays.includes(bkkDay.weekday) || holidaySet.has(bkkDay.ymd);
  };

  if (afterCutoff) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  while (isStoreHoliday(cursor)) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const requiredBusinessDays = addons.assembly ? 2 : 1;
  for (let i = 0; i < requiredBusinessDays; i++) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    while (isStoreHoliday(cursor)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const estimatedShipDateIso = getBkkParts(cursor).ymd;
  const estimatedShipLeadDays = Math.round(
    (cursor.getTime() - todayNoonUtc.getTime()) / 86_400_000
  );
  const dateTh = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(cursor);

  const estimatedShipLabelTh = addons.assembly
    ? `คาดว่าจะจัดส่งวันที่ ${dateTh} (รวมเวลาประกอบ จัดสาย และ Stress Test 24 ชม. แล้ว • ตัดรอบ ${cutoffParsed.label} น. ไม่นับวันหยุดร้าน)`
    : `คาดว่าจะจัดส่งแยกชิ้นวันที่ ${dateTh} (ตัดรอบ ${cutoffParsed.label} น. ไม่นับวันหยุดร้าน)`;

  return {
    estimatedShipDateIso,
    estimatedShipLeadDays,
    afterCutoff,
    cutoffTimeBkk: cutoffParsed.label,
    estimatedShipLabelTh,
  };
}

export function calculateBuilderAddons(
  addons: BuilderAddonsState,
  selectedOrCoreCount: number | Partial<Record<BuilderSlotKey, PcPartItem | null | undefined>>,
  referenceDate: Date = new Date(),
  scheduleConfig?: ShipScheduleConfig
): AddonBreakdown {
  const hasSelectedParts =
    typeof selectedOrCoreCount === "number"
      ? selectedOrCoreCount > 0
      : Object.values(selectedOrCoreCount).some(Boolean);
  const corePartCount =
    typeof selectedOrCoreCount === "number"
      ? selectedOrCoreCount
      : countCoreAssemblyParts(selectedOrCoreCount);

  const assemblyFree = hasSelectedParts
    ? corePartCount >= BUILDER_ADDON_PRICING.assemblyFreeMinParts
    : false;
  const assemblyFee = hasSelectedParts
    ? addons.assembly
      ? assemblyFree
        ? 0
        : BUILDER_ADDON_PRICING.assemblyBaseFee
      : 0
    : 0;
  const windowsFee = hasSelectedParts && addons.windows ? BUILDER_ADDON_PRICING.windowsFee : 0;
  const totalAddonFee = assemblyFee + windowsFee;
  const assemblyMicroLabelTh = !hasSelectedParts
    ? ""
    : addons.assembly
      ? assemblyFree
        ? "(ฟรีค่าประกอบครบ 6 ชิ้นหลัก)"
        : `(รวมค่าประกอบ ฿${BUILDER_ADDON_PRICING.assemblyBaseFee.toLocaleString()})`
      : "(ไม่รวมค่าประกอบ)";

  const shipEstimate = calculateEstimatedShipDate(addons, referenceDate, scheduleConfig);

  const summaryLinesTh: string[] = [];
  if (hasSelectedParts && addons.assembly) {
    summaryLinesTh.push(
      assemblyFree
        ? "บริการเสริม: ประกอบและจัดสาย + Stress Test 24 ชม. (ฟรี เมื่อเลือกชิ้นหลักครบ 6 ชิ้น)"
        : `บริการเสริม: ประกอบและจัดสาย + Stress Test 24 ชม. (+฿${assemblyFee.toLocaleString()})`
    );
  }
  if (hasSelectedParts && addons.windows) {
    summaryLinesTh.push(
      `บริการเสริม: ${WINDOWS_INSTALL_LABEL_TH} (+฿${windowsFee.toLocaleString()})`
    );
  }
  if (addons.tradeIn) {
    summaryLinesTh.push("บริการเสริม: ต้องการเทิร์นเครื่องเก่าลดเพิ่ม");
  }
  summaryLinesTh.push(shipEstimate.estimatedShipLabelTh);

  return {
    hasSelectedParts,
    assemblyFee,
    assemblyFree,
    assemblyMicroLabelTh,
    corePartCount,
    windowsFee,
    totalAddonFee,
    estimatedShipDateIso: shipEstimate.estimatedShipDateIso,
    estimatedShipLeadDays: shipEstimate.estimatedShipLeadDays,
    afterCutoff: shipEstimate.afterCutoff,
    cutoffTimeBkk: shipEstimate.cutoffTimeBkk,
    estimatedShipLabelTh: shipEstimate.estimatedShipLabelTh,
    summaryLinesTh,
  };
}

export interface AutoBuildResult {
  selected: Partial<Record<BuilderSlotKey, PcPartItem>>;
  report: CompatibilityReport;
  buildName: string;
  targetBudget: number;
  descriptionTh: string;
  budgetNoteTh: string | null;
}

export type AutoBuildOptions =
  | { mode: "budget"; budget: number }
  | { mode: "use_case"; useCase: BuilderUseCase };

interface ScoredBuild {
  selected: Partial<Record<BuilderSlotKey, PcPartItem>>;
  report: CompatibilityReport;
  score: number;
}

function getBuildPerfScore(
  selected: Partial<Record<BuilderSlotKey, PcPartItem>>,
  useCase?: BuilderUseCase
): number {
  const cpu = selected.cpu;
  const gpu = selected.gpu;
  const ram = selected.ram;
  const storage = selected.storage;
  const cooling = selected.cooling;
  const pcCase = selected.case;

  const cpuScore = Number(cpu?.sale_price ?? 0) * (cpu?.condition_type === "used_certified" ? 1.25 : 1.0);
  const gpuScore = Number(gpu?.sale_price ?? 0) * (gpu?.condition_type === "used_certified" ? 1.35 : 1.0);
  const ssdGb = Number(storage?.compatibility_meta?.capacity_gb ?? 500);
  const ramType = String(ram?.compatibility_meta?.ram_type || "");

  if (useCase === "gaming") {
    const x3dBonus = cpu?.sku.includes("X3D") ? 18000 : 0;
    return gpuScore * 1.45 + cpuScore * 0.9 + x3dBonus + (ramType === "DDR5" ? 2500 : 0);
  }

  if (useCase === "streaming") {
    const nvencBonus = gpu && !gpu.sku.includes("6700XT") ? 8000 : 0;
    const multiCoreBonus =
      cpu?.sku.includes("14700K") || cpu?.sku.includes("9800X3D") ? 9000 : 0;
    const ssdBonus = ssdGb >= 1000 ? 4500 : 0;
    return gpuScore * 1.2 + cpuScore * 1.15 + nvencBonus + multiCoreBonus + ssdBonus;
  }

  if (useCase === "creator") {
    const nvencCudaBonus = gpu && !gpu.sku.includes("6700XT") ? 10000 : 0;
    const ssdBonus = ssdGb >= 2000 ? 12000 : ssdGb >= 1000 ? 4000 : 0;
    const fullCaseBonus = pcCase?.sku.includes("O11V") ? 2500 : 0;
    const coolingBonus =
      cooling?.sku.includes("360AIO") || cooling?.sku.includes("NHD15") ? 3000 : 0;
    return (
      gpuScore * 1.25 +
      cpuScore * 1.2 +
      nvencCudaBonus +
      ssdBonus +
      fullCaseBonus +
      coolingBonus
    );
  }

  return gpuScore * 1.25 + cpuScore + (ramType === "DDR5" ? 1800 : 0) + ssdGb * 2;
}

/**
 * Constraint-solving build generator over real in-stock DB parts.
 * Guarantees evaluatePcCompatibility(selected).isCompatible === true.
 */
export function generateRecommendedBuild(
  allParts: PcPartItem[],
  options: AutoBuildOptions
): AutoBuildResult {
  const byRole = (role: BuilderSlotKey) =>
    allParts
      .filter((p) => p.pc_builder_role === role && p.stock_qty > 0)
      .sort((a, b) => a.sale_price - b.sale_price);

  const cpus = byRole("cpu");
  const mbs = byRole("mainboard");
  const rams = byRole("ram");
  const gpus = byRole("gpu");
  const storages = byRole("storage");
  const coolings = byRole("cooling");
  const psus = byRole("psu");
  const cases = byRole("case");

  const validBuilds: ScoredBuild[] = [];

  for (const cpu of cpus) {
    const cpuSocket = String(cpu.compatibility_meta?.socket || "");
    const cpuMem = cpu.compatibility_meta?.supported_memory as string[] | undefined;

    for (const mb of mbs) {
      const mbSocket = String(mb.compatibility_meta?.socket || "");
      if (cpuSocket && mbSocket && cpuSocket !== mbSocket) continue;
      const mbMem = String(mb.compatibility_meta?.ram_type || mb.compatibility_meta?.memory_type || "");
      const mbForm = String(mb.compatibility_meta?.form_factor || "");

      for (const ram of rams) {
        const ramMem = String(ram.compatibility_meta?.ram_type || ram.compatibility_meta?.memory_type || "");
        if (mbMem && ramMem && mbMem !== ramMem) continue;
        if (Array.isArray(cpuMem) && ramMem && !cpuMem.includes(ramMem)) continue;

        for (const pcCase of cases) {
          const supportedForms = pcCase.compatibility_meta?.supported_form_factors as string[] | undefined;
          if (Array.isArray(supportedForms) && mbForm && !supportedForms.includes(mbForm)) continue;

          const maxGpuMm = Number(pcCase.compatibility_meta?.max_gpu_length_mm ?? 999);

          for (const gpu of gpus) {
            const gpuMm = Number(gpu.compatibility_meta?.length_mm ?? 0);
            if (gpuMm > maxGpuMm) continue;

            for (const cooling of coolings) {
              const coolerType = String(cooling.compatibility_meta?.cooler_type || "");
              const radMm = Number(cooling.compatibility_meta?.radiator_mm ?? 0);
              const maxRadMm = Number(pcCase.compatibility_meta?.max_radiator_mm ?? 360);
              if (coolerType === "liquid" && radMm > maxRadMm) continue;
              const coolerHeight = Number(cooling.compatibility_meta?.cooler_height_mm ?? 0);
              const maxCoolerHeight = Number(pcCase.compatibility_meta?.max_cooler_height_mm ?? 999);
              if (coolerHeight > maxCoolerHeight) continue;

              for (const storage of storages) {
                for (const psu of psus) {
                  const candidate: Partial<Record<BuilderSlotKey, PcPartItem>> = {
                    cpu,
                    mainboard: mb,
                    ram,
                    gpu,
                    storage,
                    cooling,
                    psu,
                    case: pcCase,
                  };
                  const report = evaluatePcCompatibility(candidate);
                  if (!report.isCompatible) continue;

                  const hasWarnings = report.issues.some((i) => i.severity === "warning");
                  const useCase = options.mode === "use_case" ? options.useCase : undefined;
                  const perf = getBuildPerfScore(candidate, useCase) - (hasWarnings ? 15000 : 0);
                  validBuilds.push({ selected: candidate, report, score: perf });
                }
              }
            }
          }
        }
      }
    }
  }

  if (validBuilds.length === 0) {
    const empty: Partial<Record<BuilderSlotKey, PcPartItem>> = {};
    return {
      selected: empty,
      report: evaluatePcCompatibility(empty),
      buildName: "สเปกคอม LOOPCORE",
      targetBudget: options.mode === "budget" ? options.budget : 50000,
      descriptionTh: "ไม่พบชุดอุปกรณ์ที่พร้อมส่งครบ 8 ชิ้นในขณะนี้",
      budgetNoteTh: null,
    };
  }

  if (options.mode === "budget") {
    const withinBudget = validBuilds.filter((b) => b.report.totalPrice <= options.budget);
    const labelK = options.budget >= 80000 ? "80K+" : `${Math.round(options.budget / 1000)}K`;

    if (withinBudget.length > 0) {
      withinBudget.sort((a, b) => {
        const warnDiff =
          a.report.issues.filter((i) => i.severity === "warning").length -
          b.report.issues.filter((i) => i.severity === "warning").length;
        if (warnDiff !== 0) return warnDiff;
        if (b.score !== a.score) return b.score - a.score;
        return b.report.totalPrice - a.report.totalPrice;
      });
      const best = withinBudget[0];
      return {
        selected: best.selected,
        report: best.report,
        buildName: `สเปกจัดตามงบ ${labelK}`,
        targetBudget: options.budget,
        descriptionTh: `จัดสเปกคุ้มสุดภายใต้งบ ฿${options.budget.toLocaleString()} (เช็กเข้ากันได้ 7 จุดแล้ว)`,
        budgetNoteTh: null,
      };
    }

    // Budget is below minimum complete 8-part build currently in stock
    const cheapest = [...validBuilds].sort((a, b) => {
      const priceDiff = a.report.totalPrice - b.report.totalPrice;
      if (priceDiff !== 0) return priceDiff;
      return b.score - a.score;
    })[0];

    return {
      selected: cheapest.selected,
      report: cheapest.report,
      buildName: `สเปกเริ่มต้นประหยัดสุด (เป้างบ ${labelK})`,
      targetBudget: options.budget,
      descriptionTh: `ชุดสเปกครบ 8 ชิ้นที่ประหยัดที่สุดในคลังตอนนี้ (฿${cheapest.report.totalPrice.toLocaleString()})`,
      budgetNoteTh: `งบตั้งต้น ฿${options.budget.toLocaleString()} ต่ำกว่าราคาชุดครบ 8 ชิ้นต่ำสุดในคลังตอนนี้ (฿${cheapest.report.totalPrice.toLocaleString()}) — ระบบเลือกชุดเริ่มต้นที่เข้ากันได้ 100% ให้แล้ว สามารถใช้คูปองหรือเทิร์นของเก่าลดเพิ่มได้`,
    };
  }

  // Use-case mode
  const useCaseMeta: Record<
    BuilderUseCase,
    { name: string; desc: string; preferredBudget: number; maxCap: number }
  > = {
    gaming: {
      name: "สเปกสายเล่นเกม (Gaming)",
      desc: "เน้นเฟรมเรตสูง การ์ดจอแรง + ซีพียูเกมมิ่ง ระบายความร้อนดีเยี่ยม",
      preferredBudget: 85000,
      maxCap: 98000,
    },
    streaming: {
      name: "สเปกสายสตรีม (Streaming)",
      desc: "ซีพียูหลายคอร์คู่การ์ดจอ NVIDIA พร้อมพื้นที่จัดเก็บเร็วสำหรับสตรีมลื่นๆ",
      preferredBudget: 65000,
      maxCap: 78000,
    },
    creator: {
      name: "สเปกสายกราฟิก & ตัดต่อ (Creator)",
      desc: "SSD 2TB NVMe + การ์ดจอประมวลผลแรง + เคสใหญ่ระบายความร้อนเต็มระบบ",
      preferredBudget: 105000,
      maxCap: 120000,
    },
  };

  const meta = useCaseMeta[options.useCase];
  const pool = validBuilds.filter((b) => b.report.totalPrice <= meta.maxCap);
  const candidates = pool.length > 0 ? pool : validBuilds;
  candidates.sort((a, b) => {
    const warnDiff =
      a.report.issues.filter((i) => i.severity === "warning").length -
      b.report.issues.filter((i) => i.severity === "warning").length;
    if (warnDiff !== 0) return warnDiff;
    return b.score - a.score;
  });

  const best = candidates[0];
  return {
    selected: best.selected,
    report: best.report,
    buildName: meta.name,
    targetBudget: Math.max(meta.preferredBudget, best.report.totalPrice),
    descriptionTh: meta.desc,
    budgetNoteTh: null,
  };
}

export interface CertifiedSavingSuggestion {
  slot: BuilderSlotKey;
  slotLabelTh: string;
  currentPart: PcPartItem;
  suggestedPart: PcPartItem;
  savingsThb: number;
  headlineTh: string;
}

const SLOT_SHORT_TH: Record<BuilderSlotKey, string> = {
  cpu: "ซีพียู",
  mainboard: "เมนบอร์ด",
  ram: "แรม",
  gpu: "การ์ดจอ",
  storage: "SSD",
  cooling: "ชุดระบายความร้อน",
  psu: "พาวเวอร์ซัพพลาย",
  case: "เคส",
  monitor: "จอมอนิเตอร์",
};

/**
 * Finds compatible LOOP Certified alternatives for currently selected new parts.
 */
export function findCertifiedSavings(
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>,
  allParts: PcPartItem[]
): {
  suggestions: CertifiedSavingSuggestion[];
  totalPotentialSavingsThb: number;
} {
  const suggestions: CertifiedSavingSuggestion[] = [];

  for (const [slotKey, current] of Object.entries(selected) as Array<
    [BuilderSlotKey, PcPartItem | null | undefined]
  >) {
    if (!current || current.condition_type !== "new") continue;

    const certifiedCandidates = allParts.filter(
      (p) =>
        p.pc_builder_role === slotKey &&
        p.condition_type === "used_certified" &&
        p.stock_qty > 0 &&
        p.sale_price < current.sale_price
    );

    let bestCandidate: PcPartItem | null = null;
    let bestRank = -1;

    for (const cand of certifiedCandidates) {
      const testReport = evaluatePcCompatibility({ ...selected, [slotKey]: cand });
      if (!testReport.isCompatible) continue;

      const savings = current.sale_price - cand.sale_price;
      const gradeWeight = cand.condition_grade === "A" ? 50000 : cand.condition_grade === "B" ? 20000 : 0;
      const warnPenalty = testReport.issues.filter((i) => i.severity === "warning").length * 10000;
      const rank = gradeWeight + savings - warnPenalty;

      if (rank > bestRank) {
        bestRank = rank;
        bestCandidate = cand;
      }
    }

    if (bestCandidate) {
      const savingsThb = Math.round(current.sale_price - bestCandidate.sale_price);
      const gradeText = bestCandidate.condition_grade
        ? `เกรด ${bestCandidate.condition_grade}`
        : "QC";
      suggestions.push({
        slot: slotKey,
        slotLabelTh: SLOT_SHORT_TH[slotKey] || slotKey,
        currentPart: current,
        suggestedPart: bestCandidate,
        savingsThb,
        headlineTh: `เปลี่ยน${SLOT_SHORT_TH[slotKey]}เป็น LOOP Certified ${gradeText} (${bestCandidate.name_th}) ประหยัด ฿${savingsThb.toLocaleString()}`,
      });
    }
  }

  suggestions.sort((a, b) => b.savingsThb - a.savingsThb);
  const totalPotentialSavingsThb = suggestions.reduce((sum, s) => sum + s.savingsThb, 0);

  return { suggestions, totalPotentialSavingsThb };
}

export interface CandidateEvaluation {
  isCompatible: boolean;
  hasWarnings: boolean;
  primaryReasonTh: string | null;
  issues: CompatibilityIssue[];
}

export function evaluateCandidateForSlot(
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>,
  slot: BuilderSlotKey,
  candidate: PcPartItem,
  quantities?: BuilderQuantities
): CandidateEvaluation {
  const report = evaluatePcCompatibility({ ...selected, [slot]: candidate }, quantities);
  const errors = report.issues.filter((i) => i.severity === "error");
  const warnings = report.issues.filter((i) => i.severity === "warning");

  return {
    isCompatible: errors.length === 0,
    hasWarnings: warnings.length > 0,
    primaryReasonTh: errors[0]?.messageTh ?? warnings[0]?.messageTh ?? null,
    issues: report.issues,
  };
}

const SHARE_SLOT_ORDER: BuilderSlotKey[] = [
  "cpu",
  "mainboard",
  "ram",
  "gpu",
  "storage",
  "cooling",
  "psu",
  "case",
  "monitor",
];

function normalizeMultiSlotQty(slot: BuilderSlotKey, rawQty?: number): number {
  if (!isMultiQtySlot(slot)) return 1;
  if (typeof rawQty !== "number" || !Number.isFinite(rawQty)) return 1;
  return Math.max(1, Math.floor(rawQty));
}

export function encodeBuildShareParams(
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>,
  addons: BuilderAddonsState,
  quantities?: BuilderQuantities
): string {
  const tokens: string[] = [];
  for (const slot of SHARE_SLOT_ORDER) {
    const sku = selected[slot]?.sku;
    if (!sku) continue;
    const qty = normalizeMultiSlotQty(slot, quantities?.[slot]);
    tokens.push(qty > 1 ? `${sku}*${qty}` : sku);
  }
  const params = new URLSearchParams();
  if (tokens.length > 0) {
    params.set("parts", tokens.join(","));
  }
  const activeAddons: string[] = [];
  if (addons.assembly) activeAddons.push("assembly");
  if (addons.windows) activeAddons.push("windows");
  if (addons.tradeIn) activeAddons.push("tradeIn");
  if (activeAddons.length > 0) {
    params.set("addons", activeAddons.join(","));
  }
  return params.toString();
}

export function decodeBuildShareParams(
  partsParam: string | null,
  addonsParam: string | null,
  allParts: PcPartItem[]
): {
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>;
  addons: BuilderAddonsState;
  quantities: BuilderQuantities;
} {
  const selected: Partial<Record<BuilderSlotKey, PcPartItem | null>> = {};
  const quantities: BuilderQuantities = {};
  if (partsParam) {
    const tokens = partsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const token of tokens) {
      const [rawId, rawQty] = token.split("*").map((s) => s.trim());
      if (!rawId) continue;
      const found = allParts.find((p) => p.sku === rawId || p.id === rawId);
      if (found && found.pc_builder_role) {
        const slot = found.pc_builder_role as BuilderSlotKey;
        selected[slot] = found;
        if (isMultiQtySlot(slot) && rawQty) {
          const parsed = Number.parseInt(rawQty, 10);
          if (Number.isFinite(parsed) && parsed > 1) {
            quantities[slot] = parsed;
          }
        }
      }
    }
  }

  const addons: BuilderAddonsState = { ...DEFAULT_BUILDER_ADDONS };
  if (addonsParam !== null) {
    const set = new Set(
      addonsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    addons.assembly = set.has("assembly");
    addons.windows = set.has("windows");
    addons.tradeIn = set.has("tradeIn");
  }

  return { selected, addons, quantities };
}

export function formatBuildSummaryForLine(input: {
  buildName: string;
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>;
  report: CompatibilityReport;
  addons: BuilderAddonsState;
  shareUrl: string;
  quantities?: BuilderQuantities;
}): {
  text: string;
  lineShareUrl: string;
  lineOaUrl: string;
} {
  const addonCalc = calculateBuilderAddons(input.addons, input.selected);
  const lines = [
    `[LOOPCORE PC Builder] ${input.buildName}`,
    ...SHARE_SLOT_ORDER.filter((slot) => input.selected[slot]).map((slot) => {
      const item = input.selected[slot]!;
      const qty = normalizeMultiSlotQty(slot, input.quantities?.[slot]);
      const lineTotal = item.sale_price * qty;
      return qty > 1
        ? `- ${SLOT_SHORT_TH[slot]}: ${item.name_th} x${qty} (฿${lineTotal.toLocaleString()})`
        : `- ${SLOT_SHORT_TH[slot]}: ${item.name_th} (฿${item.sale_price.toLocaleString()})`;
    }),
    `กำลังไฟโดยประมาณ: ${input.report.estimatedWattage}W (แนะนำ PSU ${input.report.recommendedPsuWattage}W+)`,
    ...addonCalc.summaryLinesTh.map((l) => `* ${l}`),
    `รวมสุทธิ: ฿${(input.report.totalPrice + addonCalc.totalAddonFee).toLocaleString()}`,
    `ลิงก์สเปก: ${input.shareUrl}`,
  ];
  const text = lines.join("\n");
  return {
    text,
    lineShareUrl: `https://line.me/R/msg/text/?${encodeURIComponent(text)}`,
    lineOaUrl: "https://line.me/R/ti/p/@loopcore",
  };
}

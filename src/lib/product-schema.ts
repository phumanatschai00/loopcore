import { z } from "zod";
import { maskSerialNumber, normalizeCondition, type ProductGrade, type WarrantyType } from "@/lib/standards";

export const v3ProductSchema = z.object({
  id: z.string(),
  sku: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  name_th: z.string().min(1),
  brand: z.string().min(1),
  condition: z.enum(["new", "certified", "clearance"]),
  grade: z.enum(["A", "B", "C", "Clearance"]).nullable(),
  warranty: z.object({
    type: z.enum(["official", "shop", "none"]),
    days: z.number().int().min(0),
  }),
  serial_masked: z.string().nullable(),
  qc: z.object({
    burn_in_hours: z.number().nonnegative().nullable(),
    max_temp_c: z.number().nonnegative().nullable(),
    time_spy: z.number().nonnegative().nullable(),
    passed: z.boolean(),
    score: z.number().int().min(0).max(100).nullable(),
    summary: z.string(),
    raw: z.record(z.string(), z.unknown()),
  }),
  specs: z.record(z.string(), z.unknown()),
  price: z.number().nonnegative(),
  new_price_ref: z.number().nonnegative().nullable(),
  shipping: z.object({
    weight_kg: z.number().positive(),
    dimensions_cm: z.string().min(1),
    fragile: z.boolean(),
  }),
  photos: z.array(z.string().min(1)).min(1),
  requires_consent: z.boolean(),
});

export type V3ProductView = z.infer<typeof v3ProductSchema>;

export interface RichOverviewItem {
  title: string;
  subtitle?: string;
  body: string;
  image_url?: string;
  image_alt?: string;
  icon?: string;
  metric?: string;
}

export type PrebuiltPartKey =
  | "cpu"
  | "mainboard"
  | "gpu"
  | "ram"
  | "storage"
  | "psu"
  | "case"
  | "cooling";

export interface PrebuiltComponentSpec {
  key: PrebuiltPartKey;
  categoryTh: string;
  model: string;
  conditionType: "new" | "used_certified" | "clearance";
  conditionGrade?: "A" | "B" | "C" | "Clearance" | null;
  warrantyType: "official" | "shop" | "none";
  warrantyDays: number;
}

export interface GameFpsEntry {
  game: string;
  fps1080p: number;
  fps1440p: number;
  preset?: string;
}

export interface ProductBenchmarkData {
  timeSpyScore: number | null;
  peakTempC: number | null;
  burnInHours: number | null;
  burnInStatusTh: string;
  testBenchNoteTh?: string;
  games: GameFpsEntry[];
}

const VALID_PREBUILT_PART_KEYS = new Set<PrebuiltPartKey>([
  "cpu",
  "mainboard",
  "gpu",
  "ram",
  "storage",
  "psu",
  "case",
  "cooling",
]);

function parsePositiveIntOrZero(v: unknown): number {
  const n = parseNumberOrNull(v);
  if (n == null || n < 0) return 0;
  return Math.round(n);
}

export function parsePrebuiltComponents(compatMeta: unknown): PrebuiltComponentSpec[] {
  if (!compatMeta || typeof compatMeta !== "object") return [];
  const rawList = (compatMeta as Record<string, unknown>).prebuilt_components;
  if (!Array.isArray(rawList)) return [];

  const result: PrebuiltComponentSpec[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const key = typeof rec.key === "string" ? (rec.key as PrebuiltPartKey) : null;
    if (!key || !VALID_PREBUILT_PART_KEYS.has(key)) continue;

    const categoryTh = typeof rec.categoryTh === "string" ? rec.categoryTh.trim() : "";
    const model = typeof rec.model === "string" ? rec.model.trim() : "";
    if (!categoryTh || !model) continue;

    const rawCondition = rec.conditionType;
    const conditionType: PrebuiltComponentSpec["conditionType"] =
      rawCondition === "used_certified" || rawCondition === "clearance" || rawCondition === "new"
        ? rawCondition
        : rawCondition === "certified"
          ? "used_certified"
          : "new";

    const rawGrade = rec.conditionGrade;
    const conditionGrade: PrebuiltComponentSpec["conditionGrade"] =
      rawGrade === "A" || rawGrade === "B" || rawGrade === "C" || rawGrade === "Clearance"
        ? rawGrade
        : rawGrade === null
          ? null
          : undefined;

    const rawWarrantyType = rec.warrantyType;
    const warrantyType: PrebuiltComponentSpec["warrantyType"] =
      rawWarrantyType === "official" || rawWarrantyType === "shop" || rawWarrantyType === "none"
        ? rawWarrantyType
        : conditionType === "new"
          ? "official"
          : conditionType === "clearance"
            ? "none"
            : "shop";

    result.push({
      key,
      categoryTh,
      model,
      conditionType,
      ...(conditionGrade !== undefined ? { conditionGrade } : {}),
      warrantyType,
      warrantyDays: parsePositiveIntOrZero(rec.warrantyDays),
    });
  }

  return result;
}

export function parseProductBenchmarks(
  testResults: unknown,
  qc?: {
    time_spy?: number | null;
    max_temp_c?: number | null;
    burn_in_hours?: number | null;
    passed?: boolean;
  }
): ProductBenchmarkData | null {
  const root =
    testResults && typeof testResults === "object"
      ? (testResults as Record<string, unknown>)
      : {};
  const rawBench =
    root.benchmarks && typeof root.benchmarks === "object"
      ? (root.benchmarks as Record<string, unknown>)
      : null;

  const games: GameFpsEntry[] = [];
  if (rawBench && Array.isArray(rawBench.games)) {
    for (const item of rawBench.games) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const game = typeof rec.game === "string" ? rec.game.trim() : "";
      const fps1080p = parseNumberOrNull(rec.fps1080p);
      const fps1440p = parseNumberOrNull(rec.fps1440p);
      if (!game || fps1080p == null || fps1440p == null || fps1080p < 0 || fps1440p < 0) {
        continue;
      }
      const preset = typeof rec.preset === "string" && rec.preset.trim() ? rec.preset.trim() : undefined;
      games.push({
        game,
        fps1080p: Math.round(fps1080p),
        fps1440p: Math.round(fps1440p),
        ...(preset ? { preset } : {}),
      });
    }
  }

  const timeSpyScore = parseNumberOrNull(
    rawBench?.timeSpyScore ??
      rawBench?.time_spy ??
      qc?.time_spy ??
      root.time_spy ??
      root.timespy_graphics ??
      root.timespy_score
  );
  const peakTempC = parseNumberOrNull(
    rawBench?.peakTempC ??
      rawBench?.peak_temp_c ??
      qc?.max_temp_c ??
      root.max_temp_c ??
      root.furmark_30m_temp ??
      root.stress_temp_max
  );
  const burnInHours = parseNumberOrNull(
    rawBench?.burnInHours ??
      rawBench?.burn_in_hours ??
      qc?.burn_in_hours ??
      root.burn_in_hours
  );

  if (!rawBench && games.length === 0 && timeSpyScore == null && peakTempC == null) {
    return null;
  }

  const rawStatus =
    typeof rawBench?.burnInStatusTh === "string" && rawBench.burnInStatusTh.trim()
      ? rawBench.burnInStatusTh.trim()
      : "";
  const burnInStatusTh =
    rawStatus ||
    (burnInHours != null && burnInHours > 0
      ? `ผ่าน Burn-in ${burnInHours} ชม.`
      : qc?.passed
        ? "ผ่านการทดสอบเสถียรภาพ Lab QC"
        : "รอผลทดสอบ Burn-in");

  const testBenchNoteTh =
    typeof rawBench?.testBenchNoteTh === "string" && rawBench.testBenchNoteTh.trim()
      ? rawBench.testBenchNoteTh.trim()
      : undefined;

  return {
    timeSpyScore: timeSpyScore != null ? Math.round(timeSpyScore) : null,
    peakTempC: peakTempC != null ? Math.round(peakTempC) : null,
    burnInHours: burnInHours != null ? Math.round(burnInHours) : null,
    burnInStatusTh,
    ...(testBenchNoteTh ? { testBenchNoteTh } : {}),
    games,
  };
}

export interface RawProductRow {
  id: string;
  sku: string;
  slug: string;
  name: string;
  name_th: string;
  brand: string;
  condition_type: string;
  condition_grade?: string | null;
  warranty_type?: string | null;
  warranty_days: number;
  qc_passed?: boolean | null;
  requires_consent?: boolean | null;
  inspection_score?: number | null;
  inspection_summary?: string | null;
  test_results?: Record<string, unknown> | null;
  compatibility_meta?: Record<string, unknown> | null;
  sale_price: number;
  compare_at_price?: number | null;
  shipping_meta?: Record<string, unknown> | null;
  image_url?: string | null;
  photos?: Array<{ url?: string } | string> | null;
  raw_serial?: string | null;
  official_url?: string | null;
  rich_overview?: RichOverviewItem[] | null;
  [key: string]: unknown;
}

function parseNumberOrNull(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const cleaned = Number(v.replace(/[^\d.-]/g, ""));
    return Number.isFinite(cleaned) ? cleaned : null;
  }
  return null;
}

export function serializeV3Product<T extends RawProductRow>(row: T) {
  const condition = normalizeCondition(row.condition_type);
  const grade = (row.condition_grade ?? (condition === "clearance" ? "Clearance" : null)) as ProductGrade | null;
  const warrantyType: WarrantyType =
    row.warranty_type === "official" || row.warranty_type === "shop" || row.warranty_type === "none"
      ? row.warranty_type
      : condition === "new"
        ? "official"
        : condition === "clearance"
          ? "none"
          : "shop";

  const testResults = (row.test_results && typeof row.test_results === "object" ? row.test_results : {}) as Record<string, unknown>;
  const compatMeta = (row.compatibility_meta && typeof row.compatibility_meta === "object" ? row.compatibility_meta : {}) as Record<string, unknown>;
  const shipMeta = (row.shipping_meta && typeof row.shipping_meta === "object" ? row.shipping_meta : {}) as Record<string, unknown>;

  const photoUrls: string[] = [];
  if (Array.isArray(row.photos)) {
    for (const p of row.photos) {
      const url = typeof p === "string" ? p : p?.url;
      if (url && !photoUrls.includes(url)) photoUrls.push(url);
    }
  }
  if (photoUrls.length === 0) {
    photoUrls.push(row.image_url || "/images/hardware/cpu.svg");
  }

  const serialMasked = maskSerialNumber(row.raw_serial ?? null);

  // Strip raw_serial so unmasked serials never leak into public JSON
  const safeRow = { ...row };
  delete safeRow.raw_serial;

  const qcBurnInHours = parseNumberOrNull(testResults.burn_in_hours);
  const qcMaxTempC = parseNumberOrNull(
    testResults.max_temp_c ?? testResults.furmark_30m_temp ?? testResults.stress_temp_max
  );
  const qcTimeSpy = parseNumberOrNull(
    testResults.time_spy ?? testResults.timespy_graphics ?? testResults.timespy_score
  );
  const qcPassed = Boolean(row.qc_passed ?? testResults.passed ?? condition !== "new");

  return {
    ...safeRow,
    condition,
    grade,
    warranty: {
      type: warrantyType,
      days: Number(row.warranty_days ?? 0),
    },
    warranty_type: warrantyType,
    serial_masked: serialMasked,
    qc: {
      burn_in_hours: qcBurnInHours,
      max_temp_c: qcMaxTempC,
      time_spy: qcTimeSpy,
      passed: qcPassed,
      score: row.inspection_score ?? null,
      summary: row.inspection_summary ?? "",
      raw: testResults,
    },
    compatibility_specs: compatMeta,
    prebuilt_components: parsePrebuiltComponents(compatMeta),
    benchmarks: parseProductBenchmarks(testResults, {
      time_spy: qcTimeSpy,
      max_temp_c: qcMaxTempC,
      burn_in_hours: qcBurnInHours,
      passed: qcPassed,
    }),
    price: Number(row.sale_price ?? 0),
    new_price_ref: row.compare_at_price != null ? Number(row.compare_at_price) : null,
    shipping: {
      weight_kg: parseNumberOrNull(shipMeta.weight_kg) ?? 1.0,
      dimensions_cm: typeof shipMeta.dimensions_cm === "string" && shipMeta.dimensions_cm ? shipMeta.dimensions_cm : "25x20x10",
      fragile: Boolean(shipMeta.fragile ?? false),
    },
    photos: photoUrls,
    requires_consent: Boolean(row.requires_consent ?? condition === "clearance"),
    official_url: typeof row.official_url === "string" ? row.official_url : "",
    rich_overview: Array.isArray(row.rich_overview) ? row.rich_overview : [],
  };
}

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
      burn_in_hours: parseNumberOrNull(testResults.burn_in_hours),
      max_temp_c: parseNumberOrNull(testResults.max_temp_c ?? testResults.furmark_30m_temp ?? testResults.stress_temp_max),
      time_spy: parseNumberOrNull(testResults.time_spy ?? testResults.timespy_graphics ?? testResults.timespy_score),
      passed: Boolean(row.qc_passed ?? testResults.passed ?? condition !== "new"),
      score: row.inspection_score ?? null,
      summary: row.inspection_summary ?? "",
      raw: testResults,
    },
    compatibility_specs: compatMeta,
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

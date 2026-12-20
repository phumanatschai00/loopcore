import type { BuilderSlotKey, PcPartItem } from "@/lib/pc-compatibility";

export interface PartSpecPair {
  label: string;
  value: string;
}

export interface CategoryFilterOption {
  value: string;
  label: string;
}

export interface CategoryFilterGroup {
  key: string;
  labelTh: string;
  options: CategoryFilterOption[];
}

function combinedText(part: PcPartItem): string {
  return `${part.name || ""} ${part.name_th || ""}`.trim();
}

function readMetaString(meta: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function readMetaNumber(meta: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === "number" && Number.isFinite(val) && val > 0) return val;
    if (typeof val === "string" && val.trim()) {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return null;
}

function readMetaStringArray(meta: Record<string, unknown>, key: string): string[] {
  const val = meta[key];
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function normalizeFormFactor(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if (upper === "MICRO-ATX" || upper === "MATX" || upper === "M-ATX") return "mATX";
  if (upper === "MINI-ITX" || upper === "MITX" || upper === "ITX") return "ITX";
  if (upper === "E-ATX" || upper === "EATX") return "E-ATX";
  if (upper === "ATX") return "ATX";
  return raw.trim();
}

function formatCapacityGb(gb: number): string {
  if (gb >= 1000 && gb % 1000 === 0) return `${gb / 1000}TB`;
  if (gb >= 1024 && gb % 1024 === 0) return `${gb / 1024}TB`;
  return `${gb}GB`;
}

function formatCompactPowerConnector(raw: string): string {
  const text = raw.trim();
  if (!text) return "";
  return text
    .replace(/\b1x\s*16-pin\s*\((12V-2x6|12VHPWR)\)/gi, "$1")
    .replace(/\bPCIe\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*\+\s*/g, " + ")
    .trim();
}

function formatCompactInterface(raw: string): string {
  const text = raw.trim();
  if (!text) return "";
  const pcieMatch = text.match(/PCIe\s*(\d+(?:\.\d+)?)/i);
  if (pcieMatch && /nvme/i.test(text)) return `NVMe Gen${pcieMatch[1].replace(/\.0$/, "")}`;
  if (/nvme/i.test(text)) return "M.2 NVMe";
  if (/sata/i.test(text)) return "SATA";
  return text;
}

function formatResolutionLabel(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/\s+/g, "");
  if (clean === "3840x2160") return "4K (2160p)";
  if (clean === "2560x1440") return "QHD (1440p)";
  if (clean === "1920x1080") return "FHD (1080p)";
  if (clean === "3440x1440") return "UWQHD";
  return raw.trim();
}

function extractSocket(part: PcPartItem): string {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "socket");
  if (fromMeta) return fromMeta.replace(/\s+/g, "").toUpperCase();
  const match = combinedText(part).match(/\b(AM[45]|LGA\s?1851|LGA\s?1700|LGA\s?1200)\b/i);
  return match ? match[1].replace(/\s+/g, "").toUpperCase() : "";
}

function extractRamTypes(part: PcPartItem): string[] {
  const meta = part.compatibility_meta ?? {};
  const arr = readMetaStringArray(meta, "supported_memory").map((s) => s.toUpperCase());
  if (arr.length > 0) return Array.from(new Set(arr));
  const single = readMetaString(meta, "ram_type", "memory_type").toUpperCase();
  if (single) return [single];
  const text = combinedText(part);
  const found = new Set<string>();
  if (/\bDDR5\b/i.test(text)) found.add("DDR5");
  if (/\bDDR4\b|\bD4\b/i.test(text)) found.add("DDR4");
  return Array.from(found);
}

function extractFormFactors(part: PcPartItem, slot: BuilderSlotKey): string[] {
  const meta = part.compatibility_meta ?? {};
  if (slot === "case") {
    const supported = readMetaStringArray(meta, "supported_form_factors").map(normalizeFormFactor);
    if (supported.length > 0) return Array.from(new Set(supported));
  }
  const single = readMetaString(meta, "form_factor");
  if (single) return [normalizeFormFactor(single)];
  const match = combinedText(part).match(/\b(E-ATX|Micro-ATX|Mini-ITX|mATX|M-ATX|ATX|ITX)\b/i);
  return match ? [normalizeFormFactor(match[1])] : [];
}

function extractChipset(part: PcPartItem): string {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "chipset");
  if (fromMeta) return fromMeta.toUpperCase();
  const match = combinedText(part).match(
    /\b(X870E|X870|X670E|X670|B850|B650E|B650|A620|Z890|Z790|Z690|B760|B660|H610|B550|X570)(?:M)?\b/i
  );
  return match ? match[1].toUpperCase() : "";
}

function extractSeries(part: PcPartItem, slot: BuilderSlotKey): string {
  const text = combinedText(part);
  if (slot === "cpu") {
    const ryzen = text.match(/\bRyzen\s*[3579]\b/i);
    if (ryzen) return ryzen[0].replace(/\s+/g, " ");
    const intel = text.match(/\bCore\s*(?:Ultra\s*[579]|i[3579])\b/i);
    if (intel) return intel[0].replace(/\s+/g, " ");
    return "";
  }
  if (slot === "gpu") {
    const rtx = text.match(/\bRTX\s*(\d{4})(?:\s*(Ti|SUPER))?\b/i);
    if (rtx) {
      const suffix = rtx[2] ? ` ${rtx[2].toUpperCase() === "TI" ? "Ti" : "SUPER"}` : "";
      return `RTX ${rtx[1]}${suffix}`;
    }
    const rx = text.match(/\bRX\s*(\d{4})(?:\s*(XTX|XT))?\b/i);
    if (rx) {
      const suffix = rx[2] ? ` ${rx[2].toUpperCase()}` : "";
      return `RX ${rx[1]}${suffix}`;
    }
  }
  return "";
}

function extractCapacityGb(part: PcPartItem): number | null {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaNumber(meta, "capacity_gb");
  if (fromMeta) return fromMeta;
  const text = combinedText(part);
  const tb = text.match(/\b(\d+(?:\.\d+)?)\s*TB\b/i);
  if (tb) return Math.round(Number(tb[1]) * 1000);
  const gb = text.match(/\b(\d+)\s*GB\b/i);
  if (gb) return Number(gb[1]);
  return null;
}

function extractVramGb(part: PcPartItem): number | null {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaNumber(meta, "vram_gb");
  if (fromMeta) return fromMeta;
  const match = combinedText(part).match(/\b(6|8|10|12|16|20|24|32)\s*GB\b/i);
  return match ? Number(match[1]) : null;
}

function extractCoolerType(part: PcPartItem): "liquid" | "air" | "" {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "cooler_type").toLowerCase();
  if (fromMeta === "liquid" || fromMeta === "aio") return "liquid";
  if (fromMeta === "air") return "air";
  const text = combinedText(part);
  if (/\b(liquid|aio|kraken|freezer|360|280|240)\b/i.test(text) && !/air/i.test(text)) {
    return "liquid";
  }
  if (/\b(air|tower|heatsink|hyper|ak\d{3}|nh-|dark rock)\b/i.test(text)) {
    return "air";
  }
  return "";
}

function extractRadiatorMm(part: PcPartItem): number | null {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaNumber(meta, "radiator_mm");
  if (fromMeta) return fromMeta;
  if (extractCoolerType(part) === "liquid") {
    const match = combinedText(part).match(/\b(120|240|280|360|420)\s*(?:mm)?\b/i);
    if (match) return Number(match[1]);
  }
  return null;
}

function extractWattage(part: PcPartItem): number | null {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaNumber(meta, "wattage");
  if (fromMeta) return fromMeta;
  const match = combinedText(part).match(/\b(\d{3,4})\s*W\b/i);
  return match ? Number(match[1]) : null;
}

function extractPsuRating(part: PcPartItem): string {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "rating");
  if (fromMeta) return fromMeta;
  const match = combinedText(part).match(
    /80\+\s*(Titanium|Platinum|Gold|Silver|Bronze|White)/i
  );
  return match ? `80+ ${match[1][0].toUpperCase()}${match[1].slice(1).toLowerCase()}` : "";
}

function extractResolution(part: PcPartItem): string {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "resolution");
  if (fromMeta) return formatResolutionLabel(fromMeta);
  const text = combinedText(part);
  if (/\b4K|UHD|2160p\b/i.test(text)) return "4K (2160p)";
  if (/\bQHD|2K|1440p\b/i.test(text)) return "QHD (1440p)";
  if (/\bFHD|1080p\b/i.test(text)) return "FHD (1080p)";
  return "";
}

function extractRefreshHz(part: PcPartItem): number | null {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaNumber(meta, "refresh_hz");
  if (fromMeta) return fromMeta;
  const match = combinedText(part).match(/\b(\d{2,3})\s*Hz\b/i);
  return match ? Number(match[1]) : null;
}

function extractWattageTier(wattage: number | null): { value: string; label: string } | null {
  if (!wattage) return null;
  if (wattage < 700) return { value: "under_700", label: "< 700W" };
  if (wattage <= 850) return { value: "700_850", label: "700W – 850W" };
  return { value: "over_850", label: "> 850W" };
}

function extractRefreshTier(hz: number | null): { value: string; label: string } | null {
  if (!hz) return null;
  if (hz >= 240) return { value: "240_plus", label: "240Hz+" };
  if (hz >= 144) return { value: "144_239", label: "144Hz – 239Hz" };
  return { value: "under_144", label: "60Hz – 120Hz" };
}

function extractStorageInterface(part: PcPartItem): string {
  const meta = part.compatibility_meta ?? {};
  const fromMeta = readMetaString(meta, "interface");
  if (fromMeta) return formatCompactInterface(fromMeta);
  const text = combinedText(part);
  const gen = text.match(/Gen\s*(\d)|PCIe\s*(\d(?:\.\d)?)/i);
  if (gen && /nvme/i.test(text)) {
    const num = (gen[1] || gen[2]).replace(/\.0$/, "");
    return `NVMe Gen${num}`;
  }
  if (/nvme/i.test(text)) return "M.2 NVMe";
  if (/sata/i.test(text)) return "SATA";
  return "";
}

function addPair(pairs: PartSpecPair[], label: string, value: string | null | undefined) {
  if (pairs.length >= 6) return;
  const clean = String(value ?? "").trim();
  if (!clean) return;
  if (pairs.some((p) => p.label === label)) return;
  pairs.push({ label, value: clean });
}

export function getPartSpecPairs(part: PcPartItem): PartSpecPair[] {
  const meta = part.compatibility_meta ?? {};
  const text = combinedText(part);
  const role = String(part.pc_builder_role || "").toLowerCase() as BuilderSlotKey | "";
  const pairs: PartSpecPair[] = [];

  if (role === "cpu") {
    addPair(pairs, "Socket", extractSocket(part));

    const cores = readMetaNumber(meta, "cores");
    const threads = readMetaNumber(meta, "threads");
    if (cores && threads) {
      addPair(pairs, "คอร์/เธรด", `${cores}C / ${threads}T`);
    } else if (cores) {
      addPair(pairs, "คอร์", `${cores} คอร์`);
    } else {
      const ctMatch = text.match(/(\d+)\s*C\s*\/\s*(\d+)\s*T/i);
      const coreMatch = text.match(/(\d+)\s*[- ]?Core/i);
      if (ctMatch) addPair(pairs, "คอร์/เธรด", `${ctMatch[1]}C / ${ctMatch[2]}T`);
      else if (coreMatch) addPair(pairs, "คอร์", `${coreMatch[1]} คอร์`);
    }

    const tdp = readMetaNumber(meta, "tdp_w", "tdp_watts");
    if (tdp) addPair(pairs, "TDP", `${tdp}W`);

    const ramTypes = extractRamTypes(part);
    if (ramTypes.length > 0) addPair(pairs, "RAM", ramTypes.join(" / "));

    addPair(pairs, "ซีรีส์", extractSeries(part, "cpu"));
    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "mainboard") {
    addPair(pairs, "Socket", extractSocket(part));

    const forms = extractFormFactors(part, "mainboard");
    if (forms.length > 0) addPair(pairs, "ขนาดบอร์ด", forms[0]);

    const ramTypes = extractRamTypes(part);
    if (ramTypes.length > 0) addPair(pairs, "RAM", ramTypes.join(" / "));

    addPair(pairs, "ชิปเซ็ต", extractChipset(part));

    const wifiMatch = text.match(/\bWi-?Fi(?:\s*(7|6E|6|5))?\b/i);
    if (wifiMatch) {
      addPair(pairs, "WiFi", wifiMatch[1] ? `WiFi ${wifiMatch[1].toUpperCase()}` : "รองรับ");
    }
    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "ram") {
    const cap = extractCapacityGb(part);
    if (cap) addPair(pairs, "ความจุ", formatCapacityGb(cap));

    const ramTypes = extractRamTypes(part);
    if (ramTypes.length > 0) addPair(pairs, "ชนิด", ramTypes[0]);

    const speed = readMetaNumber(meta, "speed_mhz", "speed_mts");
    if (speed) {
      addPair(pairs, "ความเร็ว", `${speed} MT/s`);
    } else {
      const speedMatch = text.match(/DDR[45][-\s]+(\d{4})/i);
      if (speedMatch) addPair(pairs, "ความเร็ว", `${speedMatch[1]} MT/s`);
    }

    const kitParen = text.match(/\((\d+)\s*[xX×]\s*(\d+)\s*(?:GB)?\)/);
    const kitPlain = text.match(/\b([24])\s*[xX×]\s*(\d+)\s*GB\b/i);
    if (kitParen) {
      const a = Number(kitParen[1]);
      const b = Number(kitParen[2]);
      const sticks = a <= 4 ? a : b;
      const perStick = a <= 4 ? b : a;
      addPair(pairs, "ชุดแถว", `${sticks}×${perStick}GB`);
    } else if (kitPlain) {
      addPair(pairs, "ชุดแถว", `${kitPlain[1]}×${kitPlain[2]}GB`);
    }
    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "gpu") {
    const vram = extractVramGb(part);
    const memMatch = text.match(/\b(GDDR6X|GDDR6|GDDR7)\b/i);
    if (vram) {
      addPair(pairs, "VRAM", memMatch ? `${vram}GB ${memMatch[1].toUpperCase()}` : `${vram}GB`);
    }

    const len = readMetaNumber(meta, "length_mm");
    if (len) addPair(pairs, "ความยาว", `${len} mm`);

    const tdp = readMetaNumber(meta, "tdp_w", "tdp_watts");
    if (tdp) addPair(pairs, "TDP", `${tdp}W`);

    const conn = formatCompactPowerConnector(readMetaString(meta, "power_connector"));
    if (conn) addPair(pairs, "หัวไฟ", conn);

    addPair(pairs, "ชิป", extractSeries(part, "gpu"));
    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "storage") {
    const cap = extractCapacityGb(part);
    if (cap) addPair(pairs, "ความจุ", formatCapacityGb(cap));

    addPair(pairs, "อินเทอร์เฟซ", extractStorageInterface(part));

    const formMatch = text.match(/\b(M\.2(?:\s*2280)?|2\.5["”]?|3\.5["”]?)\b/i);
    if (formMatch) addPair(pairs, "ขนาด", formMatch[1].replace(/\s+/g, " "));
    else if (/nvme/i.test(text)) addPair(pairs, "ขนาด", "M.2");

    addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "cooling") {
    const type = extractCoolerType(part);
    if (type === "liquid") addPair(pairs, "ประเภท", "ชุดน้ำ (AIO)");
    else if (type === "air") addPair(pairs, "ประเภท", "ซิงค์ลม");

    const rad = extractRadiatorMm(part);
    if (rad) addPair(pairs, "หม้อน้ำ", `${rad} mm`);

    const height = readMetaNumber(meta, "cooler_height_mm");
    if (height) addPair(pairs, "ความสูง", `${height} mm`);

    const tdp = readMetaNumber(meta, "tdp_w", "tdp_watts");
    if (tdp) addPair(pairs, "TDP", `${tdp}W`);

    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "psu") {
    const wattage = extractWattage(part);
    if (wattage) addPair(pairs, "กำลังไฟ", `${wattage}W`);

    addPair(pairs, "มาตรฐาน", extractPsuRating(part));

    const atxMatch = text.match(/\bATX\s*(3\.[01])\b/i);
    if (atxMatch) addPair(pairs, "เวอร์ชัน", `ATX ${atxMatch[1]}`);

    const conn = formatCompactPowerConnector(readMetaString(meta, "power_connector"));
    if (conn) addPair(pairs, "หัวไฟ GPU", conn);

    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "case") {
    const forms = extractFormFactors(part, "case");
    if (forms.length > 0) addPair(pairs, "บอร์ด", forms.join(" / "));

    const maxGpu = readMetaNumber(meta, "max_gpu_length_mm");
    if (maxGpu) addPair(pairs, "GPU สูงสุด", `${maxGpu} mm`);

    const maxRad = readMetaNumber(meta, "max_radiator_mm");
    if (maxRad) addPair(pairs, "หม้อน้ำสูงสุด", `${maxRad} mm`);

    const maxCooler = readMetaNumber(meta, "max_cooler_height_mm");
    if (maxCooler) addPair(pairs, "ซิงค์สูงสุด", `${maxCooler} mm`);

    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else if (role === "monitor") {
    const size = readMetaNumber(meta, "size_inch");
    if (size) {
      addPair(pairs, "ขนาดจอ", `${size}"`);
    } else {
      const sizeMatch = text.match(/\b(24|27|28|32|34|38|42|45|49)(?:\.\d)?\s*(?:["”]|นิ้ว)/);
      if (sizeMatch) addPair(pairs, "ขนาดจอ", `${sizeMatch[1]}"`);
    }

    addPair(pairs, "ความละเอียด", extractResolution(part));

    const hz = extractRefreshHz(part);
    if (hz) addPair(pairs, "รีเฟรชเรต", `${hz} Hz`);

    const panelMatch = text.match(/\b(QD-OLED|WOLED|OLED|Mini-?LED|Fast\s*IPS|IPS|VA|TN)\b/i);
    if (panelMatch) addPair(pairs, "พาเนล", panelMatch[1].toUpperCase());

    if (pairs.length < 4) addPair(pairs, "แบรนด์", part.brand);
  } else {
    addPair(pairs, "แบรนด์", part.brand);
    addPair(pairs, "SKU", part.sku);
  }

  return pairs.slice(0, 6);
}

function getFilterValuesForKey(
  part: PcPartItem,
  slot: BuilderSlotKey,
  key: string
): string[] {
  if (key === "brand") return part.brand?.trim() ? [part.brand.trim()] : [];
  if (key === "socket") {
    const s = extractSocket(part);
    return s ? [s] : [];
  }
  if (key === "ram_type") return extractRamTypes(part);
  if (key === "form_factor") return extractFormFactors(part, slot);
  if (key === "chipset") {
    const c = extractChipset(part);
    return c ? [c] : [];
  }
  if (key === "series") {
    const s = extractSeries(part, slot);
    return s ? [s] : [];
  }
  if (key === "capacity_gb") {
    const cap = extractCapacityGb(part);
    return cap ? [String(cap)] : [];
  }
  if (key === "vram") {
    const vram = extractVramGb(part);
    return vram ? [String(vram)] : [];
  }
  if (key === "interface") {
    const iface = extractStorageInterface(part);
    return iface ? [iface] : [];
  }
  if (key === "cooler_type") {
    const t = extractCoolerType(part);
    return t ? [t] : [];
  }
  if (key === "radiator_mm") {
    const rad = extractRadiatorMm(part);
    return rad ? [String(rad)] : [];
  }
  if (key === "wattage_tier") {
    const tier = extractWattageTier(extractWattage(part));
    return tier ? [tier.value] : [];
  }
  if (key === "rating") {
    const r = extractPsuRating(part);
    return r ? [r] : [];
  }
  if (key === "resolution") {
    const res = extractResolution(part);
    return res ? [res] : [];
  }
  if (key === "refresh_tier") {
    const tier = extractRefreshTier(extractRefreshHz(part));
    return tier ? [tier.value] : [];
  }
  return [];
}

function buildFilterGroup(
  slotParts: PcPartItem[],
  slot: BuilderSlotKey,
  key: string,
  labelTh: string,
  formatLabel?: (value: string) => string,
  sortFn?: (a: CategoryFilterOption, b: CategoryFilterOption) => number
): CategoryFilterGroup | null {
  const unique = new Set<string>();
  for (const part of slotParts) {
    for (const val of getFilterValuesForKey(part, slot, key)) {
      if (val) unique.add(val);
    }
  }
  if (unique.size < 2) return null;
  const options: CategoryFilterOption[] = Array.from(unique).map((value) => ({
    value,
    label: formatLabel ? formatLabel(value) : value,
  }));
  options.sort(sortFn ?? ((a, b) => a.label.localeCompare(b.label, "en")));
  return { key, labelTh, options };
}

const WATTAGE_TIER_LABELS: Record<string, string> = {
  under_700: "< 700W",
  "700_850": "700W – 850W",
  over_850: "> 850W",
};
const WATTAGE_TIER_ORDER = ["under_700", "700_850", "over_850"];

const REFRESH_TIER_LABELS: Record<string, string> = {
  under_144: "60Hz – 120Hz",
  "144_239": "144Hz – 239Hz",
  "240_plus": "240Hz+",
};
const REFRESH_TIER_ORDER = ["under_144", "144_239", "240_plus"];

const FORM_FACTOR_ORDER = ["ATX", "E-ATX", "mATX", "ITX"];

export function extractCategoryFilterGroups(
  slotParts: PcPartItem[],
  slot: BuilderSlotKey
): CategoryFilterGroup[] {
  const groups: CategoryFilterGroup[] = [];
  const push = (group: CategoryFilterGroup | null) => {
    if (group) groups.push(group);
  };

  push(buildFilterGroup(slotParts, slot, "brand", "แบรนด์"));

  if (slot === "cpu") {
    push(buildFilterGroup(slotParts, slot, "socket", "Socket"));
    push(buildFilterGroup(slotParts, slot, "ram_type", "ชนิดแรม"));
    push(buildFilterGroup(slotParts, slot, "series", "ซีรีส์"));
  } else if (slot === "mainboard") {
    push(buildFilterGroup(slotParts, slot, "socket", "Socket"));
    push(buildFilterGroup(slotParts, slot, "ram_type", "ชนิดแรม"));
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "form_factor",
        "ขนาดบอร์ด",
        undefined,
        (a, b) =>
          (FORM_FACTOR_ORDER.indexOf(a.value) === -1 ? 99 : FORM_FACTOR_ORDER.indexOf(a.value)) -
          (FORM_FACTOR_ORDER.indexOf(b.value) === -1 ? 99 : FORM_FACTOR_ORDER.indexOf(b.value))
      )
    );
    push(buildFilterGroup(slotParts, slot, "chipset", "ชิปเซ็ต"));
  } else if (slot === "ram") {
    push(buildFilterGroup(slotParts, slot, "ram_type", "ชนิดแรม"));
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "capacity_gb",
        "ความจุ",
        (v) => formatCapacityGb(Number(v)),
        (a, b) => Number(a.value) - Number(b.value)
      )
    );
  } else if (slot === "gpu") {
    push(buildFilterGroup(slotParts, slot, "series", "รุ่นชิป"));
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "vram",
        "VRAM",
        (v) => `${v}GB`,
        (a, b) => Number(a.value) - Number(b.value)
      )
    );
  } else if (slot === "storage") {
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "capacity_gb",
        "ความจุ",
        (v) => formatCapacityGb(Number(v)),
        (a, b) => Number(a.value) - Number(b.value)
      )
    );
    push(buildFilterGroup(slotParts, slot, "interface", "อินเทอร์เฟซ"));
  } else if (slot === "cooling") {
    push(
      buildFilterGroup(slotParts, slot, "cooler_type", "ประเภท", (v) =>
        v === "liquid" ? "ชุดน้ำ (AIO)" : "ซิงค์ลม"
      )
    );
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "radiator_mm",
        "ขนาดหม้อน้ำ",
        (v) => `${v} mm`,
        (a, b) => Number(a.value) - Number(b.value)
      )
    );
  } else if (slot === "psu") {
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "wattage_tier",
        "กำลังไฟ",
        (v) => WATTAGE_TIER_LABELS[v] ?? v,
        (a, b) => WATTAGE_TIER_ORDER.indexOf(a.value) - WATTAGE_TIER_ORDER.indexOf(b.value)
      )
    );
    push(buildFilterGroup(slotParts, slot, "rating", "มาตรฐาน"));
  } else if (slot === "case") {
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "form_factor",
        "รองรับบอร์ด",
        undefined,
        (a, b) =>
          (FORM_FACTOR_ORDER.indexOf(a.value) === -1 ? 99 : FORM_FACTOR_ORDER.indexOf(a.value)) -
          (FORM_FACTOR_ORDER.indexOf(b.value) === -1 ? 99 : FORM_FACTOR_ORDER.indexOf(b.value))
      )
    );
  } else if (slot === "monitor") {
    push(buildFilterGroup(slotParts, slot, "resolution", "ความละเอียด"));
    push(
      buildFilterGroup(
        slotParts,
        slot,
        "refresh_tier",
        "รีเฟรชเรต",
        (v) => REFRESH_TIER_LABELS[v] ?? v,
        (a, b) => REFRESH_TIER_ORDER.indexOf(a.value) - REFRESH_TIER_ORDER.indexOf(b.value)
      )
    );
  }

  return groups;
}

export function matchesCategoryFilters(
  part: PcPartItem,
  slot: BuilderSlotKey,
  activeFilters: Record<string, string>
): boolean {
  for (const [key, selectedValue] of Object.entries(activeFilters)) {
    const target = selectedValue?.trim();
    if (!target || target === "all") continue;
    const partValues = getFilterValuesForKey(part, slot, key);
    if (!partValues.includes(target)) return false;
  }
  return true;
}

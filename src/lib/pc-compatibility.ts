export interface PcPartItem {
  id: string;
  name: string;
  name_th: string;
  sku: string;
  slug: string;
  brand: string;
  sale_price: number;
  condition_type: "new" | "used_certified" | "clearance";
  condition_grade?: "A" | "B" | "C" | "Clearance" | null;
  warranty_type?: "official" | "shop" | "none";
  warranty_days?: number;
  requires_consent?: boolean;
  pc_builder_role: string | null;
  stock_qty: number;
  image_url: string;
  compatibility_meta: Record<string, unknown>;
}

export type BuilderSlotKey =
  | "cpu"
  | "mainboard"
  | "ram"
  | "gpu"
  | "storage"
  | "cooling"
  | "psu"
  | "case"
  | "monitor";

export interface CompatibilityIssue {
  severity: "error" | "warning";
  code: string;
  messageTh: string;
  messageEn: string;
}

export type CompatibilityCheckId =
  | "socket"
  | "ram"
  | "gpu_length"
  | "psu_wattage"
  | "cooler_clearance"
  | "mb_form_factor"
  | "gpu_power_connector";

export type CompatibilityCheckStatus = "pass" | "warning" | "error" | "pending";

export interface CompatibilityCheckItem {
  id: CompatibilityCheckId;
  labelTh: string;
  labelEn: string;
  status: CompatibilityCheckStatus;
  detailTh: string;
  detailEn: string;
}

export interface ParsedPowerConnectors {
  native16Pin: number;
  eightPin: number;
  sixPin: number;
  raw: string;
}

export interface CompatibilityReport {
  isCompatible: boolean;
  issues: CompatibilityIssue[];
  checks: CompatibilityCheckItem[];
  estimatedWattage: number;
  recommendedPsuWattage: number;
  totalPrice: number;
  partCount: number;
}

/**
 * Parses GPU/PSU power connector descriptors such as:
 * - "1x 16-pin (12V-2x6)"
 * - "1x 16-pin (12VHPWR)"
 * - "12V-2x6 + 4x 8-pin PCIe"
 * - "3x 8-pin PCIe"
 * - "1x 8-pin + 1x 6-pin"
 * - "2x8-pin"
 */
export function parsePowerConnectors(raw?: string | null): ParsedPowerConnectors {
  const text = String(raw || "").trim();
  if (!text) {
    return { native16Pin: 0, eightPin: 0, sixPin: 0, raw: "" };
  }

  let native16Pin = 0;
  let eightPin = 0;
  let sixPin = 0;

  const parts = text.split(/[+,]/).map((s) => s.trim()).filter(Boolean);
  for (const segment of parts) {
    const lower = segment.toLowerCase();
    const countMatch = lower.match(/^(\d+)\s*x/);
    const count = countMatch ? Number(countMatch[1]) : 1;

    if (
      lower.includes("12vhpwr") ||
      lower.includes("12v-2x6") ||
      lower.includes("16-pin") ||
      lower.includes("16pin")
    ) {
      native16Pin += count;
    } else if (lower.includes("8-pin") || lower.includes("8pin")) {
      eightPin += count;
    } else if (lower.includes("6-pin") || lower.includes("6pin")) {
      sixPin += count;
    }
  }

  return { native16Pin, eightPin, sixPin, raw: text };
}

export function evaluatePcCompatibility(
  selected: Partial<Record<BuilderSlotKey, PcPartItem | null>>
): CompatibilityReport {
  const issues: CompatibilityIssue[] = [];
  const cpu = selected.cpu;
  const mb = selected.mainboard;
  const ram = selected.ram;
  const gpu = selected.gpu;
  const storage = selected.storage;
  const cooling = selected.cooling;
  const psu = selected.psu;
  const pcCase = selected.case;

  // 1. CPU <-> Mainboard socket check
  let socketCheck: CompatibilityCheckItem = {
    id: "socket",
    labelTh: "Socket ซีพียูกับเมนบอร์ด",
    labelEn: "CPU & Motherboard Socket",
    status: "pending",
    detailTh: "รอเลือก CPU และ Mainboard",
    detailEn: "Select CPU and Motherboard",
  };
  if (cpu && mb) {
    const cpuSocket = String(cpu.compatibility_meta?.socket || "");
    const mbSocket = String(mb.compatibility_meta?.socket || "");
    if (cpuSocket && mbSocket && cpuSocket !== mbSocket) {
      const msgTh = `Socket ไม่ตรงกัน: CPU ใช้ ${cpuSocket} แต่ Mainboard ใช้ ${mbSocket}`;
      const msgEn = `Socket mismatch: CPU requires ${cpuSocket}, Mainboard is ${mbSocket}`;
      issues.push({ severity: "error", code: "SOCKET_MISMATCH", messageTh: msgTh, messageEn: msgEn });
      socketCheck = { ...socketCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    } else if (cpuSocket || mbSocket) {
      const sock = cpuSocket || mbSocket;
      socketCheck = {
        ...socketCheck,
        status: "pass",
        detailTh: `ตรงกัน (${sock})`,
        detailEn: `Matched (${sock})`,
      };
    }
  } else if (cpu || mb) {
    const sock = String((cpu || mb)?.compatibility_meta?.socket || "");
    socketCheck = {
      ...socketCheck,
      status: "pending",
      detailTh: sock ? `เลือกแล้วฝั่งหนึ่ง (${sock})` : "รอเลือกอีกชิ้น",
      detailEn: sock ? `One side selected (${sock})` : "Waiting for pair",
    };
  }

  // 2. RAM Type (DDR4 / DDR5) check across Mainboard and CPU
  let ramCheck: CompatibilityCheckItem = {
    id: "ram",
    labelTh: "ชนิดแรม (DDR4 / DDR5)",
    labelEn: "RAM Type (DDR4 / DDR5)",
    status: "pending",
    detailTh: "รอเลือก RAM คู่กับ Mainboard / CPU",
    detailEn: "Select RAM with Motherboard / CPU",
  };
  let ramHasError = false;
  const ramMem = String(ram?.compatibility_meta?.ram_type || ram?.compatibility_meta?.memory_type || "");
  const mbMem = String(mb?.compatibility_meta?.ram_type || mb?.compatibility_meta?.memory_type || "");
  const cpuMem = cpu?.compatibility_meta?.supported_memory as string[] | undefined;

  if (mb && ram && mbMem && ramMem && mbMem !== ramMem) {
    const msgTh = `ชนิด RAM ไม่รองรับ: Mainboard รองรับ ${mbMem} แต่เลือก RAM ${ramMem}`;
    const msgEn = `Memory mismatch: Mainboard requires ${mbMem}, selected RAM is ${ramMem}`;
    issues.push({ severity: "error", code: "MEMORY_MISMATCH", messageTh: msgTh, messageEn: msgEn });
    ramCheck = { ...ramCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    ramHasError = true;
  }

  if (cpu && ram && Array.isArray(cpuMem) && ramMem && !cpuMem.includes(ramMem)) {
    const msgTh = `CPU รองรับเฉพาะ ${cpuMem.join("/")} ไม่รองรับ ${ramMem}`;
    const msgEn = `CPU only supports ${cpuMem.join("/")}, incompatible with ${ramMem}`;
    issues.push({ severity: "error", code: "CPU_RAM_MISMATCH", messageTh: msgTh, messageEn: msgEn });
    if (!ramHasError) {
      ramCheck = { ...ramCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    }
    ramHasError = true;
  }

  if (!ramHasError && ram && (mb || cpu)) {
    ramCheck = {
      ...ramCheck,
      status: "pass",
      detailTh: `ตรงกัน (${ramMem || mbMem || "รองรับ"})`,
      detailEn: `Compatible (${ramMem || mbMem || "supported"})`,
    };
  }

  // 3. Case <-> GPU length clearance
  let gpuLengthCheck: CompatibilityCheckItem = {
    id: "gpu_length",
    labelTh: "ความยาวการ์ดจอกับเคส",
    labelEn: "GPU Length Clearance",
    status: "pending",
    detailTh: "รอเลือกการ์ดจอและเคส",
    detailEn: "Select GPU and Case",
  };
  if (pcCase && gpu) {
    const maxGpuMm = Number(pcCase.compatibility_meta?.max_gpu_length_mm ?? 999);
    const gpuMm = Number(gpu.compatibility_meta?.length_mm ?? 0);
    if (gpuMm > maxGpuMm) {
      const msgTh = `การ์ดจอยาวเกินพื้นที่เคส (${gpuMm}mm > สูงสุด ${maxGpuMm}mm)`;
      const msgEn = `GPU length (${gpuMm}mm) exceeds case max clearance (${maxGpuMm}mm)`;
      issues.push({ severity: "error", code: "GPU_CLEARANCE", messageTh: msgTh, messageEn: msgEn });
      gpuLengthCheck = { ...gpuLengthCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    } else {
      gpuLengthCheck = {
        ...gpuLengthCheck,
        status: "pass",
        detailTh: `ใส่ได้ (${gpuMm}mm / สูงสุด ${maxGpuMm}mm)`,
        detailEn: `Fits (${gpuMm}mm / max ${maxGpuMm}mm)`,
      };
    }
  }

  // 4. Case <-> Mainboard form factor (ATX / mATX / ITX)
  let mbFormCheck: CompatibilityCheckItem = {
    id: "mb_form_factor",
    labelTh: "ขนาดเมนบอร์ดกับเคส",
    labelEn: "Motherboard Form Factor",
    status: "pending",
    detailTh: "รอเลือก Mainboard และเคส",
    detailEn: "Select Motherboard and Case",
  };
  if (pcCase && mb) {
    const supported = pcCase.compatibility_meta?.supported_form_factors as string[] | undefined;
    const mbForm = String(mb.compatibility_meta?.form_factor || "");
    if (Array.isArray(supported) && mbForm && !supported.includes(mbForm)) {
      const msgTh = `เคสไม่รองรับขนาดบอร์ด ${mbForm} (รองรับ: ${supported.join(", ")})`;
      const msgEn = `Case does not support ${mbForm} motherboard (supports: ${supported.join(", ")})`;
      issues.push({ severity: "error", code: "FORM_FACTOR_MISMATCH", messageTh: msgTh, messageEn: msgEn });
      mbFormCheck = { ...mbFormCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    } else if (mbForm) {
      mbFormCheck = {
        ...mbFormCheck,
        status: "pass",
        detailTh: `รองรับขนาด ${mbForm}`,
        detailEn: `Supports ${mbForm}`,
      };
    }
  }

  // 5. Case <-> Cooler height & radiator clearance
  let coolerCheck: CompatibilityCheckItem = {
    id: "cooler_clearance",
    labelTh: "ความสูงฮีตซิงก์ / ชุดน้ำกับเคส",
    labelEn: "Cooler Height & Radiator",
    status: "pending",
    detailTh: "รอเลือกชุดระบายความร้อนและเคส",
    detailEn: "Select Cooler and Case",
  };
  if (pcCase && cooling) {
    const coolerType = String(cooling.compatibility_meta?.cooler_type || "");
    const radMm = Number(cooling.compatibility_meta?.radiator_mm ?? 0);
    const maxRadMm = Number(pcCase.compatibility_meta?.max_radiator_mm ?? 360);
    const coolerHeight = Number(cooling.compatibility_meta?.cooler_height_mm ?? 0);
    const maxCoolerHeight = Number(pcCase.compatibility_meta?.max_cooler_height_mm ?? 999);

    let coolerError = false;
    if (coolerType === "liquid" && radMm > maxRadMm) {
      const msgTh = `ชุดน้ำ ${radMm}mm ใหญ่เกินที่เคสรองรับ (${maxRadMm}mm)`;
      const msgEn = `${radMm}mm liquid radiator exceeds case limit (${maxRadMm}mm)`;
      issues.push({ severity: "error", code: "RADIATOR_CLEARANCE", messageTh: msgTh, messageEn: msgEn });
      coolerCheck = { ...coolerCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
      coolerError = true;
    }
    if (coolerHeight > maxCoolerHeight) {
      const msgTh = `ความสูงชุดระบายความร้อน (${coolerHeight}mm) เกินพื้นที่เคส (${maxCoolerHeight}mm)`;
      const msgEn = `Cooler height (${coolerHeight}mm) exceeds case limit (${maxCoolerHeight}mm)`;
      issues.push({ severity: "error", code: "COOLER_HEIGHT_CLEARANCE", messageTh: msgTh, messageEn: msgEn });
      coolerCheck = { ...coolerCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
      coolerError = true;
    }

    if (!coolerError) {
      if (coolerType === "liquid" && radMm > 0) {
        coolerCheck = {
          ...coolerCheck,
          status: "pass",
          detailTh: `ชุดน้ำ ${radMm}mm ใส่ได้ (รองรับสูงสุด ${maxRadMm}mm)`,
          detailEn: `${radMm}mm radiator fits (max ${maxRadMm}mm)`,
        };
      } else {
        coolerCheck = {
          ...coolerCheck,
          status: "pass",
          detailTh: `ความสูง ${coolerHeight}mm ใส่ได้ (สูงสุด ${maxCoolerHeight}mm)`,
          detailEn: `Height ${coolerHeight}mm fits (max ${maxCoolerHeight}mm)`,
        };
      }
    }
  }

  // 6. Wattage estimation & PSU capacity check
  const cpuTdp = Number(cpu?.compatibility_meta?.tdp_w ?? cpu?.compatibility_meta?.tdp_watts ?? (cpu ? 105 : 0));
  const gpuTdp = Number(gpu?.compatibility_meta?.tdp_w ?? gpu?.compatibility_meta?.tdp_watts ?? (gpu ? 220 : 0));
  const coolingTdp = Number(
    cooling?.compatibility_meta?.tdp_w ??
      cooling?.compatibility_meta?.tdp_watts ??
      (cooling ? (String(cooling.compatibility_meta?.cooler_type || "") === "air" ? 10 : 25) : 0)
  );
  const baseSystemWatts =
    (mb ? 50 : 0) +
    (ram ? 15 : 0) +
    (storage ? 12 : 0) +
    coolingTdp +
    (pcCase ? 18 : 0);
  const estimatedWattage = cpuTdp + gpuTdp + baseSystemWatts;
  const recommendedPsuWattage =
    estimatedWattage > 0 ? Math.ceil((estimatedWattage * 1.35) / 50) * 50 : 0;

  let psuCheck: CompatibilityCheckItem = {
    id: "psu_wattage",
    labelTh: "กำลังไฟ PSU",
    labelEn: "PSU Wattage",
    status: "pending",
    detailTh: estimatedWattage > 0 ? `ใช้ไฟราว ${estimatedWattage}W (แนะนำ ${recommendedPsuWattage}W+)` : "รอเลือกอุปกรณ์",
    detailEn: estimatedWattage > 0 ? `Est. ${estimatedWattage}W (rec. ${recommendedPsuWattage}W+)` : "Select components",
  };

  if (psu && estimatedWattage > 0) {
    const psuWatts = Number(psu.compatibility_meta?.wattage ?? 0);
    if (psuWatts < estimatedWattage) {
      const msgTh = `กำลังไฟ PSU (${psuWatts}W) ต่ำกว่าการใช้ไฟระบบ (${estimatedWattage}W)`;
      const msgEn = `PSU wattage (${psuWatts}W) is below estimated load (${estimatedWattage}W)`;
      issues.push({ severity: "error", code: "PSU_INSUFFICIENT", messageTh: msgTh, messageEn: msgEn });
      psuCheck = { ...psuCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
    } else if (psuWatts < recommendedPsuWattage) {
      const msgTh = `แนะนำ PSU อย่างน้อย ${recommendedPsuWattage}W เพื่อความเสถียรสูงสุด (เลือกอยู่ ${psuWatts}W)`;
      const msgEn = `Recommended PSU is at least ${recommendedPsuWattage}W for optimal headroom (selected ${psuWatts}W)`;
      issues.push({ severity: "warning", code: "PSU_HEADROOM_LOW", messageTh: msgTh, messageEn: msgEn });
      psuCheck = { ...psuCheck, status: "warning", detailTh: msgTh, detailEn: msgEn };
    } else {
      psuCheck = {
        ...psuCheck,
        status: "pass",
        detailTh: `เพียงพอ (${psuWatts}W / แนะนำ ${recommendedPsuWattage}W+)`,
        detailEn: `Sufficient (${psuWatts}W / rec. ${recommendedPsuWattage}W+)`,
      };
    }
  }

  // 7. GPU Power Connector <-> PSU check (12VHPWR / 12V-2x6 / 8-pin / 6-pin)
  let gpuPowerCheck: CompatibilityCheckItem = {
    id: "gpu_power_connector",
    labelTh: "หัวไฟการ์ดจอกับ PSU",
    labelEn: "GPU Power Connector",
    status: "pending",
    detailTh: "รอเลือกการ์ดจอและ PSU",
    detailEn: "Select GPU and PSU",
  };

  if (gpu && psu) {
    const gpuConnRaw = String(gpu.compatibility_meta?.power_connector || "");
    const psuConnRaw = String(psu.compatibility_meta?.power_connector || "");
    const gpuConn = parsePowerConnectors(gpuConnRaw);
    const psuConn = parsePowerConnectors(psuConnRaw);

    if (gpuConn.raw && psuConn.raw) {
      if (gpuConn.native16Pin > 0) {
        if (psuConn.native16Pin >= gpuConn.native16Pin) {
          gpuPowerCheck = {
            ...gpuPowerCheck,
            status: "pass",
            detailTh: `มีหัวไฟตรงรุ่น (${gpuConn.raw})`,
            detailEn: `Native connector supported (${gpuConn.raw})`,
          };
        } else {
          const adapterEightPinsNeeded = gpuTdp >= 300 ? 3 : 2;
          if (psuConn.eightPin >= adapterEightPinsNeeded) {
            const msgTh = `PSU ไม่มีหัว ${gpuConn.raw} โดยตรง ต้องใช้สายแปลง ${adapterEightPinsNeeded}x 8-pin (หรืออัปเกรดเป็น PSU ATX 3.0/3.1)`;
            const msgEn = `PSU lacks native ${gpuConn.raw}; requires ${adapterEightPinsNeeded}x 8-pin adapter or ATX 3.0/3.1 PSU`;
            issues.push({
              severity: "warning",
              code: "GPU_POWER_ADAPTER_NEEDED",
              messageTh: msgTh,
              messageEn: msgEn,
            });
            gpuPowerCheck = { ...gpuPowerCheck, status: "warning", detailTh: msgTh, detailEn: msgEn };
          } else {
            const msgTh = `หัวไฟ PSU ไม่พอ: การ์ดจอใช้ ${gpuConn.raw} (ต้องใช้หัว 12VHPWR/12V-2x6 หรือ ${adapterEightPinsNeeded}x 8-pin) แต่ PSU มีแค่ ${psuConn.raw}`;
            const msgEn = `PSU connectors insufficient: GPU needs ${gpuConn.raw} (${adapterEightPinsNeeded}x 8-pin via adapter), PSU only has ${psuConn.raw}`;
            issues.push({
              severity: "error",
              code: "GPU_POWER_CONNECTOR_INSUFFICIENT",
              messageTh: msgTh,
              messageEn: msgEn,
            });
            gpuPowerCheck = { ...gpuPowerCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
          }
        }
      } else if (gpuConn.eightPin > 0 || gpuConn.sixPin > 0) {
        const enoughEightPin = psuConn.eightPin >= gpuConn.eightPin;
        const enoughTotalLeads =
          psuConn.eightPin + psuConn.sixPin >= gpuConn.eightPin + gpuConn.sixPin;
        if (enoughEightPin && enoughTotalLeads) {
          gpuPowerCheck = {
            ...gpuPowerCheck,
            status: "pass",
            detailTh: `หัวไฟพอ (${gpuConn.raw} <= ${psuConn.raw})`,
            detailEn: `Connectors match (${gpuConn.raw} <= ${psuConn.raw})`,
          };
        } else {
          const msgTh = `หัวไฟ PSU ไม่พอ: การ์ดจอต้องการ ${gpuConn.raw} แต่ PSU มี ${psuConn.raw}`;
          const msgEn = `PSU lacks required GPU leads: GPU needs ${gpuConn.raw}, PSU provides ${psuConn.raw}`;
          issues.push({
            severity: "error",
            code: "GPU_POWER_CONNECTOR_MISMATCH",
            messageTh: msgTh,
            messageEn: msgEn,
          });
          gpuPowerCheck = { ...gpuPowerCheck, status: "error", detailTh: msgTh, detailEn: msgEn };
        }
      }
    }
  }

  // 8. Stock availability warning
  for (const part of Object.values(selected)) {
    if (part && part.stock_qty <= 0) {
      issues.push({
        severity: "warning",
        code: "OUT_OF_STOCK",
        messageTh: `${part.name_th} สินค้าหมดชั่วคราว (สามารถส่งให้ทีมจัดหาเช็กสต็อกได้)`,
        messageEn: `${part.name} is currently out of stock`,
      });
    }
  }

  const allParts = Object.values(selected).filter(Boolean) as PcPartItem[];
  const totalPrice = allParts.reduce((sum, p) => sum + Number(p.sale_price ?? 0), 0);

  return {
    isCompatible: !issues.some((i) => i.severity === "error"),
    issues,
    checks: [
      socketCheck,
      ramCheck,
      gpuLengthCheck,
      psuCheck,
      coolerCheck,
      mbFormCheck,
      gpuPowerCheck,
    ],
    estimatedWattage,
    recommendedPsuWattage,
    totalPrice,
    partCount: allParts.length,
  };
}

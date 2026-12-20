-- Migration 014: V3 PDP Rich Content, 8-Part Pre-built Specs & Game Benchmarks
-- Idempotent migration (BEGIN/COMMIT, IF NOT EXISTS, preserves Migration 012 official brand images)

BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS official_url TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS rich_overview JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 1. Merge test_results.benchmarks for flagship GPUs and Pre-built PC Sets

-- LC-GPU-4080S
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 28450,
      'max_temp_c', 63,
      'burn_in_hours', 24,
      'passed', true,
      'benchmarks', '{
        "timeSpyScore": 28450,
        "peakTempC": 63,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน Stress Test 24 ชม. (99.4%)",
        "testBenchNoteTh": "ทดสอบบนแท่นทดสอบ LOOPCORE Lab (Ryzen 7 9800X3D, DDR5-6000 CL30, ห้องปรับอากาศ 24°C) — ผลลัพธ์จริงอาจต่างตามไดรเวอร์และการตั้งค่าเกม",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 162, "fps1440p": 124, "preset": "High / Ultra (DLSS Q)" },
          { "game": "Valorant", "fps1080p": 520, "fps1440p": 465, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 128, "fps1440p": 96, "preset": "Very High (DLSS Q)" },
          { "game": "Apex Legends", "fps1080p": 295, "fps1440p": 248, "preset": "High" },
          { "game": "CS2", "fps1080p": 440, "fps1440p": 360, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-GPU-4080S';

-- LC-GPU-4070S
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 21120,
      'max_temp_c', 64,
      'burn_in_hours', 24,
      'passed', true,
      'benchmarks', '{
        "timeSpyScore": 21120,
        "peakTempC": 64,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน Stress Test 24 ชม. (99.2%)",
        "testBenchNoteTh": "ทดสอบบนแท่นทดสอบ LOOPCORE Lab (Ryzen 7 9800X3D, DDR5-6000 CL30, ห้องปรับอากาศ 24°C) — ผลลัพธ์จริงอาจต่างตามไดรเวอร์และการตั้งค่าเกม",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 126, "fps1440p": 94, "preset": "High / Ultra (DLSS Q)" },
          { "game": "Valorant", "fps1080p": 455, "fps1440p": 390, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 102, "fps1440p": 76, "preset": "High (DLSS Q)" },
          { "game": "Apex Legends", "fps1080p": 265, "fps1440p": 205, "preset": "High" },
          { "game": "CS2", "fps1080p": 375, "fps1440p": 295, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-GPU-4070S';

-- LC-GPU-3080-USED
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 17920,
      'max_temp_c', 67,
      'burn_in_hours', 24,
      'passed', true,
      'benchmarks', '{
        "timeSpyScore": 17920,
        "peakTempC": 67,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน Burn-in 24 ชม. & FurMark (PTM7950 ใหม่)",
        "testBenchNoteTh": "ทดสอบจริงในห้องแล็บ LOOPCORE หลังเปลี่ยนแผ่น PTM7950 และ Thermal Pad ใหม่ — ผลลัพธ์จริงอาจต่างตามสเปกเครื่องและไดรเวอร์",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 108, "fps1440p": 78, "preset": "High / Ultra (DLSS Q)" },
          { "game": "Valorant", "fps1080p": 410, "fps1440p": 345, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 88, "fps1440p": 64, "preset": "High (DLSS Q)" },
          { "game": "Apex Legends", "fps1080p": 240, "fps1440p": 182, "preset": "High" },
          { "game": "CS2", "fps1080p": 335, "fps1440p": 260, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-GPU-3080-USED';

-- LC-GPU-6700XT-B
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 12150,
      'max_temp_c', 71,
      'burn_in_hours', 24,
      'passed', true,
      'benchmarks', '{
        "timeSpyScore": 12150,
        "peakTempC": 71,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน Burn-in 24 ชม. & ตรวจพัดลม/พอร์ต 100%",
        "testBenchNoteTh": "ทดสอบจริงในห้องแล็บ LOOPCORE — ผลลัพธ์จริงอาจต่างตามไดรเวอร์ AMD Adrenalin และสเปกเครื่องที่ใช้งาน",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 82, "fps1440p": 56, "preset": "High (FSR Q)" },
          { "game": "Valorant", "fps1080p": 325, "fps1440p": 270, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 66, "fps1440p": 46, "preset": "High (FSR Q)" },
          { "game": "Apex Legends", "fps1080p": 185, "fps1440p": 138, "preset": "High" },
          { "game": "CS2", "fps1080p": 265, "fps1440p": 195, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-GPU-6700XT-B';

-- LC-PC-APEX-LOOP
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 27980,
      'max_temp_c', 62,
      'burn_in_hours', 24,
      'passed', true,
      'bios_profile', 'AMD EXPO + PBO Tuned',
      'benchmarks', '{
        "timeSpyScore": 27980,
        "peakTempC": 62,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน Burn-in เต็มระบบ 24 ชม. (BIOS + Fan Curve Tuned)",
        "testBenchNoteTh": "วัดผลจริงจากเครื่องประกอบ LOOPCORE APEX X1 หลังจูน BIOS และรอบพัดลมในห้องแล็บ 24°C",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 168, "fps1440p": 128, "preset": "High / Ultra (DLSS Q)" },
          { "game": "Valorant", "fps1080p": 640, "fps1440p": 560, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 132, "fps1440p": 98, "preset": "Very High (DLSS Q)" },
          { "game": "Apex Legends", "fps1080p": 300, "fps1440p": 262, "preset": "High" },
          { "game": "CS2", "fps1080p": 540, "fps1440p": 430, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    compatibility_meta = COALESCE(compatibility_meta, '{}'::jsonb) || jsonb_build_object(
      'prebuilt_components', '[
        { "key": "cpu", "categoryTh": "ซีพียู (CPU)", "model": "AMD Ryzen 7 9800X3D (8C/16T 3D V-Cache)", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "mainboard", "categoryTh": "เมนบอร์ด (Mainboard)", "model": "ASUS ROG STRIX X870E-E GAMING WIFI (AM5)", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "gpu", "categoryTh": "การ์ดจอ (GPU)", "model": "ASUS ROG Strix GeForce RTX 4080 SUPER OC 16GB", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "ram", "categoryTh": "หน่วยความจำ (RAM)", "model": "G.SKILL Trident Z5 Neo RGB 32GB (16GBx2) DDR5-6000 CL30", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "storage", "categoryTh": "พื้นที่จัดเก็บ (SSD)", "model": "Samsung 990 PRO 2TB NVMe PCIe 4.0 x4", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "psu", "categoryTh": "พาวเวอร์ซัพพลาย (PSU)", "model": "1000W 80+ Gold ATX 3.1 Full Modular", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "case", "categoryTh": "เคส (Case)", "model": "Lian Li O11 Vision Panoramic Tempered Glass", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "cooling", "categoryTh": "ชุดระบายความร้อน (Cooling)", "model": "360mm AIO Liquid Cooler (Custom Fan Curve)", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 }
      ]'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-PC-APEX-LOOP';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PC-APEX-LOOP');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('cpu', 'CPU', 'AMD Ryzen 7 9800X3D (8C/16T 3D V-Cache)', 1),
  ('mainboard', 'Mainboard', 'ASUS ROG STRIX X870E-E GAMING WIFI (AM5)', 2),
  ('gpu', 'GPU', 'ASUS ROG Strix GeForce RTX 4080 SUPER OC 16GB', 3),
  ('ram', 'RAM', 'G.SKILL Trident Z5 Neo RGB 32GB (16GBx2) DDR5-6000 CL30', 4),
  ('storage', 'Storage', 'Samsung 990 PRO 2TB NVMe PCIe 4.0 x4', 5),
  ('psu', 'PSU', '1000W 80+ Gold ATX 3.1 Full Modular', 6),
  ('case', 'Case', 'Lian Li O11 Vision Panoramic Tempered Glass', 7),
  ('cooling', 'Cooling', '360mm AIO Liquid Cooler (Custom Fan Curve)', 8)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-PC-APEX-LOOP';

-- LC-PC-CERT-3070 (Grade B LOOP Certified 60-day shop warranty + brand-new 1TB NVMe SSD official 3-year warranty)
UPDATE products
SET test_results = COALESCE(test_results, '{}'::jsonb) || jsonb_build_object(
      'time_spy', 13420,
      'max_temp_c', 68,
      'burn_in_hours', 24,
      'passed', true,
      'benchmarks', '{
        "timeSpyScore": 13420,
        "peakTempC": 68,
        "burnInHours": 24,
        "burnInStatusTh": "ผ่าน OCCT Power + 3DMark Stress Test 24 ชม. (99.1%)",
        "testBenchNoteTh": "วัดผลจริงจากเครื่องประกอบ LOOPCORE Circular Eco Pro หลังเปลี่ยน SSD ใหม่และซิลิโคน PTM7950",
        "games": [
          { "game": "Cyberpunk 2077", "fps1080p": 92, "fps1440p": 64, "preset": "High (DLSS Q)" },
          { "game": "Valorant", "fps1080p": 345, "fps1440p": 285, "preset": "High Competitive" },
          { "game": "Black Myth: Wukong", "fps1080p": 72, "fps1440p": 50, "preset": "High (DLSS Q)" },
          { "game": "Apex Legends", "fps1080p": 198, "fps1440p": 146, "preset": "High" },
          { "game": "CS2", "fps1080p": 290, "fps1440p": 218, "preset": "High Competitive" }
        ]
      }'::jsonb
    ),
    compatibility_meta = COALESCE(compatibility_meta, '{}'::jsonb) || jsonb_build_object(
      'prebuilt_components', '[
        { "key": "cpu", "categoryTh": "ซีพียู (CPU)", "model": "Intel Core i5-13400F (10C/16T)", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "mainboard", "categoryTh": "เมนบอร์ด (Mainboard)", "model": "B760M DDR4 Micro-ATX Wi-Fi", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "gpu", "categoryTh": "การ์ดจอ (GPU)", "model": "NVIDIA GeForce RTX 3070 8GB GDDR6 (ซิลิโคนใหม่ PTM7950)", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "ram", "categoryTh": "หน่วยความจำ (RAM)", "model": "16GB (8GBx2) DDR4-3200 Dual Channel", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "storage", "categoryTh": "พื้นที่จัดเก็บ (SSD)", "model": "1TB M.2 NVMe PCIe Gen4 SSD (ของใหม่แกะกล่อง)", "conditionType": "new", "conditionGrade": null, "warrantyType": "official", "warrantyDays": 1095 },
        { "key": "psu", "categoryTh": "พาวเวอร์ซัพพลาย (PSU)", "model": "650W 80+ Bronze Certified", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "case", "categoryTh": "เคส (Case)", "model": "ATX Mid-Tower Airflow Mesh (มีรอยเล็กน้อยด้านข้าง)", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 },
        { "key": "cooling", "categoryTh": "ชุดระบายความร้อน (Cooling)", "model": "Tower Air Cooler 120mm (ซิลิโคนใหม่)", "conditionType": "used_certified", "conditionGrade": "B", "warrantyType": "shop", "warrantyDays": 60 }
      ]'::jsonb
    ),
    updated_at = NOW()
WHERE sku = 'LC-PC-CERT-3070';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PC-CERT-3070');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('cpu', 'CPU', 'Intel Core i5-13400F (10C/16T) — เกรด B (ประกันร้าน 60 วัน)', 1),
  ('mainboard', 'Mainboard', 'B760M DDR4 Micro-ATX Wi-Fi — เกรด B (ประกันร้าน 60 วัน)', 2),
  ('gpu', 'GPU', 'NVIDIA GeForce RTX 3070 8GB GDDR6 — เกรด B (ประกันร้าน 60 วัน)', 3),
  ('ram', 'RAM', '16GB (8GBx2) DDR4-3200 — เกรด B (ประกันร้าน 60 วัน)', 4),
  ('storage', 'Storage', '1TB M.2 NVMe PCIe Gen4 SSD (ของใหม่ · ประกันศูนย์ 3 ปี)', 5),
  ('psu', 'PSU', '650W 80+ Bronze Certified — เกรด B (ประกันร้าน 60 วัน)', 6),
  ('case', 'Case', 'ATX Mid-Tower Airflow Mesh — เกรด B (ประกันร้าน 60 วัน)', 7),
  ('cooling', 'Cooling', 'Tower Air Cooler 120mm (ซิลิโคนใหม่) — เกรด B (ประกันร้าน 60 วัน)', 8)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-PC-CERT-3070';

-- 2. Populate rich_overview & official_url for SKUs not covered by Migration 012

UPDATE products
SET official_url = 'https://www.msi.com/Graphics-Card/GeForce-RTX-3080-GAMING-X-TRIO-10G',
    rich_overview = '[
      { "icon": "ShieldCheck", "metric": "เกรด A · 95/100", "title": "ผ่านการตรวจ Lab 32 จุดโดยช่างเฉพาะทาง", "subtitle": "ทดสอบ VRAM, พัดลม, พอร์ตเชื่อมต่อ และภาคจ่ายไฟครบถ้วน", "body": "ทุกใบผ่านการคัดสภาพและรับประกันร้าน LOOP Certified 90 วัน พร้อมสิทธิ์เปลี่ยนตัวทันทีภายใน 7 วันหากพบปัญหา" },
      { "icon": "Thermometer", "metric": "PTM7950 ใหม่", "title": "ฟื้นฟูระบบระบายความร้อนมาตรฐานโรงงาน", "subtitle": "ทำความสะอาด Ultrasonic และเปลี่ยน Thermal Pad ใหม่", "body": "ลดอุณหภูมิ Full Load เหลือเพียง 67°C ไม่เกิดปัญหา Pump-Out เมื่อใช้งานระยะยาว และเสียงพัดลมเงียบไร้เสียงจี่" },
      { "icon": "CheckCircle2", "metric": "17,920 pts", "title": "พลังเล่นเกม 1440p คุ้มค่าที่สุดในงบ", "subtitle": "10GB GDDR6X 320-bit แบนด์วิดท์สูง", "body": "เล่นเกม AAA และอีสปอร์ตที่ความละเอียด 1080p / 1440p ได้ลื่นไหล พร้อมรองรับ DLSS และงานตัดต่อวิดีโอ NVENC" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-3080-USED';

UPDATE products
SET official_url = 'https://www.sapphiretech.com/en/consumer/nitro-radeon-rx-6700-xt-12g-gddr6',
    rich_overview = '[
      { "icon": "Layers", "metric": "12GB GDDR6", "title": "VRAM 12GB คุ้มค่าสุดสำหรับเกมยุคใหม่", "subtitle": "พร้อม Infinity Cache 96MB รองรับเท็กซ์เจอร์สูง", "body": "เล่นเกม AAA ความละเอียด 1080p Ultra และ 1440p High ได้สบายโดยไม่ติดข้อจำกัดด้าน VRAM เหมือนการ์ด 8GB" },
      { "icon": "ShieldCheck", "metric": "เกรด B · 88/100", "title": "ตรวจสภาพจริง โปร่งใสทุกจุด", "subtitle": "มีรอยขนแมวเล็กน้อยที่ Backplate แต่ใช้งาน 100%", "body": "ผ่านการทดสอบ 32 จุดโดยทีม LOOPCORE พร้อมรายงานผล FurMark 71°C และรับประกันร้านเต็ม 60 วันตามมาตรฐาน" },
      { "icon": "Activity", "metric": "12,150 pts", "title": "ดีไซน์ Sapphire Nitro+ ระบายความร้อนเงียบ", "subtitle": "พอร์ต HDMI + 3x DisplayPort ผ่านการเทสครบทุกช่อง", "body": "ชุดซิงก์ Tri-X Triple-Fan คุมอุณหภูมิได้ดีแม้อยู่ในเคสขนาดกะทัดรัด เหมาะสำหรับอัปเกรดเครื่องสายประหยัดงบ" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-6700XT-B';

UPDATE products
SET official_url = COALESCE(NULLIF(official_url, ''), ''),
    rich_overview = '[
      { "icon": "Cpu", "metric": "9800X3D + 4080S", "title": "คู่หู Flagship สำหรับ 1440p / 4K สูงสุด", "subtitle": "ชิ้นส่วนมือหนึ่งแกะกล่องทุกชิ้น ประกันศูนย์ 3 ปีเต็ม", "body": "ผสานซีพียูเกมมิ่งอันดับหนึ่ง AMD Ryzen 7 9800X3D เข้ากับการ์ดจอ RTX 4080 SUPER 16GB และแรม DDR5-6000 CL30" },
      { "icon": "Thermometer", "metric": "62°C Full Load", "title": "ประกอบและจูน BIOS / Fan Curve โดยวิศวกร", "subtitle": "จัดสาย Cable Management เรียบร้อย พร้อมสายถัก PSU", "body": "ทุกเครื่องผ่านการเปิด AMD EXPO, อัปเดต BIOS ล่าสุด, ตั้งค่ารอบพัดลมเงียบเย็น และแนบใบผลเทสประจำเครื่อง" },
      { "icon": "CheckCircle2", "metric": "24 ชม. Burn-in", "title": "ทดสอบเสถียรภาพเต็มระบบก่อนส่งมอบ", "subtitle": "จัดส่งแบบ Fragile ป้องกันแรงกระแทกทั่วประเทศ", "body": "ผ่านการรัน 3DMark, OCCT Power และ MemTest เต็มรูปแบบ รับประกันประกอบและดูแล On-site ตามเงื่อนไข" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-PC-APEX-LOOP';

UPDATE products
SET official_url = COALESCE(NULLIF(official_url, ''), ''),
    rich_overview = '[
      { "icon": "ShieldCheck", "metric": "ประหยัด ~35%", "title": "Circular Rig มือสองคัดสภาพเกรด B", "subtitle": "โปร่งใสทุกชิ้นส่วน พร้อมประกันร้าน LOOP Certified 60 วัน", "body": "รีบิวด์โดยทีมช่าง LOOPCORE จากอะไหล่คุณภาพสูงที่ผ่านการตรวจ 32 จุด ลดขยะอิเล็กทรอนิกส์ในงบที่เข้าถึงได้จริง" },
      { "icon": "HardDrive", "metric": "SSD ใหม่ 100%", "title": "เปลี่ยน 1TB NVMe SSD เป็นของใหม่แกะกล่อง", "subtitle": "ประกันศูนย์ 3 ปีเต็ม (1,095 วัน) หมดห่วงเรื่องสุขภาพไดรฟ์", "body": "ทุกเครื่องในซีรีส์ Circular Rig ติดตั้ง SSD NVMe ใหม่มือหนึ่ง 100% เพื่อความเร็วและอายุการใช้งานข้อมูลที่มั่นใจได้" },
      { "icon": "Wrench", "metric": "PTM7950 ใหม่", "title": "เปลี่ยนซิลิโคนใหม่ เก็บสายพร้อมเล่นทันที", "subtitle": "ผ่าน OCCT Power + 3DMark Stress Test 99.1%", "body": "คุมอุณหภูมิ Full Load เพียง 68°C เสียบปลั๊กใช้งานได้ทันที เหมาะสำหรับเล่นเกม 1080p/1440p และงานสร้างสรรค์" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-PC-CERT-3070';

-- 3. Fallback ONLY if empty for Migration 012 SKUs (never clobber official brand images!)

UPDATE products
SET official_url = 'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3d.html',
    rich_overview = '[
      { "icon": "Layers", "metric": "96 MB L3", "title": "2nd Gen AMD 3D V-Cache", "subtitle": "จัดวางแคช L3 ใต้ CCD ลดความร้อนสะสม", "body": "สถาปัตยกรรม 3D V-Cache รุ่นที่ 2 ย้ายชั้นแคชไปไว้ใต้แกนประมวลผล Zen 5 ทำให้ระบายความร้อนดีขึ้นและดันคล็อกได้สูงถึง 5.2 GHz" },
      { "icon": "Cpu", "metric": "8C / 16T", "title": "สถาปัตยกรรม Zen 5 ขนาด 4nm", "subtitle": "ปลดล็อกการโอเวอร์คล็อกเต็มรูปแบบ", "body": "รองรับ PBO, Curve Optimizer และชุดคำสั่ง AVX-512 มอบเฟรมเรตขั้นต่ำ (1% Low) ที่นิ่งเหนือกว่าสำหรับการแข่งขันอีสปอร์ต" },
      { "icon": "Zap", "metric": "AM5 / DDR5", "title": "แพลตฟอร์มอัปเกรดระยะยาว", "subtitle": "PCIe 5.0 และ AMD EXPO พร้อมใช้งาน", "body": "รองรับแรม DDR5 ความเร็วสูงและช่องทาง PCIe 5.0 เต็มแบนด์วิดท์บนเมนบอร์ดชิปเซ็ต B650 / X670 / X870 / X870E" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-CPU-9800X3D'
  AND (rich_overview IS NULL OR jsonb_array_length(rich_overview) = 0);

UPDATE products
SET official_url = 'https://rog.asus.com/graphics-cards/rog-strix/rog-strix-rtx4080s-o16g-gaming/',
    rich_overview = '[
      { "icon": "Wind", "metric": "3x Axial-tech", "title": "พัดลม Axial-tech ลูกปืนคู่", "subtitle": "เพิ่มแรงลม 23% พร้อมโหมดหยุดหมุนเมื่อโหลดต่ำ", "body": "พัดลมกลางหมุนสวนทางเพื่อลดแรงต้านอากาศผ่านครีบฮีตซิงก์ 3.5 สล็อต ทำงานเงียบและเสถียรต่อเนื่องตลอดเกมหนัก" },
      { "icon": "Thermometer", "metric": "63°C Peak", "title": "Vapor Chamber & เฟรม Die-Cast", "subtitle": "โครงสร้างโลหะหล่อแข็งแรงกันการ์ดแอ่นตัว", "body": "แผ่น Vapor Chamber กัดขึ้นรูปสัมผัสหน้า GPU โดยตรง ร่วมกับ Backplate ที่มีช่องเปิดระบายลมร้อนขนาดใหญ่ด้านท้าย" },
      { "icon": "Gauge", "metric": "16GB GDDR6X", "title": "Ada Lovelace & 865 AI TOPS", "subtitle": "พร้อม DLSS 3.5 Frame Generation และ Dual BIOS", "body": "10,240 CUDA Cores รองรับทั้งเกม 4K Ray Tracing งานเรนเดอร์ 3D และ Local AI พร้อมสวิตช์สลับโหมด Performance / Quiet" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-4080S'
  AND (rich_overview IS NULL OR jsonb_array_length(rich_overview) = 0);

UPDATE products
SET official_url = 'https://www.gigabyte.com/Graphics-Card/GV-N407SWF3OC-12GD-Rev-10',
    rich_overview = '[
      { "icon": "Wind", "metric": "3x 80mm Fan", "title": "WINDFORCE หมุนสลับทิศทาง", "subtitle": "ลดลมหมุนวนและเพิ่มแรงดันผ่านฟินอลูมิเนียม", "body": "ผสานฮีตไปป์ทองแดงคอมโพสิตสัมผัสหน้าชิป GPU โดยตรง พร้อมโหมด 3D Active Fan หยุดหมุนเงียบสนิทเมื่อโหลดต่ำ" },
      { "icon": "Zap", "metric": "220W TBP", "title": "ประสิทธิภาพต่อวัตต์ระดับแนวหน้า", "subtitle": "เล่นเกม 1440p 165Hz+ ได้ลื่นโดยไม่ต้องเปลี่ยน PSU ใหญ่", "body": "สถาปัตยกรรม Ada Lovelace 7,168 CUDA Cores พร้อม 12GB GDDR6X กินไฟต่ำ เย็น และเหมาะสำหรับเคสขนาดกะทัดรัด" },
      { "icon": "Layers", "metric": "261 mm", "title": "ขนาดกะทัดรัดพร้อม Metal Backplate", "subtitle": "PCB ทองแดง 2oz มาตรฐาน Ultra Durable", "body": "รองรับการติดตั้งในเคส Micro-ATX และ Mid-Tower เกือบทุกรุ่น พร้อมช่องลม Screen Cooling ระบายความร้อนทะลุซิงก์" }
    ]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-4070S'
  AND (rich_overview IS NULL OR jsonb_array_length(rich_overview) = 0);

COMMIT;

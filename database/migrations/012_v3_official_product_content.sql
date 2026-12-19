-- Migration 012: V3 Official Brand Product Content (Multi-Angle Gallery, Specs, Rich Overview)
-- Idempotent migration generated from official-catalog-part-1/2/3.json

BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS official_url TEXT DEFAULT '';
ALTER TABLE products ADD COLUMN IF NOT EXISTS rich_overview JSONB NOT NULL DEFAULT '[]'::jsonb;

-- LC-CPU-9800X3D (amd-ryzen-7-9800x3d)
UPDATE products
SET short_description = 'ซีพียูเกมมิ่งระดับเรือธง 8 คอร์ 16 เธรด สถาปัตยกรรม Zen 5 พร้อม 2nd Gen AMD 3D V-Cache 96MB L3 Cache (รวม 104MB) บูสต์สูงสุด 5.2 GHz ปลดล็อกการโอเวอร์คล็อกเต็มรูปแบบบนซ็อกเก็ต AM5',
    description = 'AMD Ryzen 7 9800X3D คือซีพียูเดสก์ท็อปเกมมิ่งที่ดีที่สุดจาก AMD ในตระกูล Ryzen 9000 Series (Granite Ridge) บนสถาปัตยกรรม Zen 5 ขนาดการผลิต TSMC 4nm FinFET มาพร้อมเทคโนโลยี 2nd Gen AMD 3D V-Cache ที่ย้ายชั้นแคช L3 ขนาดใหญ่ไปไว้ใต้ CCD เพื่อการระบายความร้อนที่มีประสิทธิภาพยิ่งขึ้น ทำให้สามารถทำสัญญาณนาฬิกา Base 4.7 GHz และ Boost สูงสุด 5.2 GHz พร้อมรองรับการโอเวอร์คล็อกอย่างเต็มรูปแบบเป็นรุ่นแรกในตระกูล X3D',
    official_url = 'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3d.html',
    rich_overview = '[{"title":"2nd Gen AMD 3D V-Cache™ Technology","subtitle":"จัดวางแคช L3 96MB ใต้ CCD เพื่อความเร็วและอุณหภูมิที่ดีกว่า","body":"เจเนอเรชันที่ 2 ของเทคโนโลยี AMD 3D V-Cache ย้ายชั้นหน่วยความจำแคชไปไว้ใต้แกนประมวลผล Zen 5 ทำให้คอร์ประมวลผลสัมผัสกับตัวระบายความร้อนได้โดยตรง ลดความร้อนสะสมและผลักดันความเร็วคล็อกได้สูงถึง 5.2 GHz","image_url":"/images/products/amd-ryzen-7-9800x3d/overview-1.webp","image_alt":"AMD Ryzen 7 9800X3D กับเทคโนโลยี 2nd Gen 3D V-Cache"},{"title":"สถาปัตยกรรม Zen 5 ขนาด 4nm สำหรับเกมเมอร์ระดับฮาร์ดคอร์","subtitle":"8 คอร์ 16 เธรด ปลดล็อกการโอเวอร์คล็อกเต็มรูปแบบ","body":"ผลิตบนกระบวนการ TSMC 4nm FinFET พร้อม I/O Die 6nm รองรับชุดคำสั่ง AVX-512, AMD EXPO™ และ Precision Boost Overdrive สามารถปรับจูนแรงดันไฟและความถี่ได้อิสระบนเมนบอร์ดชิปเซ็ต X870E, X870, B650 และ X670","image_url":"/images/products/amd-ryzen-7-9800x3d/overview-2.webp","image_alt":"มุมมองรายละเอียดสถาปัตยกรรม AMD Ryzen 7 9800X3D"},{"title":"แพลตฟอร์ม AM5 ที่รองรับอนาคต","subtitle":"DDR5 Dual-Channel และ PCIe 5.0 เต็มแบนด์วิดท์","body":"รองรับหน่วยความจำ DDR5 ความเร็วสูง พร้อมโปรไฟล์ AMD EXPO™ และช่องทาง PCIe 5.0 สำหรับการ์ดจอรุ่นใหม่และ NVMe SSD ความเร็วสูง","image_url":"/images/products/amd-ryzen-7-9800x3d/overview-3.webp","image_alt":"แพลตฟอร์ม AM5 สำหรับ AMD Ryzen 7 9800X3D"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-CPU-9800X3D';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CPU-9800X3D');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/amd-ryzen-7-9800x3d/gallery-1.webp', 'กล่องผลิตภัณฑ์อย่างเป็นทางการ AMD Ryzen 7 9800X3D', TRUE, 1),
  ('/images/products/amd-ryzen-7-9800x3d/gallery-2.webp', 'มุมมองโปรโมทอย่างเป็นทางการ AMD Ryzen 7 9800X3D 9000 Series', FALSE, 2),
  ('/images/products/amd-ryzen-7-9800x3d/gallery-3.webp', 'มุมมองบรรจุภัณฑ์ด้านหน้า AMD Ryzen 7 9800X3D', FALSE, 3),
  ('/images/products/amd-ryzen-7-9800x3d/gallery-4.webp', 'มุมมองบรรจุภัณฑ์ด้านข้าง AMD Ryzen 7 9800X3D', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-CPU-9800X3D';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CPU-9800X3D');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('architecture', 'สถาปัตยกรรม', 'Zen 5 (Granite Ridge)', 1),
  ('socket', 'ซ็อกเก็ต', 'AM5', 2),
  ('cores_threads', 'คอร์ / เธรด', '8 Cores / 16 Threads', 3),
  ('base_clock', 'ความเร็วพื้นฐาน (Base Clock)', '4.7 GHz', 4),
  ('boost_clock', 'ความเร็วบูสต์สูงสุด (Max Boost)', 'Up to 5.2 GHz', 5),
  ('l1_cache', 'L1 Cache', '640 KB', 6),
  ('l2_cache', 'L2 Cache', '8 MB', 7),
  ('l3_cache', 'L3 Cache (3D V-Cache)', '96 MB (Total 104 MB)', 8),
  ('tdp', 'ค่า TDP มาตรฐาน', '120W', 9),
  ('tjmax', 'อุณหภูมิทำงานสูงสุด (Tjmax)', '95°C', 10),
  ('memory_support', 'หน่วยความจำที่รองรับ', 'Dual-Channel DDR5-5600 (ECC Supported)', 11),
  ('igpu', 'กราฟิกในตัว', 'AMD Radeon Graphics (2 Cores, 2200 MHz)', 12),
  ('pcie_version', 'เวอร์ชัน PCIe', 'PCIe 5.0', 13),
  ('unlocked', 'การโอเวอร์คล็อก', 'Unlocked (PBO / Curve Optimizer / AMD EXPO)', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-CPU-9800X3D';

-- LC-CPU-7500F (amd-ryzen-5-7500f)
UPDATE products
SET short_description = 'ซีพียูเกมมิ่งสุดคุ้ม 6 คอร์ 12 เธรด สถาปัตยกรรม Zen 4 บนซ็อกเก็ต AM5 ความเร็วบูสต์สูงสุด 5.0 GHz ค่า TDP เพียง 65W รองรับ DDR5 และ PCIe 5.0',
    description = 'AMD Ryzen 5 7500F คือโปรเซสเซอร์เดสก์ท็อป 6 คอร์ 12 เธรด สถาปัตยกรรม Zen 4 (Raphael) สำหรับแพลตฟอร์ม AM5 ที่ออกแบบมาสำหรับพีซีเกมมิ่งที่ใช้การ์ดจอแยกโดยเฉพาะ (ไม่มีกราฟิกในตัว) ให้ความเร็ว Base Clock 3.7 GHz และ Boost สูงสุด 5.0 GHz พร้อม L3 Cache ขนาด 32MB และค่า TDP 65W ช่วยให้ประกอบเครื่องคุ้มค่าและอัปเกรดต่อยอดบนซ็อกเก็ต AM5 ได้ยาวนาน',
    official_url = 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7500f.html',
    rich_overview = '[{"title":"ประสิทธิภาพเกมมิ่ง Zen 4 บนซ็อกเก็ต AM5","subtitle":"6 คอร์ 12 เธรด บูสต์สูงสุด 5.0 GHz ในงบที่คุ้มค่า","body":"ออกแบบมาสำหรับเกมเมอร์ที่ใช้การ์ดจอแยก ตัดส่วนกราฟิกออนบอร์ดออกเพื่อให้ได้ประสิทธิภาพการเล่นเกมระดับ Ryzen 7000 Series ในราคาที่เข้าถึงง่าย รองรับเทคโนโลยี AMD EXPO™ และ Precision Boost Overdrive","image_url":"/images/products/amd-ryzen-5-7500f/overview-1.webp","image_alt":"AMD Ryzen 7000 Series Teaser"},{"title":"ประหยัดพลังงาน 65W พร้อมรองรับ PCIe 5.0 และ DDR5","subtitle":"พร้อมต่อยอดอัปเกรดในอนาคตบนแพลตฟอร์ม AM5","body":"ด้วยค่า TDP เพียง 65W จึงควบคุมอุณหภูมิได้ง่ายแม้ใช้ซิงค์ลมขนาดกะทัดรัด พร้อมรองรับแรม DDR5 และ PCIe 5.0 บนเมนบอร์ด B650 / X670 / X870","image_url":"/images/products/amd-ryzen-5-7500f/overview-2.webp","image_alt":"เทคโนโลยีสถาปัตยกรรม AMD Ryzen AM5"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-CPU-7500F';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CPU-7500F');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/amd-ryzen-5-7500f/gallery-1.webp', 'กล่องผลิตภัณฑ์ AMD Ryzen 5 7500F 7000 Series', TRUE, 1),
  ('/images/products/amd-ryzen-5-7500f/gallery-2.webp', 'กล่องผลิตภัณฑ์ AMD Ryzen 5 7500F มุมเฉียง', FALSE, 2),
  ('/images/products/amd-ryzen-5-7500f/gallery-3.webp', 'ตัวซีพียู AMD Ryzen 5 7500F Socket AM5', FALSE, 3),
  ('/images/products/amd-ryzen-5-7500f/gallery-4.webp', 'บรรจุภัณฑ์และซีพียู AMD Ryzen 5 7500F', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-CPU-7500F';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CPU-7500F');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('architecture', 'สถาปัตยกรรม', 'Zen 4 (Raphael)', 1),
  ('socket', 'ซ็อกเก็ต', 'AM5', 2),
  ('cores_threads', 'คอร์ / เธรด', '6 Cores / 12 Threads', 3),
  ('base_clock', 'ความเร็วพื้นฐาน (Base Clock)', '3.7 GHz', 4),
  ('boost_clock', 'ความเร็วบูสต์สูงสุด (Max Boost)', 'Up to 5.0 GHz', 5),
  ('l1_cache', 'L1 Cache', '384 KB', 6),
  ('l2_cache', 'L2 Cache', '6 MB', 7),
  ('l3_cache', 'L3 Cache', '32 MB (Total 38 MB)', 8),
  ('tdp', 'ค่า TDP มาตรฐาน', '65W', 9),
  ('tjmax', 'อุณหภูมิทำงานสูงสุด (Tjmax)', '95°C', 10),
  ('memory_support', 'หน่วยความจำที่รองรับ', 'Dual-Channel DDR5', 11),
  ('igpu', 'กราฟิกในตัว', 'ไม่มี (ต้องใช้การ์ดจอแยก)', 12),
  ('pcie_version', 'เวอร์ชัน PCIe', 'PCIe 5.0', 13),
  ('usb_native', 'พอร์ต USB 3.2 Gen 2 ในตัว', '4 พอร์ต (10Gbps)', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-CPU-7500F';

-- LC-GPU-4080S (nvidia-rtx-4080-super-rog-strix)
UPDATE products
SET short_description = 'การ์ดจอเรือธง ASUS ROG Strix GeForce RTX 4080 SUPER OC 16GB GDDR6X พัดลม Axial-tech 3 ตัว Vapor Chamber และโครงสร้าง Die-Cast แข็งแกร่ง',
    description = 'ASUS ROG Strix GeForce RTX 4080 SUPER 16GB GDDR6X OC Edition ขับเคลื่อนด้วยสถาปัตยกรรม NVIDIA Ada Lovelace พร้อม 10,240 CUDA Cores และพลังประมวลผล AI 865 AI TOPS บูสต์คล็อกในโหมด OC สูงถึง 2670 MHz เสริมระบบระบายความร้อนด้วยพัดลม Axial-tech ขนาดใหญ่ขึ้น 3 ตัว ฮีตซิงก์ 3.5 สล็อตพร้อม Vapor Chamber แบบกัดขึ้นรูป และโครงสร้างโลหะหล่อ Die-Cast พร้อมไฟ Aura Sync ARGB',
    official_url = 'https://rog.asus.com/graphics-cards/rog-strix/rog-strix-rtx4080s-o16g-gaming/',
    rich_overview = '[{"title":"พัดลม Axial-tech อัปเกรดขนาดใหญ่ขึ้น เพิ่มแรงลม 23%","subtitle":"ลูกปืนคู่ Dual-Ball Bearings หมุนสวนทางลดความปั่นป่วนของลม","body":"พัดลม Axial-tech ทั้ง 3 ตัวหมุนบนลูกปืนคู่ที่ทนทานกว่าเดิม โดยพัดลมตัวกลางหมุนสวนทางกับพัดลมด้านข้างเพื่อลดแรงต้านอากาศและเพิ่มแรงดันลมผ่านฟินฮีตซิงก์ขนาดใหญ่ 3.5 สล็อต","image_url":"/images/products/nvidia-rtx-4080-super-rog-strix/overview-1.webp","image_alt":"เทคโนโลยีพัดลม Axial-tech และ Vapor Chamber ของ ROG Strix"},{"title":"Patented Vapor Chamber และโครงสร้าง Die-Cast Exoskeleton","subtitle":"ระบายความร้อนรวดเร็วและป้องกันการ์ดจอแอ่นตัว","body":"ใช้ Vapor Chamber แบบกัดขึ้นรูปเฉพาะของ ASUS ประกบเข้ากับฮีตไปป์และฟินอะลูมิเนียมขนาดใหญ่ หุ้มด้วยเฟรมและ Backplate โลหะหล่อ Die-Cast ที่มีช่องเปิดระบายลมขนาดใหญ่ด้านท้าย","image_url":"/images/products/nvidia-rtx-4080-super-rog-strix/overview-2.webp","image_alt":"โครงสร้าง Die-Cast และระบบระบายความร้อน ROG Strix RTX 4080 SUPER"},{"title":"Dual BIOS, Digital Power Control และ Aura Sync","subtitle":"สลับโหมด Performance / Quiet ได้ทันทีจากตัวการ์ด","body":"ภาคจ่ายไฟดิจิทัลพร้อมคาปาซิเตอร์เกรด 15K และ Auto-Extreme Manufacturing ที่บัดกรีอัตโนมัติในครั้งเดียว พร้อมสวิตช์ Dual BIOS และไฟ Aura Sync ARGB ที่ซิงค์กับอุปกรณ์ ROG อื่นๆ ได้อย่างสมบูรณ์","image_url":"/images/products/nvidia-rtx-4080-super-rog-strix/overview-3.webp","image_alt":"ฟีเจอร์ Dual BIOS และ Aura Sync บน ROG Strix RTX 4080 SUPER"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-4080S';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-4080S');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/nvidia-rtx-4080-super-rog-strix/gallery-1.webp', 'ด้านหน้าการ์ดจอ ASUS ROG Strix GeForce RTX 4080 SUPER OC Edition', TRUE, 1),
  ('/images/products/nvidia-rtx-4080-super-rog-strix/gallery-2.webp', 'มุมมองด้านข้างแสดงไฟ Aura Sync ARGB และความหนา 3.5 สล็อต', FALSE, 2),
  ('/images/products/nvidia-rtx-4080-super-rog-strix/gallery-3.webp', 'มุมเฉียงพัดลม Axial-tech 3 ตัวของ ROG Strix RTX 4080 SUPER', FALSE, 3),
  ('/images/products/nvidia-rtx-4080-super-rog-strix/gallery-4.webp', 'แผ่น Backplate โลหะระบายความร้อนพร้อมช่องระบายอากาศด้านหลัง', FALSE, 4),
  ('/images/products/nvidia-rtx-4080-super-rog-strix/gallery-5.webp', 'พอร์ตเชื่อมต่อจอแสดงผล 2x HDMI 2.1a และ 3x DisplayPort 1.4a', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GPU-4080S';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-4080S');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('gpu_engine', 'ชิปกราฟิก', 'NVIDIA GeForce RTX 4080 SUPER', 1),
  ('ai_performance', 'พลังประมวลผล AI', '865 AI TOPS', 2),
  ('cuda_cores', 'CUDA Cores', '10,240 Cores', 3),
  ('boost_clock', 'ความเร็ว Boost Clock', '2670 MHz (OC Mode) / 2640 MHz (Default)', 4),
  ('vram', 'หน่วยความจำ (VRAM)', '16GB GDDR6X', 5),
  ('memory_bus', 'อินเทอร์เฟซหน่วยความจำ', '256-bit (23 Gbps)', 6),
  ('bus_standard', 'มาตรฐานสล็อต', 'PCI Express 4.0', 7),
  ('display_outputs', 'พอร์ตเชื่อมต่อจอภาพ', '2x HDMI 2.1a, 3x DisplayPort 1.4a', 8),
  ('max_displays', 'รองรับจอภาพสูงสุด', '4 จอ (HDCP 2.3)', 9),
  ('power_connector', 'หัวต่อไฟเลี้ยง', '1 x 16-pin (12VHPWR)', 10),
  ('recommended_psu', 'พาวเวอร์ซัพพลายแนะนำ', '850W', 11),
  ('slot_size', 'ขนาดสล็อต', '3.5-Slot', 12),
  ('dimensions', 'ขนาดตัวการ์ด', '357.6 x 149.3 x 70.1 mm', 13),
  ('lighting', 'ระบบไฟ', 'Aura Sync ARGB', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-GPU-4080S';

-- LC-GPU-4070S (rtx-4070-super-12gb-oc)
UPDATE products
SET short_description = 'การ์ดจอ GIGABYTE GeForce RTX 4070 SUPER WINDFORCE OC 12G 7168 CUDA Cores คล็อก 2505 MHz ระบบระบายความร้อน 3 พัดลม WINDFORCE ความยาวกะทัดรัด 261 มม.',
    description = 'GIGABYTE GeForce RTX 4070 SUPER WINDFORCE OC 12G (GV-N407SWF3OC-12GD) มาพร้อมสถาปัตยกรรม NVIDIA Ada Lovelace, 7,168 CUDA Cores, หน่วยความจำ 12GB GDDR6X 192-bit (21 Gbps) และความเร็ว Core Clock 2505 MHz โดดเด่นด้วยชุดระบายความร้อน WINDFORCE 3 พัดลมขนาด 80 มม. แบบ Alternate Spinning พร้อมฮีตไปป์ทองแดงสัมผัส GPU โดยตรงและแผ่น Backplate โลหะ',
    official_url = 'https://www.gigabyte.com/Graphics-Card/GV-N407SWF3OC-12GD-Rev-10',
    rich_overview = '[{"title":"ระบบระบายความร้อน WINDFORCE 3 พัดลม","subtitle":"ใบพัด Unique Blade 80 มม. หมุนสลับทิศทางลดลมหมุนวน","body":"ผสานพัดลม 80 มม. จำนวน 3 ตัวที่หมุนสลับทิศทาง (Alternate Spinning) พร้อมฮีตไปป์ทองแดงคอมโพสิต 4 เส้นที่สัมผัสหน้าสัมผัส GPU โดยตรง และฟังก์ชัน 3D Active Fan หยุดหมุนอัตโนมัติเมื่อโหลดต่ำ","image_url":"/images/products/rtx-4070-super-12gb-oc/overview-1.webp","image_alt":"ฟีเจอร์เด่น GIGABYTE WINDFORCE Cooling System"},{"title":"Screen Cooling และแผ่น Backplate โลหะป้องกันตัวการ์ด","subtitle":"ช่องลมทะลุฮีตซิงก์ช่วยระบายความร้อนออกจากเคสได้เร็วขึ้น","body":"การออกแบบ Extended Heatsink เปิดช่องให้อากาศไหลผ่านทะลุครีบระบายความร้อนได้อย่างอิสระ เสริมความแข็งแกร่งด้วย Protection Metal Back Plate ด้านหลังเต็มใบ","image_url":"/images/products/rtx-4070-super-12gb-oc/overview-2.webp","image_alt":"โครงสร้าง Screen Cooling และ Backplate ของ GIGABYTE RTX 4070 SUPER"},{"title":"Ultra Durable Certified Components","subtitle":"แผ่น PCB ทองแดง 2oz พร้อมชิ้นส่วนเกรดทนทานพิเศษ","body":"เลือกใช้ Metal Chokes, Solid Capacitors ค่า ESR ต่ำ, PCB ทองแดงหนา 2oz และ Lower RDS(on) MOSFETs เพื่อเสถียรภาพการจ่ายไฟและอายุการใช้งานที่ยาวนานขึ้น","image_url":"/images/products/rtx-4070-super-12gb-oc/overview-3.webp","image_alt":"มาตรฐาน Ultra Durable บน GIGABYTE RTX 4070 SUPER WINDFORCE OC"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GPU-4070S';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-4070S');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/rtx-4070-super-12gb-oc/gallery-1.webp', 'การ์ดจอและกล่อง GIGABYTE GeForce RTX 4070 SUPER WINDFORCE OC 12G', TRUE, 1),
  ('/images/products/rtx-4070-super-12gb-oc/gallery-2.webp', 'มุมมองพัดลม 3 ตัว WINDFORCE Cooling System', FALSE, 2),
  ('/images/products/rtx-4070-super-12gb-oc/gallery-3.webp', 'มุมมองด้านข้างการ์ดจอ GIGABYTE RTX 4070 SUPER WINDFORCE OC', FALSE, 3),
  ('/images/products/rtx-4070-super-12gb-oc/gallery-4.webp', 'แผ่นโลหะ Backplate และช่อง Screen Cooling ด้านหลัง', FALSE, 4),
  ('/images/products/rtx-4070-super-12gb-oc/gallery-5.webp', 'พอร์ตเชื่อมต่อ 3x DisplayPort 1.4a และ 1x HDMI 2.1a', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GPU-4070S';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-4070S');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('gpu_engine', 'ชิปกราฟิก', 'NVIDIA GeForce RTX 4070 SUPER', 1),
  ('model_code', 'รหัสรุ่น', 'GV-N407SWF3OC-12GD', 2),
  ('cuda_cores', 'CUDA Cores', '7,168 Cores', 3),
  ('core_clock', 'ความเร็ว Core Clock', '2505 MHz (Reference: 2475 MHz)', 4),
  ('vram', 'หน่วยความจำ (VRAM)', '12GB GDDR6X', 5),
  ('memory_bus', 'อินเทอร์เฟซหน่วยความจำ', '192-bit (21 Gbps)', 6),
  ('cooling', 'ระบบระบายความร้อน', 'WINDFORCE 3x 80mm Fans (Alternate Spinning)', 7),
  ('display_outputs', 'พอร์ตเชื่อมต่อจอภาพ', '3x DisplayPort 1.4a, 1x HDMI 2.1a', 8),
  ('power_connector', 'หัวต่อไฟเลี้ยง', '1 x 16-pin (แถมสายแปลง 16-pin to 2x 8-pin)', 9),
  ('recommended_psu', 'พาวเวอร์ซัพพลายแนะนำ', '700W', 10),
  ('dimensions', 'ขนาดตัวการ์ด', '261 x 126 x 50 mm', 11),
  ('durability', 'มาตรฐานความทนทาน', 'Ultra Durable PCB (2oz Copper, Metal Chokes)', 12)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-GPU-4070S';

-- LC-MB-X870E (asus-rog-strix-x870e-gaming-wifi)
UPDATE products
SET short_description = 'เมนบอร์ด ATX เรือธงชิปเซ็ต AMD X870E ซ็อกเก็ต AM5 ภาคจ่ายไฟ 18+2+2 (110A) รองรับ DDR5 8000+ MT/s, PCIe 5.0, M.2 5 ช่อง, Dual USB4 40Gbps, Wi-Fi 7 และ LAN 5Gb',
    description = 'ASUS ROG STRIX X870E-E GAMING WIFI คือเมนบอร์ดซ็อกเก็ต AM5 ระดับไฮเอนด์ที่ออกแบบมาเพื่อปลดล็อกขีดสุดของ AMD Ryzen 9000, 8000 และ 7000 Series มาพร้อมภาคจ่ายไฟ 18+2+2 power stages (110A) สล็อต PCIe 5.0 x16 SafeSlot สล็อต M.2 สูงสุด 5 ช่อง (รองรับ PCIe 5.0) พอร์ต Dual USB4® 40Gbps ด้านหลัง การเชื่อมต่อ Wi-Fi 7 (320MHz) และ Realtek 5Gb Ethernet พร้อมฟีเจอร์ ASUS AI Overclocking และ AI Cooling II',
    official_url = 'https://rog.asus.com/motherboards/rog-strix/rog-strix-x870e-e-gaming-wifi/',
    rich_overview = '[{"title":"ภาคจ่ายไฟ 18+2+2 (110A) และ NitroPath DRAM Technology","subtitle":"รองรับการโอเวอร์คล็อก Ryzen 9000 Series และ DDR5 8000+ MT/s","body":"ออกแบบภาคจ่ายไฟระดับเรือธง 18+2+2 power stages พิกัด 110A ต่อเฟส พร้อมหัวต่อ ProCool II คู่ และสล็อตแรม NitroPath DRAM ที่ลดสัญญาณรบกวนเพื่อความเร็ว DDR5 สูงสุดระดับ 8000+ MT/s","image_url":"/images/products/asus-rog-strix-x870e-gaming-wifi/overview-1.webp","image_alt":"ประสิทธิภาพภาคจ่ายไฟและแรมบน ROG STRIX X870E-E GAMING WIFI"},{"title":"ASUS AI Overclocking, AI Cooling II และ AI Cache Boost","subtitle":"ปรับจูนความแรงและรอบพัดลมอัตโนมัติตามโปรไฟล์ระบบจริง","body":"ระบบ AI อัจฉริยะช่วยวิเคราะห์คุณภาพซิลิคอนของซีพียูและประสิทธิภาพชุดระบายความร้อนแบบเรียลไทม์ เพื่อเพิ่มความเร็วสัญญาณนาฬิกาและปรับสมดุลเสียงรบกวนของพัดลมอย่างแม่นยำ","image_url":"/images/products/asus-rog-strix-x870e-gaming-wifi/overview-2.webp","image_alt":"ฟีเจอร์ ASUS AI Overclocking บน ROG STRIX X870E-E"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-MB-X870E';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MB-X870E');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/asus-rog-strix-x870e-gaming-wifi/gallery-1.webp', 'ภาพหน้าตรงเมนบอร์ด ASUS ROG STRIX X870E-E GAMING WIFI', TRUE, 1),
  ('/images/products/asus-rog-strix-x870e-gaming-wifi/gallery-2.webp', 'มุมเฉียงแสดงฮีตซิงก์ VRM และเกราะ M.2 ROG Strix', FALSE, 2),
  ('/images/products/asus-rog-strix-x870e-gaming-wifi/gallery-3.webp', 'มุมมองพอร์ตเชื่อมต่อด้านหลัง Dual USB4 และ Wi-Fi 7', FALSE, 3),
  ('/images/products/asus-rog-strix-x870e-gaming-wifi/gallery-4.webp', 'ภาพเมนบอร์ดพร้อมกล่องผลิตภัณฑ์ ROG STRIX X870E-E GAMING WIFI', FALSE, 4),
  ('/images/products/asus-rog-strix-x870e-gaming-wifi/gallery-5.webp', 'รายละเอียดภาคจ่ายไฟ 18+2+2 และซ็อกเก็ต AM5', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-MB-X870E';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MB-X870E');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('socket', 'ซ็อกเก็ตซีพียู', 'AMD Socket AM5 (Ryzen 9000 / 8000 / 7000)', 1),
  ('chipset', 'ชิปเซ็ต', 'AMD X870E', 2),
  ('form_factor', 'ขนาด (Form Factor)', 'ATX (30.5 x 24.4 cm)', 3),
  ('vrm', 'ภาคจ่ายไฟ (VRM)', '18 + 2 + 2 Power Stages (110A VCore / AUX)', 4),
  ('memory', 'หน่วยความจำ', '4x DDR5 DIMM, Max 256GB, 8000+ MT/s (OC)', 5),
  ('memory_tech', 'เทคโนโลยีแรม', 'AMD EXPO, NitroPath DRAM, AEMP', 6),
  ('pcie_slots', 'สล็อต PCIe', '1x PCIe 5.0 x16 (SafeSlot), 1x PCIe 4.0 x16 (x4 mode)', 7),
  ('storage_m2', 'สล็อต M.2', '5x M.2 Slots (PCIe 5.0 & PCIe 4.0)', 8),
  ('storage_sata', 'พอร์ต SATA', '4x SATA 6Gb/s', 9),
  ('usb_rear', 'พอร์ต USB4 ด้านหลัง', '2x USB4 (40Gbps) Type-C (รองรับ DP Alt Mode)', 10),
  ('networking', 'ระบบเครือข่าย', 'Wi-Fi 7 (320MHz, 6.5Gbps) + Realtek 5Gb Ethernet', 11),
  ('audio', 'ระบบเสียง', 'ROG SupremeFX 7.1 Surround Sound', 12),
  ('ai_features', 'ฟีเจอร์ AI อัจฉริยะ', 'AI Overclocking, AI Cooling II, AI Networking II, AI Cache Boost', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-MB-X870E';

-- LC-MB-B650M (msi-mag-b650m-mortar-wifi)
UPDATE products
SET short_description = 'เมนบอร์ด Micro-ATX ชิปเซ็ต AMD B650 ซ็อกเก็ต AM5 รองรับ Ryzen 9000/8000/7000, DDR5 7600+ (OC), 2x M.2 Gen4, 6x SATA, Wi-Fi 6E และ LAN 2.5G',
    description = 'MSI MAG B650M MORTAR WIFI คือเมนบอร์ดขนาด Micro-ATX (243.84 x 243.84 มม.) ที่ขึ้นชื่อเรื่องความทนทานและภาคจ่ายไฟที่แข็งแกร่ง รองรับซีพียู AMD Ryzen 9000, 8000 และ 7000 Series บนซ็อกเก็ต AM5 มาพร้อมแรม DDR5 4 สล็อต (สูงสุด 256GB, 7600+ OC MHz), สล็อต M.2 PCIe 4.0 x4 จำนวน 2 ช่องพร้อม M.2 Shield Frozr, พอร์ต SATA 6 ช่อง, LAN 2.5G, AMD Wi-Fi 6E, ระบบเสียง Realtek ALC4080 และพอร์ต USB 3.2 Gen 2x2 20Gbps Type-C',
    official_url = 'https://www.msi.com/Motherboard/MAG-B650M-MORTAR-WIFI',
    rich_overview = '[{"title":"ฮีตซิงก์ Extended Heatsink และ M.2 Shield Frozr","subtitle":"ระบายความร้อนภาคจ่ายไฟและ SSD NVMe เต็มประสิทธิภาพ","body":"ออกแบบฮีตซิงก์อลูมิเนียมขนาดใหญ่ครอบคลุมภาคจ่ายไฟ พร้อมแผ่น Thermal Pad 7W/mK และเกราะ M.2 Shield Frozr ทั้ง 2 สล็อตเพื่อป้องกันความร้อนสะสมของ SSD ความเร็วสูง","image_url":"/images/products/msi-mag-b650m-mortar-wifi/overview-1.webp","image_alt":"มุมมองฮีตซิงก์ Extended Heatsink และ M.2 Shield Frozr บน MAG B650M MORTAR WIFI"},{"title":"พอร์ตเชื่อมต่อความเร็วสูง 20Gbps Type-C และ LAN 2.5G + Wi-Fi 6E","subtitle":"ครบครันทั้งงานสตรีมมิ่ง โอนถ่ายข้อมูล และการเล่นเกมออนไลน์","body":"ติดตั้งพอร์ต USB 3.2 Gen 2x2 20Gbps Type-C ด้านหลัง พร้อมหัวต่อ Type-C 10Gbps สำหรับหน้าเคส ควบคู่กับ Realtek 2.5G LAN และ Wi-Fi 6E ความหน่วงต่ำ","image_url":"/images/products/msi-mag-b650m-mortar-wifi/overview-2.webp","image_alt":"พอร์ต I/O ด้านหลังและระบบเครือข่ายของ MSI MAG B650M MORTAR WIFI"},{"title":"รองรับ RAM DDR5 7600+ MHz (OC) และระบบเสียง ALC4080","subtitle":"PCB 6 ชั้นเกรดเซิร์ฟเวอร์พร้อมช่องต่อ Audio Boost 5","body":"รองรับหน่วยความจำ DDR5 สูงสุด 256GB ด้วยเทคโนโลยี Memory Boost และระบบเสียง Realtek ALC4080 7.1-Channel พร้อมพอร์ต S/PDIF สำหรับหูฟังและลำโพงระดับสตูดิโอ","image_url":"/images/products/msi-mag-b650m-mortar-wifi/overview-3.webp","image_alt":"คุณสมบัติเด่นและโครงสร้างภายใน MSI MAG B650M MORTAR WIFI"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-MB-B650M';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MB-B650M');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/msi-mag-b650m-mortar-wifi/gallery-1.webp', 'ภาพอย่างเป็นทางการเมนบอร์ด MSI MAG B650M MORTAR WIFI', TRUE, 1),
  ('/images/products/msi-mag-b650m-mortar-wifi/gallery-2.webp', 'ภาพหน้าตรงแสดงโครงสร้าง PCB และฮีตซิงก์ MAG B650M MORTAR WIFI', FALSE, 2),
  ('/images/products/msi-mag-b650m-mortar-wifi/gallery-3.webp', 'ภาพเมนบอร์ดคู่กับกล่องผลิตภัณฑ์ MSI MAG B650M MORTAR WIFI', FALSE, 3),
  ('/images/products/msi-mag-b650m-mortar-wifi/gallery-4.webp', 'มุมมองพอร์ตเชื่อมต่อด้านหลังพร้อม Pre-installed I/O Shield', FALSE, 4),
  ('/images/products/msi-mag-b650m-mortar-wifi/gallery-5.webp', 'ชุดอุปกรณ์เสริมและเสาอากาศ Wi-Fi 6E ในกล่อง', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-MB-B650M';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MB-B650M');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('socket', 'ซ็อกเก็ตซีพียู', 'AMD Socket AM5 (Ryzen 9000 / 8000 / 7000)', 1),
  ('chipset', 'ชิปเซ็ต', 'AMD B650', 2),
  ('form_factor', 'ขนาด (Form Factor)', 'Micro-ATX (243.84 x 243.84 mm)', 3),
  ('memory', 'หน่วยความจำ', '4x DDR5 DIMM, Max 256GB, 7600+ MHz (OC)', 4),
  ('pcie_slots', 'สล็อต PCIe', '1x PCIe 4.0 x16 (CPU), 1x PCIe 4.0 x4 (Chipset), 1x PCIe 3.0 x1', 5),
  ('storage_m2', 'สล็อต M.2', '2x M.2 PCIe 4.0 x4 (2260/2280)', 6),
  ('storage_sata', 'พอร์ต SATA', '6x SATA 6Gb/s (RAID 0/1/10)', 7),
  ('usb_rear', 'พอร์ต USB ด้านหลัง', '1x USB 3.2 Gen 2x2 (20G) Type-C, 3x 10G Type-A, 4x 5G Type-A', 8),
  ('usb_front', 'พอร์ต USB หน้าเคส', '1x USB 3.2 Gen 2 (10G) Type-C, 2x 5G Type-A, 4x USB 2.0', 9),
  ('display_ports', 'พอร์ตภาพออนบอร์ด', '1x HDMI 2.1 (4K@60Hz), 1x DisplayPort 1.4 (8K@60Hz)', 10),
  ('lan', 'ระบบเครือข่าย LAN', 'Realtek RTL8125BG 2.5G LAN', 11),
  ('wireless', 'ระบบไร้สาย', 'AMD Wi-Fi 6E & Bluetooth 5.3', 12),
  ('audio', 'ระบบเสียง', 'Realtek ALC4080 7.1-Channel High Performance Audio + S/PDIF', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-MB-B650M';

-- LC-RAM-DDR5-32G (gskill-trident-z5-neo-rgb-32gb-ddr5-6000)
UPDATE products
SET short_description = 'แรมเกมมิ่ง DDR5 ความจุ 32GB (16GBx2) บัส 6000 MT/s ค่า CL30-38-38-96 รองรับ AMD EXPO สำหรับแพลตฟอร์ม AM5',
    description = 'G.SKILL Trident Z5 Neo RGB 32GB (2x16GB) DDR5-6000 (F5-6000J3038F16GX2-TZ5NR) ออกแบบและปรับจูนสำหรับแพลตฟอร์ม AMD Ryzen AM5 โดยเฉพาะ รองรับโปรไฟล์โอเวอร์คล็อก AMD EXPO เปิดใช้งานความเร็ว 6000 MT/s CL30 ได้ในคลิกเดียว มาพร้อมฮีทซิงก์อะลูมิเนียมสีดำด้านลาย CNC และแถบไฟ RGB ที่ปรับแต่งได้ผ่านซอฟต์แวร์เมนบอร์ดชั้นนำ',
    official_url = 'https://www.gskill.com/product/165/390/1661410135/F5-6000J3038F16GX2-TZ5NR',
    rich_overview = '[{"title":"จูนความเร็วระดับ Sweet Spot สำหรับ AMD Ryzen","subtitle":"AMD EXPO Certified","body":"ออกแบบเฉพาะสำหรับแพลตฟอร์ม AMD AM5 พร้อมโปรไฟล์ AMD EXPO ให้เปิดใช้งานบัส 6000 MT/s ค่า CL30-38-38-96 ได้อย่างเสถียรจาก BIOS","image_url":"/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/overview-1.webp","image_alt":"G.SKILL Trident Z5 Neo RGB โครงสร้างฮีทซิงก์และไฟ RGB"},{"title":"ฮีทซิงก์อะลูมิเนียมสีดำด้านพร้อมแถบไฟ RGB","subtitle":"Streamlined Dual-Textured Design","body":"ตัวซิงก์อะลูมิเนียมขัดลาย CNC ผสานแถบไฟโปร่งแสงด้านบนที่กระจายแสงนุ่มนวล รองรับการซิงค์ไฟร่วมกับซอฟต์แวร์เมนบอร์ดทุกค่ายหลัก","image_url":"/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/overview-2.webp","image_alt":"G.SKILL Trident Z5 Neo RGB มุมมองผลิตภัณฑ์อย่างเป็นทางการ"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-RAM-DDR5-32G';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-RAM-DDR5-32G');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/gallery-1.webp', 'G.SKILL Trident Z5 Neo RGB 32GB DDR5-6000 มุมเฉียงด้านหน้า', TRUE, 1),
  ('/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/gallery-2.webp', 'G.SKILL Trident Z5 Neo RGB แถบไฟ RGB ด้านบนและฮีทซิงก์อะลูมิเนียมสีดำ', FALSE, 2),
  ('/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/gallery-3.webp', 'G.SKILL Trident Z5 Neo RGB มุมมองด้านข้างโมดูลคู่ 16GBx2', FALSE, 3),
  ('/images/products/gskill-trident-z5-neo-rgb-32gb-ddr5-6000/gallery-4.webp', 'G.SKILL Trident Z5 Neo RGB พร้อมแพ็กเกจสินค้าอย่างเป็นทางการ', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-RAM-DDR5-32G';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-RAM-DDR5-32G');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('part_number', 'รหัสรุ่น (Part Number)', 'F5-6000J3038F16GX2-TZ5NR', 1),
  ('series', 'ซีรีส์', 'Trident Z5 Neo RGB', 2),
  ('memory_type', 'ประเภทหน่วยความจำ', 'DDR5 (288-pin UDIMM)', 3),
  ('capacity', 'ความจุ', '32GB (16GB x 2 Dual Channel)', 4),
  ('tested_speed', 'ความเร็วบัส (Tested Speed)', '6000 MT/s (PC5-48000)', 5),
  ('tested_latency', 'ค่า Latency (CL)', '30-38-38-96', 6),
  ('tested_voltage', 'แรงดันไฟฟ้า (Tested Voltage)', '1.35V', 7),
  ('oc_profile', 'โปรไฟล์โอเวอร์คล็อก', 'AMD EXPO Ready', 8),
  ('ecc_support', 'ระบบตรวจแก้ข้อผิดพลาด', 'Non-ECC, Unbuffered', 9),
  ('spd_speed', 'ความเร็วมาตรฐาน SPD', '4800 MT/s (1.10V)', 10),
  ('heatspreader', 'ชุดระบายความร้อน', 'Matte Black Aluminum Heatspreader', 11),
  ('rgb_lighting', 'ไฟแสดงผล RGB', 'Customizable RGB Light Bar (Aura Sync / Mystic Light / RGB Fusion / Polychrome)', 12)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-RAM-DDR5-32G';

-- LC-SSD-990PRO-2TB (samsung-990-pro-2tb-nvme-gen4)
UPDATE products
SET short_description = 'SSD M.2 NVMe PCIe 4.0 x4 ความจุ 2TB อ่านสูงสุด 7,450 MB/s เขียนสูงสุด 6,900 MB/s พร้อม DRAM Cache 2GB',
    description = 'Samsung 990 PRO 2TB (MZ-V9P2T0BW / MZ-V9P2T0B/AM) คือ SSD ระดับเรือธงบนอินเทอร์เฟซ PCIe 4.0 x4 NVMe 2.0 ใช้ชิป Samsung V-NAND 3-bit TLC ร่วมกับคอนโทรลเลอร์ที่ Samsung พัฒนาเองและแคช LPDDR4 2GB ให้ความเร็วอ่านต่อเนื่องสูงสุด 7,450 MB/s และเขียนสูงสุด 6,900 MB/s พร้อมประสิทธิภาพการสุ่มสูงสุด 1,400K / 1,550K IOPS',
    official_url = 'https://www.samsung.com/us/memory-storage/nvme-ssd/990-pro-pcie-4-0-nvme-ssd-2tb-mz-v9p2t0b-am/',
    rich_overview = '[{"title":"ประสิทธิภาพระดับสูงสุดของ PCIe 4.0","subtitle":"Up to 7,450 MB/s Read & 6,900 MB/s Write","body":"ทำความเร็วอ่านต่อเนื่องสูงสุด 7,450 MB/s ใกล้ขีดจำกัดสูงสุดของ PCIe 4.0 พร้อม IOPS การสุ่มที่เร็วขึ้นกว่า 980 PRO อย่างชัดเจนสำหรับงานตัดต่อ 4K เกม AAA และ AI","image_url":"/images/products/samsung-990-pro-2tb-nvme-gen4/overview-1.webp","image_alt":"Samsung 990 PRO 2TB ประสิทธิภาพความเร็ว PCIe 4.0"},{"title":"ประหยัดพลังงานและควบคุมความร้อนอัจฉริยะ","subtitle":"Nickel-Coated Controller & Heat Spreader Label","body":"คอนโทรลเลอร์เคลือบนิกเกิลร่วมกับแผ่นกระจายความร้อนด้านหลังและอัลกอริทึม Dynamic Thermal Guard ช่วยรักษาอุณหภูมิให้เสถียรแม้ใช้งานหนักต่อเนื่อง","image_url":"/images/products/samsung-990-pro-2tb-nvme-gen4/overview-2.webp","image_alt":"Samsung 990 PRO 2TB โครงสร้างระบายความร้อนและประหยัดพลังงาน"},{"title":"จัดการไดรฟ์ครบวงจรด้วย Samsung Magician","subtitle":"Samsung Magician Software","body":"ตรวจสอบสุขภาพไดรฟ์ อัปเดตเฟิร์มแวร์ ทดสอบความเร็ว และเปิดใช้งานโหมดปรับแต่งประสิทธิภาพได้ง่ายผ่านซอฟต์แวร์ Samsung Magician","image_url":"/images/products/samsung-990-pro-2tb-nvme-gen4/overview-3.webp","image_alt":"Samsung Magician Software สำหรับ Samsung 990 PRO"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-SSD-990PRO-2TB';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-SSD-990PRO-2TB');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/samsung-990-pro-2tb-nvme-gen4/gallery-1.webp', 'Samsung 990 PRO 2TB NVMe M.2 SSD ด้านหน้า', TRUE, 1),
  ('/images/products/samsung-990-pro-2tb-nvme-gen4/gallery-2.webp', 'Samsung 990 PRO 2TB มุมมองด้านข้างแผ่นฟอยล์ระบายความร้อน', FALSE, 2),
  ('/images/products/samsung-990-pro-2tb-nvme-gen4/gallery-3.webp', 'Samsung 990 PRO 2TB มุมมองด้านหลังฉลากข้อมูลรุ่น', FALSE, 3),
  ('/images/products/samsung-990-pro-2tb-nvme-gen4/gallery-4.webp', 'Samsung 990 PRO 2TB เปรียบเทียบขนาดกะทัดรัด M.2 2280', FALSE, 4),
  ('/images/products/samsung-990-pro-2tb-nvme-gen4/gallery-5.webp', 'Samsung 990 PRO 2TB กล่องบรรจุภัณฑ์อย่างเป็นทางการ', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-SSD-990PRO-2TB';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-SSD-990PRO-2TB');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('part_number', 'รหัสรุ่น (Model Code)', 'MZ-V9P2T0BW / MZ-V9P2T0B/AM', 1),
  ('capacity', 'ความจุ', '2TB (2,000 GB)', 2),
  ('form_factor', 'ฟอร์มแฟกเตอร์', 'M.2 (2280)', 3),
  ('interface', 'อินเทอร์เฟซ', 'PCIe Gen 4.0 x4, NVMe 2.0', 4),
  ('nand_type', 'หน่วยความจำแฟลช', 'Samsung V-NAND 3-bit TLC', 5),
  ('controller', 'คอนโทรลเลอร์', 'Samsung In-House Controller', 6),
  ('dram_cache', 'แคชหน่วยความจำ', 'Samsung 2GB Low Power DDR4 SDRAM', 7),
  ('seq_read', 'ความเร็วอ่านต่อเนื่อง (Sequential Read)', 'Up to 7,450 MB/s', 8),
  ('seq_write', 'ความเร็วเขียนต่อเนื่อง (Sequential Write)', 'Up to 6,900 MB/s', 9),
  ('random_read', 'การอ่านแบบสุ่ม (4KB, QD32)', 'Up to 1,400,000 IOPS', 10),
  ('random_write', 'การเขียนแบบสุ่ม (4KB, QD32)', 'Up to 1,550,000 IOPS', 11),
  ('tbw', 'ความทนทานการเขียน (TBW)', '1,200 TBW', 12),
  ('encryption', 'การเข้ารหัสความปลอดภัย', 'AES 256-bit Encryption (Class 0), TCG/Opal IEEE1667', 13),
  ('dimensions', 'ขนาดและน้ำหนัก', '80.00 x 22.00 x 2.30 mm / Max 9.0 g', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-SSD-990PRO-2TB';

-- LC-PSU-1000W-ATX31 (corsair-rm1000x-shift-atx31-gold)
UPDATE products
SET short_description = 'พาวเวอร์ซัพพลาย 1000W 80 PLUS Gold มาตรฐาน ATX 3.1 พร้อมช่องเสียบสายด้านข้าง (Side Interface) และสาย 12V-2x6',
    description = 'CORSAIR RM1000x SHIFT 80 PLUS Gold (CP-9020253) ปฏิวัติการจัดสายไฟด้วยแผงเชื่อมต่อสายแบบ Modular ด้านข้างตัวเครื่อง (Side-Mounted Interface) ใช้สาย CORSAIR Type 5 Gen 1 Micro-Fit ขนาดกะทัดรัด รองรับมาตรฐาน ATX 3.1 และ PCIe 5.1 พร้อมสาย 12V-2x6 สำหรับการ์ดจอรุ่นใหม่ พัดลม 140mm FDB รองรับ Zero RPM Mode และคาปาซิเตอร์ญี่ปุ่นเกรด 105°C',
    official_url = 'https://www.corsair.com/us/en/p/psu/cp-9020253-na/rm1000x-shift-80-plus-gold-fully-modular-atx-power-supply-cp-9020253-na',
    rich_overview = '[{"title":"พอร์ตเชื่อมต่อด้านข้าง เสียบสายง่ายไม่ต้องงอสาย","subtitle":"Patent-Pending Side Cable Interface","body":"ย้ายแผง Modular มาไว้ด้านข้างตัว PSU ทำให้เข้าถึงหัวต่อ Type 5 Gen 1 Micro-Fit ได้สะดวกจากด้านหลังเคส จัดสายเป็นระเบียบและลดแรงดึงสาย","image_url":"/images/products/corsair-rm1000x-shift-atx31-gold/overview-1.webp","image_alt":"CORSAIR RM1000x SHIFT แผงเชื่อมต่อด้านข้าง"},{"title":"รองรับมาตรฐาน ATX 3.1 และสาย 12V-2x6 แท้","subtitle":"PCIe 5.1 & RTX 40/50 Series Ready","body":"รองรับ Power Excursion ตามมาตรฐาน ATX 3.1 พร้อมสาย 12V-2x6 ที่จ่ายไฟให้การ์ดจอรุ่นใหม่ได้อย่างมั่นคง คู่พัดลม 140mm FDB โหมด Zero RPM","image_url":"/images/products/corsair-rm1000x-shift-atx31-gold/overview-2.webp","image_alt":"CORSAIR RM1000x SHIFT ความเข้ากันได้ของสายและพัดลม"},{"title":"ตรวจสอบความเข้ากันได้กับเคส ATX","subtitle":"210mm+ Wide Case Compatibility","body":"รองรับเคสขนาด ATX ที่มีความกว้างอย่างน้อย 210 มม. และมีช่องเปิดด้านข้างห้อง PSU เพื่อรองรับการเสียบสาย Type 5 Micro-Fit","image_url":"/images/products/corsair-rm1000x-shift-atx31-gold/overview-3.webp","image_alt":"CORSAIR RMx SHIFT การติดตั้งกับเคส"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-PSU-1000W-ATX31';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PSU-1000W-ATX31');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/corsair-rm1000x-shift-atx31-gold/gallery-1.webp', 'CORSAIR RM1000x SHIFT 1000W มุมมองพัดลม 140mm และแผงช่องเสียบสายด้านข้าง', TRUE, 1),
  ('/images/products/corsair-rm1000x-shift-atx31-gold/gallery-2.webp', 'CORSAIR RM1000x SHIFT แผงเชื่อมต่อ Type 5 ด้านข้างตัวเครื่อง', FALSE, 2),
  ('/images/products/corsair-rm1000x-shift-atx31-gold/gallery-3.webp', 'CORSAIR RM1000x SHIFT ด้านหลังช่องรับไฟ AC และสวิตช์เปิด-ปิด', FALSE, 3),
  ('/images/products/corsair-rm1000x-shift-atx31-gold/gallery-4.webp', 'CORSAIR RM1000x SHIFT พร้อมชุดสาย Modular CORSAIR Type 5 และสาย 12V-2x6', FALSE, 4),
  ('/images/products/corsair-rm1000x-shift-atx31-gold/gallery-5.webp', 'CORSAIR RM1000x SHIFT มุมมองด้านข้างพร้อมโลโก้รุ่น', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-PSU-1000W-ATX31';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PSU-1000W-ATX31');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('part_number', 'รหัสรุ่น (Part Number)', 'CP-9020253', 1),
  ('wattage', 'กำลังไฟต่อเนื่อง', '1000W', 2),
  ('efficiency', 'มาตรฐานประสิทธิภาพ', '80 PLUS Gold (Up to 90% Efficiency)', 3),
  ('atx_version', 'มาตรฐาน ATX / PCIe', 'ATX 3.1 Certified & PCIe 5.1 Ready', 4),
  ('modular', 'ระบบสายไฟ', 'Fully Modular (CORSAIR Type 5 Gen 1 Micro-Fit, Side Interface)', 5),
  ('gpu_connector', 'สายไฟการ์ดจอ', 'Native 12V-2x6 (PCIe 5.1)', 6),
  ('fan_size', 'พัดลมระบายความร้อน', '140mm Fluid Dynamic Bearing (Zero RPM Mode)', 7),
  ('capacitors', 'คาปาซิเตอร์', '100% 105°C-Rated Japanese Electrolytic Capacitors', 8),
  ('rail_12v', 'การจ่ายไฟราง +12V', '83.3A (1000W Max)', 9),
  ('rails_minor', 'ราง +3.3V / +5V / +5Vsb', '20A / 20A (150W Combined) / 3A (15W)', 10),
  ('ac_input', 'แรงดันไฟขาเข้า', '100–240V AC, 12A–6A, 47–63Hz', 11),
  ('dimensions', 'ขนาดตัวเครื่อง', '180mm (L) x 150mm (W) x 86mm (H)', 12),
  ('case_clearance', 'ความกว้างเคสที่รองรับ', 'ATX Case Width >= 210mm with Side Access', 13),
  ('mtbf', 'อายุการใช้งานเฉลี่ย (MTBF)', '100,000 Hours', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-PSU-1000W-ATX31';

-- LC-PSU-650W (msi-mag-a650bn-650w-bronze)
UPDATE products
SET short_description = 'พาวเวอร์ซัพพลาย 650W 80 PLUS Bronze วงจร DC-to-DC พัดลม 120mm เสียงเงียบ พร้อมระบบป้องกันไฟครบชุด',
    description = 'MSI MAG A650BN พาวเวอร์ซัพพลายขนาด 650W มาตรฐาน 80 PLUS Bronze (ประสิทธิภาพสูงสุด 85%) ออกแบบด้วยวงจร DC-to-DC และ Active PFC ให้แรงดันไฟที่เสถียรบนรางเดี่ยว +12V (54A / 648W) มาพร้อมพัดลมขนาด 120mm แบบ Sleeve Bearing เสียงรบกวนต่ำ และระบบป้องกันระดับอุตสาหกรรม OCP, OVP, OPP, OTP, SCP',
    official_url = 'https://www.msi.com/Power-Supply/MAG-A650BN',
    rich_overview = '[{"title":"ประสิทธิภาพ 80 PLUS Bronze พร้อมวงจร DC-to-DC","subtitle":"Stable Power Delivery","body":"ประหยัดพลังงานสูงสุด 85% และลดความร้อนสะสมด้วยวงจร DC-to-DC บนราง +12V เดี่ยว 54A เพื่อความเสถียรของซีพียูและการ์ดจอระดับกลาง","image_url":"/images/products/msi-mag-a650bn-650w-bronze/overview-1.webp","image_alt":"MSI MAG A650BN ภาพรวมผลิตภัณฑ์และกล่องบรรจุภัณฑ์"},{"title":"พัดลม 120mm เสียงเงียบและระบบป้องกัน 5 ชั้น","subtitle":"OCP / OVP / OPP / OTP / SCP","body":"พัดลม 120mm ออกแบบให้ทำงานเงียบในโหลดปกติ พร้อมระบบป้องกันไฟเกิน กระแสเกิน แรงดันเกิน ความร้อนเกิน และไฟฟ้าลัดวงจรครบถ้วน","image_url":"/images/products/msi-mag-a650bn-650w-bronze/overview-2.webp","image_alt":"MSI MAG A650BN ดีไซน์พัดลมและตัวถังสีดำ"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-PSU-650W';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PSU-650W');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/msi-mag-a650bn-650w-bronze/gallery-1.webp', 'MSI MAG A650BN 650W 80 PLUS Bronze มุมเฉียงด้านบน', TRUE, 1),
  ('/images/products/msi-mag-a650bn-650w-bronze/gallery-2.webp', 'MSI MAG A650BN มุมมองด้านข้างพร้อมชุดสายถัก', FALSE, 2),
  ('/images/products/msi-mag-a650bn-650w-bronze/gallery-3.webp', 'MSI MAG A650BN ด้านบนตะแกรงพัดลม 120mm', FALSE, 3),
  ('/images/products/msi-mag-a650bn-650w-bronze/gallery-4.webp', 'MSI MAG A650BN ชุดหัวต่อสายไฟหลัก ATX, EPS และ PCIe', FALSE, 4),
  ('/images/products/msi-mag-a650bn-650w-bronze/gallery-5.webp', 'MSI MAG A650BN ฉลากตารางการจ่ายไฟ DC Output', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-PSU-650W';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PSU-650W');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('wattage', 'กำลังไฟสูงสุด', '650W', 1),
  ('efficiency', 'มาตรฐานประสิทธิภาพ', '80 PLUS Bronze (Up to 85%)', 2),
  ('form_factor', 'ฟอร์มแฟกเตอร์', 'ATX', 3),
  ('modular', 'ประเภทสายไฟ', 'Non-Modular', 4),
  ('topology', 'วงจรภายใน', 'DC-to-DC Circuit Design, Active PFC', 5),
  ('fan', 'พัดลมระบายความร้อน', '120mm Low-Noise Fan (Sleeve Bearing)', 6),
  ('rail_12v', 'การจ่ายไฟราง +12V', 'Single Rail 54A (648W)', 7),
  ('input_voltage', 'แรงดันไฟขาเข้า', '100–240 VAC, 50–60 Hz', 8),
  ('protections', 'ระบบป้องกันความปลอดภัย', 'OCP, OVP, OPP, OTP, SCP', 9),
  ('connectors_main', 'หัวต่อเมนบอร์ดและซีพียู', '1x ATX (24-pin), 1x EPS (4+4 pin)', 10),
  ('connectors_pcie', 'หัวต่อการ์ดจอและสตอเรจ', '2x PCIe (6+2 pin), 5x SATA (15-pin), 2x Molex (4-pin), 1x FDD', 11),
  ('dimensions', 'ขนาดตัวเครื่อง (DxWxH)', '140 x 150 x 86 mm', 12)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-PSU-650W';

-- LC-CASE-O11V (lian-li-o11-vision-panoramic)
UPDATE products
SET short_description = 'เคสตู้ปลาไร้เสามุมกระจกนิรภัย 3 ด้าน (หน้า-ข้าง-บน) ดีไซน์ร่วมกับ PCMR รองรับเมนบอร์ด E-ATX และหม้อน้ำ 360mm',
    description = 'LIAN LI O11 Vision Black (Model: O11VX) เคสคอมพิวเตอร์ Dual-Chamber ระดับพรีเมียมที่พัฒนาร่วมกับ PCMR โดดเด่นด้วยกระจกนิรภัยไร้เสา 3 ด้าน (ด้านหน้า 4mm, ด้านข้าง 4mm และด้านบน 3mm) มอบมุมมองฮาร์ดแวร์แบบพาโนรามาเต็มตา ถาดเมนบอร์ดถอดประกอบได้และปรับระดับความสูงได้ 2 ระดับ รองรับการ์ดจอยาวสูงสุด 455mm และหม้อน้ำ 360mm ด้านข้างและด้านล่าง',
    official_url = 'https://lian-li.com/product/o11-vision/',
    rich_overview = '[{"title":"มุมมองไร้ขอบ 3 ด้าน พัฒนาร่วมกับ PCMR","subtitle":"Three-Sided Borderless Tempered Glass","body":"กระจกนิรภัยไร้เสาทั้งด้านหน้า ด้านข้าง และด้านบน ช่วยให้มองเห็นชุดระบายความร้อนและอุปกรณ์ภายในได้แบบพาโนรามาโดยไม่มีกรอบโครงบังสายตา","image_url":"/images/products/lian-li-o11-vision-panoramic/overview-1.webp","image_alt":"LIAN LI O11 Vision ดีไซน์กระจกนิรภัย 3 ด้าน"},{"title":"ถาดเมนบอร์ดปรับระดับได้ 2 ตำแหน่ง (High / Low Mode)","subtitle":"Flexible Dual-Height Motherboard Tray","body":"ปรับเลื่อนตำแหน่งถาดเมนบอร์ดได้ตามต้องการเพื่อติดตั้งพัดลมหลังขนาด 120mm x2 หรือ 120mm x1 พร้อมหม้อน้ำ 240mm และถอดออกมาประกอบนอกเคสได้ง่าย","image_url":"/images/products/lian-li-o11-vision-panoramic/overview-2.webp","image_alt":"LIAN LI O11 Vision การปรับระดับถาดเมนบอร์ดและหม้อน้ำ"},{"title":"โครงสร้าง Dual-Chamber จัดสายสะอาดหมดจด","subtitle":"Dedicated Cable Management Compartment","body":"แยกห้องเก็บสายไฟ พาวเวอร์ซัพพลาย และไดรฟ์ไว้ด้านหลัง พร้อมแถบจัดสายและขายึดแบบแม่เหล็กช่วยให้หน้าเครื่องโล่งและไหลเวียนอากาศได้เต็มที่","image_url":"/images/products/lian-li-o11-vision-panoramic/overview-3.webp","image_alt":"LIAN LI O11 Vision ห้องจัดสาย Dual-Chamber ด้านหลัง"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-CASE-O11V';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CASE-O11V');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/lian-li-o11-vision-panoramic/gallery-1.webp', 'LIAN LI O11 Vision Black มุมมองพาโนรามา 3 ด้านไร้เสา', TRUE, 1),
  ('/images/products/lian-li-o11-vision-panoramic/gallery-2.webp', 'LIAN LI O11 Vision Black ด้านหน้าและด้านข้างกระจกนิรภัยรมดำ', FALSE, 2),
  ('/images/products/lian-li-o11-vision-panoramic/gallery-3.webp', 'LIAN LI O11 Vision Black มุมมองด้านข้างเปิดโชว์พื้นที่ติดตั้งภายใน', FALSE, 3),
  ('/images/products/lian-li-o11-vision-panoramic/gallery-4.webp', 'LIAN LI O11 Vision Black โครงสร้างภายในและตำแหน่งพัดลม', FALSE, 4),
  ('/images/products/lian-li-o11-vision-panoramic/gallery-5.webp', 'LIAN LI O11 Vision Black ด้านหลังและห้องจัดสาย Dual-Chamber', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-CASE-O11V';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CASE-O11V');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('model_number', 'รหัสรุ่น (Model Number)', 'O11VX (Black)', 1),
  ('case_type', 'ประเภทเคส', 'Dual-Chamber Tower Chassis (3-Sided Tempered Glass)', 2),
  ('dimensions', 'ขนาด (D x W x H)', '480 x 304 x 464.5 mm', 3),
  ('materials', 'วัสดุ', 'Steel, 4.0mm Tempered Glass (Front/Side), 3.0mm Tempered Glass (Top), Aluminum', 4),
  ('motherboard_support', 'เมนบอร์ดที่รองรับ', 'E-ATX (Under 280mm) / ATX / Micro-ATX / Mini-ITX', 5),
  ('gpu_clearance', 'ความยาวการ์ดจอสูงสุด', '455 mm', 6),
  ('cpu_cooler_clearance', 'ความสูงซิงก์ลมซีพียูสูงสุด', '167 mm', 7),
  ('psu_support', 'พาวเวอร์ซัพพลายที่รองรับ', 'ATX (Up to 220 mm)', 8),
  ('expansion_slots', 'ช่องขยาย PCIe', '6 + 1 Slots', 9),
  ('fan_support', 'การรองรับพัดลม', 'Side: 3x120 / 2x140mm | Bottom: 3x120 / 3x140mm | Rear: 1–2x120mm', 10),
  ('radiator_support', 'การรองรับหม้อน้ำ', 'Side: 360/280/240mm | Bottom: 360/280/240mm | Rear: 240/120mm', 11),
  ('storage_bays', 'ช่องติดตั้งไดรฟ์', '2x 2.5" SSD (MB Tray) + 3x 2.5" SSD (Cable Bar) + 2x 2.5"/3.5" (Drive Cages)', 12),
  ('front_io', 'พอร์ตเชื่อมต่อ I/O', '2x USB 3.0 Type-A, 1x USB 3.2 Gen 2 Type-C, Audio/Mic Combo', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-CASE-O11V';

-- LC-CASE-ITX-MINI (loopcore-compact-matx-mesh)
UPDATE products
SET short_description = 'เคส Micro-ATX ขนาดกะทัดรัดหน้าตาข่าย Airflow สูง รองรับหม้อน้ำหน้า 360mm พร้อมที่แขวนหูฟังพับเก็บได้',
    description = 'DeepCool CH370 Black (R-CH370-BKNAM1-G-1) เคส Micro-ATX มินิมอลขนาดกะทัดรัดที่ออกแบบมาเพื่อการไหลเวียนอากาศสูงสุด รองรับพัดลมสูงสุด 8 ตัว (120mm) และหม้อน้ำขนาดใหญ่สุด 360mm ด้านหน้า หรือ 240mm ด้านบน ฝาข้างกระจกนิรภัยยึดด้วยแม่เหล็กพร้อมตัวล็อกนิรภัย และมีที่แขวนหูฟังแบบพับเก็บได้ซ่อนอยู่ด้านข้างแผงหน้า',
    official_url = 'https://www.deepcool.com/products/Cases/CH370-Micro-ATX-Case/2022/16062.shtml',
    rich_overview = '[{"title":"ดีไซน์มินิมอลเน้นการไหลเวียนอากาศรอบทิศทาง","subtitle":"High-Airflow Compact Micro-ATX","body":"แผงหน้าตาข่ายดูดอากาศได้เต็มประสิทธิภาพ รองรับหม้อน้ำหน้า 360mm และมีช่องระบายอากาศเสริมด้านข้างบริเวณห้อง PSU Shroud","image_url":"/images/products/loopcore-compact-matx-mesh/overview-1.webp","image_alt":"DeepCool CH370 Black แผงด้านข้างและช่องระบายอากาศ"},{"title":"ฟีเจอร์อำนวยความสะดวกครบในร่างกะทัดรัด","subtitle":"Retractable Headset Holder & Magnetic Glass","body":"มาพร้อมที่แขวนหูฟังพับเก็บได้ด้านข้างแผงหน้า ขาค้ำการ์ดจอในตัว และฝาข้างกระจกนิรภัยแม่เหล็กที่มีตัวล็อกนิรภัยป้องกันการเปิดหลุด","image_url":"/images/products/loopcore-compact-matx-mesh/overview-2.webp","image_alt":"DeepCool CH370 Black ภาพรวมฟีเจอร์และการระบายความร้อน"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-CASE-ITX-MINI';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CASE-ITX-MINI');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/loopcore-compact-matx-mesh/gallery-1.webp', 'DeepCool CH370 Black มุมเฉียงด้านหน้าและกระจกนิรภัย', TRUE, 1),
  ('/images/products/loopcore-compact-matx-mesh/gallery-2.webp', 'DeepCool CH370 Black แผงหน้าตาข่ายลายดิจิทัลระบายอากาศ', FALSE, 2),
  ('/images/products/loopcore-compact-matx-mesh/gallery-3.webp', 'DeepCool CH370 Black มุมมองด้านข้างภายในเคส Micro-ATX', FALSE, 3),
  ('/images/products/loopcore-compact-matx-mesh/gallery-4.webp', 'DeepCool CH370 Black ด้านหลังและช่องระบายอากาศ', FALSE, 4),
  ('/images/products/loopcore-compact-matx-mesh/gallery-5.webp', 'DeepCool CH370 Black ด้านข้างพร้อมที่แขวนหูฟังพับเก็บได้', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-CASE-ITX-MINI';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CASE-ITX-MINI');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('part_number', 'รหัสรุ่น (P/N)', 'R-CH370-BKNAM1-G-1', 1),
  ('case_type', 'ประเภทเคส', 'Micro-ATX Mini-Tower', 2),
  ('motherboard_support', 'เมนบอร์ดที่รองรับ', 'Micro-ATX / Mini-ITX', 3),
  ('dimensions', 'ขนาด (L x W x H)', '413 x 215 x 431 mm', 4),
  ('net_weight', 'น้ำหนักสุทธิ', '5.3 kg', 5),
  ('materials', 'วัสดุ', 'ABS + SPCC Steel + Tempered Glass Side Panel', 6),
  ('gpu_clearance', 'ความยาวการ์ดจอสูงสุด', '320 mm (Up to 378 mm without front radiator)', 7),
  ('cpu_cooler_clearance', 'ความสูงซิงก์ลมซีพียูสูงสุด', '165 mm', 8),
  ('psu_clearance', 'ความยาวพาวเวอร์ซัพพลายสูงสุด', '160 mm (ATX PS2)', 9),
  ('expansion_slots', 'ช่องขยาย PCIe', '4 Slots', 10),
  ('fan_support', 'การรองรับพัดลม', 'Front: 3x120 / 2x140mm | Top: 2x120 / 2x140mm | Rear: 1x120mm (Pre-installed) | PSU Shroud: 2x120mm', 11),
  ('radiator_support', 'การรองรับหม้อน้ำ', 'Front: 120/140/240/280/360mm | Top: 120/140/240mm | Rear: 120mm', 12),
  ('drive_bays', 'ช่องติดตั้งไดรฟ์', '2x 3.5" HDD + 2+1x 2.5" SSD', 13),
  ('front_io', 'พอร์ตเชื่อมต่อ I/O', '2x USB 3.0 Type-A, 1x Audio/Mic Combo Jack', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-CASE-ITX-MINI';

-- LC-COOL-360AIO (nzxt-kraken-elite-360-rgb)
UPDATE products
SET short_description = 'ชุดน้ำปิด AIO 360mm พร้อมหน้าจอ IPS LCD 2.72 นิ้ว (640×640 60Hz), ปั๊ม NZXT Turbine และพัดลม F360 RGB Core',
    description = 'NZXT Kraken Elite 360 RGB (2024 Refresh) ชุดระบายความร้อนด้วยน้ำแบบ All-in-One ขนาด 360mm ที่มาพร้อมหน้าจอ IPS LCD ทรงกลมขนาด 2.72 นิ้ว ความละเอียด 640×640 พิกเซล ความสว่างสูงสุด 690 cd/m² รีเฟรชเรต 60Hz แสดงผลอุณหภูมิ ภาพนิ่ง หรือ GIF ผ่าน NZXT CAM ขับเคลื่อนด้วยปั๊ม NZXT Turbine ความเร็ว 1,200–2,800 RPM พร้อมหม้อน้ำอะลูมิเนียมและพัดลม RGB Core ประสิทธิภาพสูง รองรับ Intel LGA 1851/1700/1200 และ AMD AM5/AM4 รับประกัน 6 ปี',
    official_url = 'https://nzxt.com/en-intl/products/kraken-360-elite-rgb-1',
    rich_overview = '[{"title":"หน้าจอ IPS LCD 2.72 นิ้ว คมชัด 640×640 60Hz","subtitle":"Wide-Angle Display & NZXT CAM Customization","body":"แสดงข้อมูลอุณหภูมิ CPU/GPU แบบเรียลไทม์, รูปภาพ, GIF แบบเคลื่อนไหว หรือคอนเทนต์จาก YouTube และ Spotify ผ่านซอฟต์แวร์ NZXT CAM พร้อมวงแหวนไฟ RGB รอบฝาปั๊มที่ปรับมุมหมุนได้ทีละ 30 องศา","image_url":"/images/products/nzxt-kraken-elite-360-rgb/overview-1.webp","image_alt":"หน้าจอ IPS LCD บนบล็อกปั๊ม NZXT Kraken Elite 360 RGB"},{"title":"ปั๊ม NZXT Turbine พร้อมหม้อน้ำ 360mm และสายเดี่ยวติดตั้งง่าย","subtitle":"High-Flow Cooling & Clean Cable Routing","body":"ปั๊ม NZXT Turbine ออกแบบเฉพาะเพื่ออัตราการไหลและแรงดันสถิตสูง รองรับซีพียูรุ่นใหม่ทั้ง Intel LGA 1851 และ AMD AM5 พร้อมสายถัก 420 mm ทนทานต่อการระเหยของน้ำ","image_url":"/images/products/nzxt-kraken-elite-360-rgb/overview-2.webp","image_alt":"ภาพรวมระบบระบายความร้อน NZXT Kraken Elite 360 RGB"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-COOL-360AIO';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-360AIO');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/nzxt-kraken-elite-360-rgb/gallery-1.webp', 'NZXT Kraken Elite 360 RGB หน้าจอ LCD และหม้อน้ำ 360mm RGB มุมหลัก', TRUE, 1),
  ('/images/products/nzxt-kraken-elite-360-rgb/gallery-2.webp', 'NZXT Kraken Elite 360 RGB มุมมองด้านหน้าบล็อกปั๊มและพัดลม', FALSE, 2),
  ('/images/products/nzxt-kraken-elite-360-rgb/gallery-3.webp', 'NZXT Kraken Elite 360 RGB รายละเอียดวงแหวน RGB รอบหน้าจอ LCD', FALSE, 3),
  ('/images/products/nzxt-kraken-elite-360-rgb/gallery-4.webp', 'NZXT Kraken Elite 360 RGB มุมมองชุดหม้อน้ำและสายถัก', FALSE, 4),
  ('/images/products/nzxt-kraken-elite-360-rgb/gallery-5.webp', 'NZXT Kraken Elite 360 RGB เมื่อติดตั้งในเคสพร้อมไฟ RGB', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-COOL-360AIO';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-360AIO');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('cooler_type', 'ประเภทชุดระบายความร้อน', 'All-in-One Liquid Cooler (360mm)', 1),
  ('lcd_display', 'หน้าจอ LCD', '2.72" (69 mm) IPS LCD, 640 × 640 px, 60 Hz', 2),
  ('lcd_brightness', 'ความสว่างหน้าจอ', '690 cd/m² (16.7M Colors)', 3),
  ('pump_model', 'รุ่นปั๊ม', 'NZXT Turbine Pump', 4),
  ('pump_speed', 'ความเร็วรอบปั๊ม', '1,200 – 2,800 ± 300 RPM', 5),
  ('radiator_size', 'ขนาดหม้อน้ำ', '401 × 120 × 27 mm', 6),
  ('radiator_material', 'วัสดุหม้อน้ำ', 'Aluminum', 7),
  ('tube_length', 'ความยาวสายยาง', '420 mm (CIIR Rubber with PET Braided Sleeve)', 8),
  ('fans_included', 'พัดลมที่ให้มา', 'F360 RGB Core Fan (Fluid Dynamic Bearing, Zero RPM Mode)', 9),
  ('intel_socket', 'รองรับซ็อกเก็ต Intel', 'LGA 1851 / 1700 / 1200 / 115X', 10),
  ('amd_socket', 'รองรับซ็อกเก็ต AMD', 'AM5 / AM4', 11),
  ('software', 'ซอฟต์แวร์ควบคุม', 'NZXT CAM', 12),
  ('warranty', 'การรับประกันจากผู้ผลิต', '6 Years', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-COOL-360AIO';

-- LC-COOL-240AIO (arctic-liquid-freezer-iii-240)
UPDATE products
SET short_description = 'ชุดน้ำปิด AIO 240mm หม้อน้ำหนา 38mm พร้อมพัดลมระบาย VRM ในตัว, Contact Frame LGA1700/1851 และซิลิโคน MX-6',
    description = 'ARCTIC Liquid Freezer III 240 Black (ACFRE00134A) ชุดน้ำปิด 240mm ที่ขึ้นชื่อเรื่องความคุ้มค่าและประสิทธิภาพการระบายความร้อนระดับแถวหน้า มาพร้อมหม้อน้ำอะลูมิเนียมหนาพิเศษ 38mm จับคู่กับพัดลม P12 PWM จำนวน 2 ตัว (56.30 CFM / 2.20 mmH₂O), พัดลม VRM ในตัวบล็อกปั๊มช่วยลดอุณหภูมิภาคจ่ายไฟเมนบอร์ด, Contact Frame สำหรับ Intel LGA1700/1851 และซิลิโคน ARCTIC MX-6 ในกล่อง รับประกัน 6 ปี',
    official_url = 'https://www.arctic.de/en/Liquid-Freezer-III-240/ACFRE00134A',
    rich_overview = '[{"title":"Intel Contact Frame และ AMD Offset Mounting ในกล่อง","subtitle":"Optimized Pressure Distribution for Modern CPUs","body":"มาพร้อม Contact Frame สำหรับ Intel LGA1700/1851 ช่วยกระจายแรงกดอย่างสม่ำเสมอไม่ให้กระดองซีพียูแอ่นงอ และรองรับการติดตั้งแบบ Offset บน AMD AM5 เพื่อวางจุดศูนย์กลางบล็อกน้ำตรงกับชิปเซ็ตความร้อน","image_url":"/images/products/arctic-liquid-freezer-iii-240/overview-1.webp","image_alt":"Contact Frame สำหรับ Intel LGA1700 และ LGA1851 ของ ARCTIC Liquid Freezer III"},{"title":"จัดการสายเคเบิลในตัว พร้อมตัวเลือก All-in-One หรือแยก 3 ทาง","subtitle":"Integrated Cable Management","body":"สายพัดลมหม้อน้ำถูกซ่อนไว้ภายในปลอกถักอย่างเรียบร้อย เลือกเชื่อมต่อผ่านหัว 4-Pin PWM เส้นเดียวหรือใช้สายแยก 3 ทางเพื่อควบคุมปั๊ม พัดลม VRM และพัดลมหม้อน้ำแยกอิสระ","image_url":"/images/products/arctic-liquid-freezer-iii-240/overview-2.webp","image_alt":"ระบบซ่อนสายเคเบิลในปลอกถักของ ARCTIC Liquid Freezer III"},{"title":"พัดลม P12 PWM แรงดันลมสูง 2.20 mmH₂O","subtitle":"High Static Pressure for 38mm Thick Radiator","body":"พัดลมตระกูล P-Series ออกแบบมาให้รีดลมผ่านหม้อน้ำหนาพิเศษ 38mm ได้อย่างเงียบเชียบด้วยตลับลูกปืน Fluid Dynamic Bearing","image_url":"/images/products/arctic-liquid-freezer-iii-240/overview-3.webp","image_alt":"พัดลม ARCTIC P12 PWM แรงดันสถิตสูง"},{"title":"ผลทดสอบประสิทธิภาพการระบายความร้อนระดับแนวหน้า","subtitle":"Proven 240mm Thermal Performance","body":"หม้อน้ำหนา 38mm จุน้ำได้มากขึ้น ช่วยรองรับโหลดความร้อนต่อเนื่องจากซีพียู High-End ได้อย่างมีเสถียรภาพ","image_url":"/images/products/arctic-liquid-freezer-iii-240/overview-4.webp","image_alt":"กราฟประสิทธิภาพความร้อน ARCTIC Liquid Freezer III 240"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-COOL-240AIO';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-240AIO');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-1.webp', 'ARCTIC Liquid Freezer III 240 Black มุมหลักเห็นหม้อน้ำและบล็อกปั๊ม', TRUE, 1),
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-2.webp', 'ARCTIC Liquid Freezer III 240 Black พร้อมรางวัล European Hardware Awards', FALSE, 2),
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-3.webp', 'ARCTIC Liquid Freezer III 240 Black มุมด้านข้างแสดงความหนาหม้อน้ำ 38mm', FALSE, 3),
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-4.webp', 'ARCTIC Liquid Freezer III 240 Black รายละเอียดบล็อกปั๊มและสายถัก 450mm', FALSE, 4),
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-5.webp', 'ARCTIC Liquid Freezer III 240 Black หน้าสัมผัสทองแดง Micro Skived Fins', FALSE, 5),
  ('/images/products/arctic-liquid-freezer-iii-240/gallery-6.webp', 'ARCTIC Liquid Freezer III 240 Black มุมบนพัดลม P12 PWM และสายซ่อนในปลอกถัก', FALSE, 6)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-COOL-240AIO';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-240AIO');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('part_number', 'รหัสสินค้า (SKU ผู้ผลิต)', 'ACFRE00134A', 1),
  ('radiator_size', 'ขนาดหม้อน้ำ', '277 × 120 × 38 mm (Aluminum)', 2),
  ('pump_speed', 'ความเร็วรอบปั๊ม', '800 – 2,800 RPM (PWM Controlled)', 3),
  ('cold_plate', 'หน้าสัมผัสความร้อน', 'Copper, Micro Skived Fins', 4),
  ('vrm_fan', 'พัดลมระบาย VRM', '400 – 2,500 RPM (PWM Controlled)', 5),
  ('fans_included', 'พัดลมหม้อน้ำ', '2× ARCTIC P12 PWM (200 – 1,800 RPM)', 6),
  ('fan_airflow', 'ปริมาณลม (Airflow)', '56.30 CFM / 95.65 m³/h', 7),
  ('fan_pressure', 'แรงดันลม (Static Pressure)', '2.20 mmH₂O', 8),
  ('tube_length', 'ความยาวสายยาง', '450 mm (OD 12.4 mm / ID 6.0 mm)', 9),
  ('thermal_paste', 'ซิลิโคนที่แถมมา', 'ARCTIC MX-6 (0.8 g)', 10),
  ('intel_socket', 'รองรับซ็อกเก็ต Intel', 'LGA 1851 / 1700 (Includes Contact Frame)', 11),
  ('amd_socket', 'รองรับซ็อกเก็ต AMD', 'AM5 / AM4 (Offset Mounting)', 12),
  ('weight', 'น้ำหนักรวม', '1,490 g', 13),
  ('warranty', 'การรับประกันจากผู้ผลิต', '6 Years', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-COOL-240AIO';

-- LC-COOL-AG400-AIR (deepcool-ag400-plus-air-cooler)
UPDATE products
SET short_description = 'ซิงค์ลมทาวเวอร์เดี่ยวพร้อมพัดลมคู่ 120mm Push-Pull, ท่อนำความร้อน 4 เส้น รองรับ TDP 220W ไม่บังสล็อตแรม',
    description = 'DeepCool AG400 PLUS ชุดระบายความร้อนซีพียูแบบทาวเวอร์เดี่ยวที่มาพร้อมพัดลม 120mm PWM สองตัวในรูปแบบ Push-Pull ช่วยเพิ่มการไหลเวียนอากาศผ่านครีบระบายความร้อนอะลูมิเนียม Matrix Fin Stack ระบายความร้อนได้สูงสุดถึง 220W TDP ด้วยท่อนำความร้อนทองแดงขนาด 6mm จำนวน 4 เส้นแบบ Direct Touch ออกแบบให้สูงเพียง 150mm และไม่บังสล็อต RAM',
    official_url = 'https://www.deepcool.com/products/Cooling/cpuaircoolers/AG400-PLUS-Dual-Fan-CPU-Cooler/2023/17513.shtml',
    rich_overview = '[{"title":"ชุดขายึดโลหะติดตั้งง่าย รองรับ Intel & AMD รุ่นล่าสุด","subtitle":"All-Metal Mounting Bracket & Zero RAM Interference","body":"มาพร้อมชุดขาจับโลหะสำหรับทั้ง Intel LGA1851/1700/1200 และ AMD AM5/AM4 ติดตั้งได้โดยไม่ต้องถอดพัดลม พร้อมซิลิโคน DeepCool ในชุด","image_url":"/images/products/deepcool-ag400-plus-air-cooler/overview-1.webp","image_alt":"ชุดขาจับและอุปกรณ์ติดตั้งของ DeepCool AG400 PLUS"},{"title":"ดีไซน์กะทัดรัดสูง 150mm พร้อมระบบพัดลมคู่ Push-Pull","subtitle":"Balanced Bidirectional Heat Pipe Technology","body":"ท่อฮีตไปป์แบบ Balanced Bidirectional ทำงานเต็มประสิทธิภาพทั้งการติดตั้งแนวตั้งและแนวนอน ใส่ได้กับเคส mATX และ Mid-Tower แทบทุกรุ่น","image_url":"/images/products/deepcool-ag400-plus-air-cooler/overview-2.webp","image_alt":"กล่องบรรจุภัณฑ์อย่างเป็นทางการของ DeepCool AG400 PLUS"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-COOL-AG400-AIR';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-AG400-AIR');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/deepcool-ag400-plus-air-cooler/gallery-1.webp', 'DeepCool AG400 PLUS ซิงค์ลมทาวเวอร์เดี่ยวพัดลมคู่ มุมเฉียงด้านหน้า', TRUE, 1),
  ('/images/products/deepcool-ag400-plus-air-cooler/gallery-2.webp', 'DeepCool AG400 PLUS มุมมองพัดลม 120mm ด้านหน้าและคลิปยึด', FALSE, 2),
  ('/images/products/deepcool-ag400-plus-air-cooler/gallery-3.webp', 'DeepCool AG400 PLUS มุมด้านข้างแสดงระบบ Push-Pull พัดลม 2 ตัว', FALSE, 3),
  ('/images/products/deepcool-ag400-plus-air-cooler/gallery-4.webp', 'DeepCool AG400 PLUS ด้านบนแสดงท่อฮีตไปป์ 4 เส้นและโลโก้ DeepCool', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-COOL-AG400-AIR';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-AG400-AIR');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('tdp_rating', 'รองรับ TDP สูงสุด', '220 W', 1),
  ('dimensions', 'ขนาดตัวซิงค์รวมพัดลม', '125 × 107 × 150 mm (L × W × H)', 2),
  ('heatsink_dimensions', 'ขนาดฮีตซิงค์', '120 × 92 × 150 mm', 3),
  ('heatpipes', 'ท่อนำความร้อน (Heatpipes)', 'Ø6 mm × 4 pcs (Direct Touch)', 4),
  ('fans_included', 'พัดลมที่ให้มา', '2× 120 × 120 × 25 mm PWM (Push-Pull)', 5),
  ('fan_speed', 'ความเร็วรอบพัดลม', '500 – 2,000 RPM ± 10%', 6),
  ('fan_airflow', 'ปริมาณลม (Airflow)', '75.89 CFM', 7),
  ('fan_pressure', 'แรงดันลม (Air Pressure)', '2.53 mmAq', 8),
  ('fan_noise', 'ระดับเสียงรบกวน', '≤ 31.6 dB(A)', 9),
  ('fan_bearing', 'ประเภทลูกปืนพัดลม', 'Hydro Bearing', 10),
  ('intel_socket', 'รองรับซ็อกเก็ต Intel', 'LGA 1851 / 1700 / 1200 / 1151 / 1150 / 1155', 11),
  ('amd_socket', 'รองรับซ็อกเก็ต AMD', 'AM5 / AM4', 12),
  ('net_weight', 'น้ำหนักสุทธิ', '748 g', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-COOL-AG400-AIR';

-- LC-COOL-NHD15-AIR (noctua-nh-d15-dual-tower-air-cooler)
UPDATE products
SET short_description = 'ซิงค์ลม Dual-Tower ระดับตำนานจากออสเตรีย 6 ฮีตไปป์ พร้อมพัดลม NF-A15 PWM 140mm คู่ และซิลิโคน NT-H1',
    description = 'Noctua NH-D15 ชุดระบายความร้อนซีพียูแบบ Dual-Tower ระดับเรือธงจากออสเตรีย โดดเด่นด้วยโครงสร้างครีบอะลูมิเนียมแบบ 6 ฮีตไปป์เชื่อมบัดกรีและชุบนิกเกิล จับคู่กับพัดลม NF-A15 PWM ขนาด 140mm จำนวน 2 ตัว (SSO2 Bearing) ให้ประสิทธิภาพเทียบเท่าชุดน้ำปิดแต่เงียบสนิทและไร้จุดเสื่อมสภาพของปั๊ม พร้อมสาย Low-Noise Adaptor, ซิลิโคน NT-H1 และชุดยึด SecuFirm2 รับประกัน 6 ปี',
    official_url = 'https://noctua.at/en/nh-d15',
    rich_overview = '[{"title":"ดีไซน์ครีบเว้าหลบแรมสูง 64mm พร้อมระบบ SecuFirm2","subtitle":"High RAM Compatibility & Multi-Socket Mounting","body":"ครีบอะลูมิเนียมส่วนล่างถูกตัดเว้าเพื่อให้ใส่แรมซิงค์สูงได้ถึง 64mm ในโหมดพัดลมเดี่ยว และสามารถเลื่อนพัดลมตัวหน้าขึ้นได้ตามต้องการ พร้อมชุดยึด SecuFirm2 ที่แข็งแรงแม่นยำ","image_url":"/images/products/noctua-nh-d15-dual-tower-air-cooler/overview-1.webp","image_alt":"อุปกรณ์และชุดยึด SecuFirm2 ของ Noctua NH-D15"},{"title":"พัดลม NF-A15 PWM 140mm คู่ พร้อมตลับลูกปืน SSO2","subtitle":"Dual NF-A15 140mm Fans with Low-Noise Adaptors","body":"พัดลมเฟรมกลมขนาด 140mm ออกแบบให้สร้างแรงดันลมและปริมาณลมสูงสุดถึง 140.2 m³/h ด้วยเสียงรบกวนเพียง 24.6 dB(A) และลดลงเหลือ 19.2 dB(A) เมื่อต่อสาย L.N.A.","image_url":"/images/products/noctua-nh-d15-dual-tower-air-cooler/overview-2.webp","image_alt":"พัดลม Noctua NF-A15 PWM 140mm"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-COOL-NHD15-AIR';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-NHD15-AIR');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/noctua-nh-d15-dual-tower-air-cooler/gallery-1.webp', 'Noctua NH-D15 ซิงค์ลม Dual-Tower พร้อมพัดลม NF-A15 PWM คู่', TRUE, 1),
  ('/images/products/noctua-nh-d15-dual-tower-air-cooler/gallery-2.webp', 'Noctua NH-D15 มุมเฉียงด้านบนแสดงทาวเวอร์คู่และคลิปยึดพัดลม', FALSE, 2),
  ('/images/products/noctua-nh-d15-dual-tower-air-cooler/gallery-3.webp', 'Noctua NH-D15 มุมมองด้านข้างแสดงช่องเว้าหลบแรม 64mm', FALSE, 3),
  ('/images/products/noctua-nh-d15-dual-tower-air-cooler/gallery-4.webp', 'Noctua NH-D15 มุมมองด้านบนทาวเวอร์คู่และปลายฮีตไปป์ 6 คู่', FALSE, 4),
  ('/images/products/noctua-nh-d15-dual-tower-air-cooler/gallery-5.webp', 'Noctua NH-D15 อุปกรณ์ทั้งหมดในกล่อง SecuFirm2, NT-H1 และ L.N.A.', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-COOL-NHD15-AIR';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-COOL-NHD15-AIR');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('cooler_type', 'ประเภทชุดระบายความร้อน', 'Dual-Tower 6-Heatpipe Air Cooler', 1),
  ('material', 'วัสดุ', 'Copper (Base & Heat-pipes), Aluminium (Fins), Nickel Plated', 2),
  ('dimensions_with_fans', 'ขนาดรวมพัดลม', '165 × 150 × 161 mm (H × W × D)', 3),
  ('weight_with_fans', 'น้ำหนักรวมพัดลม', '1,320 g (1,000 g without fans)', 4),
  ('ram_clearance', 'ระยะหลบแรม (RAM Clearance)', '64 mm (Single-fan) / 32 mm (Dual-fan standard)', 5),
  ('fans_included', 'พัดลมที่ให้มา', '2× Noctua NF-A15 PWM (140 × 150 × 25 mm)', 6),
  ('fan_speed', 'ความเร็วรอบพัดลม', '300 – 1,500 RPM (1,200 RPM with L.N.A.)', 7),
  ('fan_airflow', 'ปริมาณลมสูงสุด', '140.2 m³/h (115.5 m³/h with L.N.A.)', 8),
  ('fan_noise', 'ระดับเสียงรบกวนสูงสุด', '24.6 dB(A) (19.2 dB(A) with L.N.A.)', 9),
  ('fan_bearing', 'ตลับลูกปืน', 'SSO2 (MTTF > 150,000 hours)', 10),
  ('thermal_paste', 'ซิลิโคนที่แถมมา', 'Noctua NT-H1', 11),
  ('intel_socket', 'รองรับซ็อกเก็ต Intel', 'LGA 1851 / 1700 / 1200 / 115x / 2066 / 2011', 12),
  ('amd_socket', 'รองรับซ็อกเก็ต AMD', 'AM5 / AM4', 13),
  ('warranty', 'การรับประกันจากผู้ผลิต', '6 Years', 14)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-COOL-NHD15-AIR';

-- LC-MON-OLED240 (lg-ultragear-27-oled-240hz)
UPDATE products
SET short_description = 'จอมอนิเตอร์เกมมิ่ง 27" QHD OLED 240Hz ตอบสนอง 0.03ms (GtG), True Black 400, DCI-P3 98.5% และ HDMI 2.1 คู่',
    description = 'LG UltraGear 27GS95QE-B จอมอนิเตอร์เกมมิ่ง OLED ขนาด 27 นิ้ว (พื้นที่แสดงผล 26.5") ความละเอียด QHD (2560×1440) รีเฟรชเรต 240Hz อัตราตอบสนองเร็วสุดขีด 0.03ms (GtG) ให้สีดำสนิทระดับ 1,500,000:1 รองรับ VESA DisplayHDR True Black 400 และขอบเขตสี DCI-P3 98.5% พร้อมพอร์ต HDMI 2.1 จำนวน 2 ช่อง, DisplayPort 1.4, รองรับ NVIDIA G-SYNC Compatible และ AMD FreeSync Premium Pro',
    official_url = 'https://www.lg.com/us/monitors/lg-27gs95qe-b-gaming-monitor',
    rich_overview = '[{"title":"OLED 240Hz และ 0.03ms GtG ตอบสนองไวระดับอีสปอร์ต","subtitle":"Ultra-Fast 240Hz OLED Gaming","body":"พาเนล Self-Lit OLED ที่เปลี่ยนสีแต่ละพิกเซลได้ใน 0.03ms (GtG) ลดอาการภาพเบลอและ Ghosting ในเกม FPS ความเร็วสูงอย่างชัดเจน","image_url":"/images/products/lg-ultragear-27-oled-240hz/overview-1.webp","image_alt":"ฟีเจอร์ OLED 240Hz 0.03ms บน LG UltraGear 27GS95QE-B"},{"title":"VESA DisplayHDR True Black 400 สีดำสนิท คอนทราสต์ 1.5M:1","subtitle":"True Black 400 & DCI-P3 98.5%","body":"ถ่ายทอดฉากมืดและแสงสว่างได้แม่นยำตามมาตรฐาน DisplayHDR True Black 400 พร้อมขอบเขตสี DCI-P3 98.5% ที่สดใสสมจริง","image_url":"/images/products/lg-ultragear-27-oled-240hz/overview-2.webp","image_alt":"มาตรฐาน DisplayHDR True Black 400 บน LG UltraGear 27GS95QE-B"},{"title":"รองรับทั้ง NVIDIA G-SYNC Compatible และ AMD FreeSync Premium Pro","subtitle":"Tear-Free Variable Refresh Rate","body":"ผ่านการรับรองอย่างเป็นทางการจากทั้ง NVIDIA และ AMD ช่วยให้เฟรมเรตลื่นไหลไร้ภาพฉีกขาดทั้งบน PC และเครื่องเกมคอนโซล","image_url":"/images/products/lg-ultragear-27-oled-240hz/overview-3.webp","image_alt":"การรองรับ G-SYNC Compatible และ FreeSync Premium Pro"},{"title":"เชื่อมต่อครบครันด้วย HDMI 2.1 คู่ และ DisplayPort 1.4","subtitle":"Next-Gen PC & Console Connectivity","body":"รองรับความละเอียด QHD 240Hz ผ่านทั้งพอร์ต HDMI 2.1 และ DisplayPort 1.4 พร้อมช่องหูฟัง 4-Pole ที่รองรับระบบเสียง DTS Headphone:X","image_url":"/images/products/lg-ultragear-27-oled-240hz/overview-4.webp","image_alt":"พอร์ต HDMI 2.1 และ DisplayPort 1.4 ของ LG UltraGear 27GS95QE-B"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-MON-OLED240';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MON-OLED240');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/lg-ultragear-27-oled-240hz/gallery-1.webp', 'LG UltraGear 27GS95QE-B หน้าตรงจอ OLED 27 นิ้ว ขอบบาง 4 ด้าน', TRUE, 1),
  ('/images/products/lg-ultragear-27-oled-240hz/gallery-2.webp', 'LG UltraGear 27GS95QE-B แสดงฟีเจอร์รีเฟรชเรต 240Hz และ 0.03ms GtG', FALSE, 2),
  ('/images/products/lg-ultragear-27-oled-240hz/gallery-3.webp', 'LG UltraGear 27GS95QE-B มุมเฉียงด้านหน้าและขาตั้งปรับระดับ', FALSE, 3),
  ('/images/products/lg-ultragear-27-oled-240hz/gallery-4.webp', 'LG UltraGear 27GS95QE-B ด้านหลังพร้อมไฟ Hexagon RGB และพอร์ตเชื่อมต่อ', FALSE, 4),
  ('/images/products/lg-ultragear-27-oled-240hz/gallery-5.webp', 'LG UltraGear 27GS95QE-B มุมด้านข้างแสดงความบางของพาเนล OLED', FALSE, 5)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-MON-OLED240';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MON-OLED240');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('panel_type', 'ประเภทพาเนล', 'OLED (Anti-Glare & Low Reflection)', 1),
  ('screen_size', 'ขนาดหน้าจอ', '27" (26.5" Diagonal)', 2),
  ('resolution', 'ความละเอียด', 'QHD (2560 × 1440), 16:9', 3),
  ('refresh_rate', 'อัตรารีเฟรช', '240 Hz', 4),
  ('response_time', 'เวลาตอบสนอง', '0.03 ms (GtG)', 5),
  ('brightness', 'ความสว่าง (Typ.)', '275 cd/m² (Peak HDR higher)', 6),
  ('contrast_ratio', 'อัตราส่วนคอนทราสต์', '1,500,000 : 1 (Typ.)', 7),
  ('color_gamut', 'ขอบเขตสี', 'DCI-P3 98.5% (Typ.), 1.07B Colors', 8),
  ('hdr_support', 'มาตรฐาน HDR', 'VESA DisplayHDR True Black 400, HDR10', 9),
  ('adaptive_sync', 'ซิงค์ภาพ', 'NVIDIA G-SYNC Compatible, AMD FreeSync Premium Pro', 10),
  ('connectivity', 'พอร์ตเชื่อมต่อ', '2× HDMI 2.1, 1× DisplayPort 1.4, USB 3.0 Hub (1 Up / 2 Down)', 11),
  ('audio_out', 'ช่องหูฟัง', '4-Pole Headphone Out (DTS Headphone:X)', 12),
  ('ergonomics', 'การปรับตั้งขาตั้ง', 'Height, Tilt, Swivel, Pivot (VESA 100×100 mm)', 13)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-MON-OLED240';

-- LC-GEAR-WOOTING (wooting-60he-magnetic-keyboard)
UPDATE products
SET short_description = 'คีย์บอร์ดเกมมิ่ง 60% สวิตช์แม่เหล็ก Lekker Linear60, Rapid Trigger และปรับระยะกด 0.1–4.0mm ได้อิสระทุกปุ่ม',
    description = 'Wooting 60HE+ คีย์บอร์ดเกมมิ่งขนาด 60% ที่เปลี่ยนมาตรฐานวงการอีสปอร์ตด้วยสวิตช์แม่เหล็ก Hall Effect (Lekker Linear60) แบบไร้หน้าสัมผัส รองรับฟีเจอร์ Rapid Trigger ตอบสนองการกดและปล่อยปุ่มทันทีโดยไม่ต้องรอ Reset Point ปรับระยะ Actuation ได้ละเอียด 0.1–4.0mm (ทีละ 0.1mm) พร้อมโหมด Tachyon 1ms, หน่วยความจำในตัว 8MB (4 โปรไฟล์), โฟมซับเสียง Poron + EPDM และรองรับเคสแต่ง 60% มาตรฐานทั่วไป',
    official_url = 'https://wooting.io/wooting-60he',
    rich_overview = '[{"title":"Rapid Trigger & ปรับ Actuation 0.1–4.0mm ผ่าน Wootility","subtitle":"Sub-Millimeter Precision & Detachable USB-C","body":"ปลดล็อกการหยุดตัวละคร (Counter-Strafe) ที่รวดเร็วกว่าสวิตช์แมคคานิคัลทั่วไป พร้อมสาย USB-C แบบถอดได้และตั้งค่าทุกอย่างบนเว็บเบราว์เซอร์ผ่าน Wootility โดยไม่ต้องลงโปรแกรมค้างเครื่อง","image_url":"/images/products/wooting-60he-magnetic-keyboard/overview-1.webp","image_alt":"สายเชื่อมต่อ USB-C แบบถอดได้ของ Wooting 60HE+"},{"title":"รองรับชุดแต่งและที่รองข้อมือมาตรฐาน 60%","subtitle":"Universal 60% Tray-Mount Compatibility","body":"โครงสร้างแบบ Universal 60% Tray-Mount สามารถอัปเกรดเคสอะลูมิเนียมหรือใช้งานร่วมกับที่รองข้อมือขนาด 60% ได้อย่างลงตัว","image_url":"/images/products/wooting-60he-magnetic-keyboard/overview-2.webp","image_alt":"ที่รองข้อมือสำหรับคีย์บอร์ด Wooting 60HE+"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-GEAR-WOOTING';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GEAR-WOOTING');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/wooting-60he-magnetic-keyboard/gallery-1.webp', 'Wooting 60HE+ คีย์บอร์ดเกมมิ่ง 60% สวิตช์แม่เหล็ก ไฟ Per-Key RGB', TRUE, 1),
  ('/images/products/wooting-60he-magnetic-keyboard/gallery-2.webp', 'Wooting 60HE+ เลย์เอาต์ ANSI (61 ปุ่ม) มุมมองด้านหน้า', FALSE, 2),
  ('/images/products/wooting-60he-magnetic-keyboard/gallery-3.webp', 'Wooting 60HE+ เลย์เอาต์ ISO (62 ปุ่ม) มุมมองด้านหน้า', FALSE, 3),
  ('/images/products/wooting-60he-magnetic-keyboard/gallery-4.webp', 'Wooting 60HE+ พร้อมสายคล้องด้านข้างและดีไซน์คอมแพกต์', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GEAR-WOOTING';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GEAR-WOOTING');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('form_factor', 'ขนาดเลย์เอาต์', '60% Compact (61 Keys ANSI / 62 Keys ISO)', 1),
  ('switches', 'สวิตช์', 'Lekker Linear60 (L60) Hall Effect Magnetic, Hot-Swappable', 2),
  ('actuation_range', 'ระยะการกด (Actuation)', '0.1 mm – 4.0 mm (0.1 mm precision)', 3),
  ('rapid_trigger', 'ฟีเจอร์ Rapid Trigger', 'Supported (Continuous Rapid Trigger)', 4),
  ('analog_input', 'รองรับ Analog Input', 'Full-range Analog Control per key', 5),
  ('polling_rate', 'อัตราการส่งข้อมูล', '1,000 Hz (1 ms with Tachyon Mode)', 6),
  ('switch_plate', 'เพลตยึดสวิตช์', 'SGCC Steel Plate', 7),
  ('dampening', 'วัสดุซับเสียง', 'Poron Sandwich Foam + EPDM Bottom Case Foam', 8),
  ('onboard_memory', 'หน่วยความจำในตัว', '8 MB (4 Onboard Profiles)', 9),
  ('connectivity', 'การเชื่อมต่อ', 'Detachable USB Type-C to Type-A (USB 2.0)', 10),
  ('dimensions', 'ขนาดและน้ำหนัก', '302 × 116 × 38 mm, ~605 g', 11),
  ('warranty', 'การรับประกันจากผู้ผลิต', '4 Years Limited (2 Years on LEDs)', 12)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-GEAR-WOOTING';

-- LC-ACC-PTM7950 (loopcore-thermal-kit-ptm7950-cable)
UPDATE products
SET short_description = 'ชุดอัปเกรดความร้อนและการจัดสาย LOOPCORE: แผ่น Phase Change Honeywell PTM7950 (8.5 W/m·K) + ชุดสายถัก PSU 18AWG',
    description = 'LOOPCORE Gear Thermal + Sleeved Kit ชุดอุปกรณ์เสริมระดับพรีเมียมสำหรับนักประกอบคอมพิวเตอร์ รวมแผ่นนำความร้อน Phase Change Honeywell PTM7950 ของแท้ (ค่าการนำความร้อน 8.5 W/m·K, ความหนา 0.25mm) ที่ไม่เกิดปัญหา Pump-Out เมื่อใช้ระยะยาว จับคู่กับชุดสายถักขยายเพาเวอร์ซัพพลาย (PSU Sleeved Extension Kit) ขนาด 18AWG พร้อมหวีจัดสายครบชุดเพื่อความสวยงามและเรียบร้อยภายในเคส',
    official_url = 'https://www.lttstore.com/products/ptm7950-phase-change-thermal-pad',
    rich_overview = '[{"title":"Honeywell PTM7950 แผ่น Phase Change 8.5 W/m·K ไม่แห้ง ไม่ Pump-Out","subtitle":"Long-Term Thermal Stability for CPU & GPU","body":"แผ่น PTM7950 อยู่ในรูปของแข็งที่อุณหภูมิห้องจึงตัดและวางลงบนกระดอง CPU หรือคอร์ GPU ได้สะอาดแม่นยำ และจะเปลี่ยนสถานะเป็นเจลความหนืดต่ำเมื่ออุณหภูมิสูงกว่า 45°C เพื่อแทรกซึมเต็มผิวสัมผัสโดยไม่ไหลเยิ้มหรือเสื่อมสภาพ","image_url":"/images/products/loopcore-thermal-kit-ptm7950-cable/overview-1.webp","image_alt":"การติดตั้งแผ่น Honeywell PTM7950 บนซีพียูซ็อกเก็ต AM5"},{"title":"ติดตั้งง่ายทั้งบน PC, โน้ตบุ๊ก และการ์ดจอ","subtitle":"Clean Application Without Messy Paste","body":"ไม่นำไฟฟ้า (2.1 × 10¹⁴ ohm·cm) ปลอดภัยต่ออุปกรณ์อิเล็กทรอนิกส์รอบข้าง จับคู่กับชุดสายถัก PSU เพื่อจบงานประกอบเครื่องให้ทั้งเย็นและสวยงามในชุดเดียว","image_url":"/images/products/loopcore-thermal-kit-ptm7950-cable/overview-2.webp","image_alt":"ตัวอย่างการใช้งานแผ่น Honeywell PTM7950 ในระบบระบายความร้อน"}]'::jsonb,
    updated_at = NOW()
WHERE sku = 'LC-ACC-PTM7950';

DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-ACC-PTM7950');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/products/loopcore-thermal-kit-ptm7950-cable/gallery-1.webp', 'แผ่นนำความร้อน Phase Change Honeywell PTM7950 พร้อมตารางสเปก', TRUE, 1),
  ('/images/products/loopcore-thermal-kit-ptm7950-cable/gallery-2.webp', 'ซองบรรจุภัณฑ์ Honeywell PTM7950 พร้อมคู่มือการติดตั้ง', FALSE, 2),
  ('/images/products/loopcore-thermal-kit-ptm7950-cable/gallery-3.webp', 'ชุดสายถักขยายเพาเวอร์ซัพพลาย (Sleeved PSU Extension Kit) พร้อมหวีจัดสาย', FALSE, 3)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-ACC-PTM7950';

DELETE FROM product_specs WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-ACC-PTM7950');
INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
SELECT p.id, v.spec_key, v.spec_label, v.spec_value, v.sort_order
FROM products p
CROSS JOIN (VALUES
  ('thermal_material', 'วัสดุนำความร้อน', 'Honeywell PTM7950 Phase Change Material (PCM)', 1),
  ('thermal_conductivity', 'ค่าการนำความร้อน', '8.5 W/m·K (ASTM D5470)', 2),
  ('thermal_impedance', 'ความต้านทานความร้อน', '< 0.04 °C·cm²/W', 3),
  ('phase_change_temp', 'อุณหภูมิเปลี่ยนสถานะ', '~45 °C', 4),
  ('pad_thickness', 'ความหนาแผ่น PTM7950', '0.25 mm (Bond Line < 20–50 µm)', 5),
  ('specific_gravity', 'ความถ่วงจำเพาะ', '2.8 g/cm³', 6),
  ('volume_resistivity', 'ความต้านทานไฟฟ้า', '2.1 × 10¹⁴ ohm·cm (Non-Conductive)', 7),
  ('cable_kit', 'ชุดสายถัก PSU ในกล่อง', '24-Pin ATX, 8-Pin EPS, Dual 8-Pin PCIe Sleeved Extensions', 8),
  ('cable_gauge', 'ขนาดสายไฟ', '18 AWG Copper with High-Density ModMesh Sleeve', 9),
  ('accessories_included', 'อุปกรณ์เสริม', 'Closed Cable Combs, Die Cleaning Wipes & Applicator', 10)
) AS v(spec_key, spec_label, spec_value, sort_order)
WHERE p.sku = 'LC-ACC-PTM7950';

-- Upgrade white-background studio hardware JPEGs to transparent WebP cutouts
UPDATE product_images SET url = '/images/hardware/cpu.webp' WHERE url = '/images/hardware/cpu.jpg';
UPDATE product_images SET url = '/images/hardware/gpu-used.webp' WHERE url = '/images/hardware/gpu-used.jpg';
UPDATE product_images SET url = '/images/hardware/ssd.webp' WHERE url = '/images/hardware/ssd.jpg';

COMMIT;

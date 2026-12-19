-- Migration 013: V3 Used & Clearance ESD Lab Multi-Angle Photos (38 images across 11 SKUs)
-- Idempotent migration generated from used-catalog-images.json

BEGIN;

-- LC-CPU-14700K-USED (intel-core-i7-14700k-certified)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-CPU-14700K-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/intel-core-i7-14700k-certified/angle-1.webp', 'ภาพมุมเฉียงซีพียู Intel Core i7-14700K เกรด A บนแผ่นรอง ESD', TRUE, 1),
  ('/images/hardware/used/intel-core-i7-14700k-certified/angle-2.webp', 'ภาพมุมตรงกระดองซีพียู Intel Core i7-14700K เกรด A', FALSE, 2),
  ('/images/hardware/used/intel-core-i7-14700k-certified/angle-3.webp', 'ภาพหน้าสัมผัสทองคำด้านใต้ซีพียู Intel Core i7-14700K', FALSE, 3)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-CPU-14700K-USED';

-- LC-GPU-3080-USED (rtx-3080-10gb-loop-certified-grade-a)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-3080-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/rtx-3080-10gb-loop-certified-grade-a/angle-1.webp', 'ภาพมุมเฉียงการ์ดจอ MSI GeForce RTX 3080 10GB เกรด A บนโต๊ะตรวจเช็ก', TRUE, 1),
  ('/images/hardware/used/rtx-3080-10gb-loop-certified-grade-a/angle-2.webp', 'ภาพมุมบนการ์ดจอ MSI GeForce RTX 3080 10GB เกรด A', FALSE, 2),
  ('/images/hardware/used/rtx-3080-10gb-loop-certified-grade-a/angle-3.webp', 'ภาพตรวจเช็กสภาพพัดลมและตัวการ์ด MSI GeForce RTX 3080 10GB', FALSE, 3),
  ('/images/hardware/used/rtx-3080-10gb-loop-certified-grade-a/angle-4.webp', 'ภาพโคลสอัปตรวจเช็กฮีตซิงก์และรายละเอียดการ์ดจอ RTX 3080', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GPU-3080-USED';

-- LC-GPU-6700XT-B (rx-6700-xt-12gb-certified-grade-b)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-6700XT-B');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/rx-6700-xt-12gb-certified-grade-b/angle-1.webp', 'ภาพมุมเฉียงการ์ดจอ Sapphire NITRO+ RX 6700 XT 12GB เกรด B', TRUE, 1),
  ('/images/hardware/used/rx-6700-xt-12gb-certified-grade-b/angle-2.webp', 'ภาพด้านข้างและระบบระบายความร้อนการ์ดจอ RX 6700 XT เกรด B', FALSE, 2),
  ('/images/hardware/used/rx-6700-xt-12gb-certified-grade-b/angle-3.webp', 'ภาพแผ่น Backplate และพอร์ตเชื่อมต่อด้านหลังการ์ดจอ RX 6700 XT', FALSE, 3),
  ('/images/hardware/used/rx-6700-xt-12gb-certified-grade-b/angle-4.webp', 'ภาพมาโครตรวจเช็กสภาพผิว Backplate การ์ดจอ RX 6700 XT เกรด B', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GPU-6700XT-B';

-- LC-GPU-3060-CLR (msi-rtx-3060-12gb-clearance)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-GPU-3060-CLR');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/msi-rtx-3060-12gb-clearance/angle-1.webp', 'ภาพหน้าตรงการ์ดจอ MSI GeForce RTX 3060 12GB Clearance', TRUE, 1),
  ('/images/hardware/used/msi-rtx-3060-12gb-clearance/angle-2.webp', 'ภาพมุมเฉียงการ์ดจอ MSI RTX 3060 12GB บนแผ่นรอง ESD', FALSE, 2),
  ('/images/hardware/used/msi-rtx-3060-12gb-clearance/angle-3.webp', 'ภาพแผ่น Backplate และพอร์ตเชื่อมต่อการ์ดจอ MSI RTX 3060 12GB', FALSE, 3),
  ('/images/hardware/used/msi-rtx-3060-12gb-clearance/angle-4.webp', 'ภาพตรวจเช็กสภาพร่องรอยการใช้งานจริงของการ์ดจอ Clearance', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-GPU-3060-CLR';

-- LC-MB-Z790-USED (asus-tuf-z790-plus-wifi-d4-certified)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MB-Z790-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/asus-tuf-z790-plus-wifi-d4-certified/angle-1.webp', 'ภาพมุมเฉียงเมนบอร์ด ASUS TUF GAMING Z790-PLUS WIFI D4 เกรด A', TRUE, 1),
  ('/images/hardware/used/asus-tuf-z790-plus-wifi-d4-certified/angle-2.webp', 'ภาพมุมตรงบนเมนบอร์ด ASUS TUF GAMING Z790-PLUS WIFI D4', FALSE, 2),
  ('/images/hardware/used/asus-tuf-z790-plus-wifi-d4-certified/angle-3.webp', 'ภาพมาโครตรวจเช็กขาสัญญาณซ็อกเก็ต LGA1700 เมนบอร์ด Z790', FALSE, 3),
  ('/images/hardware/used/asus-tuf-z790-plus-wifi-d4-certified/angle-4.webp', 'ภาพโคลสอัปพอร์ตเชื่อมต่อ Rear I/O เมนบอร์ด ASUS TUF Z790', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-MB-Z790-USED';

-- LC-RAM-DDR4-32G-USED (corsair-vengeance-rgb-pro-32gb-ddr4-certified)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-RAM-DDR4-32G-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/corsair-vengeance-rgb-pro-32gb-ddr4-certified/angle-1.webp', 'ภาพมุมเฉียงแรม Corsair Vengeance RGB PRO SL 32GB DDR4 เกรด A', TRUE, 1),
  ('/images/hardware/used/corsair-vengeance-rgb-pro-32gb-ddr4-certified/angle-2.webp', 'ภาพคู่แผงแรม Corsair Vengeance RGB PRO บนโต๊ะตรวจเช็ก ESD', FALSE, 2),
  ('/images/hardware/used/corsair-vengeance-rgb-pro-32gb-ddr4-certified/angle-3.webp', 'ภาพมุมบนแถบไฟ RGB แรม Corsair Vengeance RGB PRO', FALSE, 3),
  ('/images/hardware/used/corsair-vengeance-rgb-pro-32gb-ddr4-certified/angle-4.webp', 'ภาพมาโครตรวจเช็กหน้าสัมผัสทองคำแผงแรม Corsair DDR4', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-RAM-DDR4-32G-USED';

-- LC-SSD-SN850X-1TB-USED (wd-black-sn850x-1tb-certified)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-SSD-SN850X-1TB-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/wd-black-sn850x-1tb-certified/angle-1.webp', 'ภาพมุมเฉียง SSD WD_BLACK SN850X 1TB NVMe เกรด A บนแผ่นรอง ESD', TRUE, 1),
  ('/images/hardware/used/wd-black-sn850x-1tb-certified/angle-2.webp', 'ภาพด้านหลังแผ่น PCB สีดำของ SSD WD_BLACK SN850X 1TB', FALSE, 2)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-SSD-SN850X-1TB-USED';

-- LC-SSD-980-C (samsung-980-500gb-certified-grade-c)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-SSD-980-C');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/samsung-980-500gb-certified-grade-c/angle-1.webp', 'ภาพมุมเฉียง SSD Samsung 980 500GB NVMe เกรด C แสดงสภาพฉลากใช้งานจริง', TRUE, 1),
  ('/images/hardware/used/samsung-980-500gb-certified-grade-c/angle-2.webp', 'ภาพมาโครแสดงรอยคราบบนฉลากและขาพินทองคำของ Samsung 980 เกรด C', FALSE, 2)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-SSD-980-C';

-- LC-MON-DELL-USED (dell-ultrasharp-27-4k-certified-grade-a)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-MON-DELL-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/dell-ultrasharp-27-4k-certified-grade-a/angle-1.webp', 'ภาพมุมเฉียงหน้าจอมอนิเตอร์ Dell UltraSharp 27 4K เกรด A', TRUE, 1),
  ('/images/hardware/used/dell-ultrasharp-27-4k-certified-grade-a/angle-2.webp', 'ภาพโคลสอัปตรวจเช็กขอบจอและพื้นผิวพาเนล Dell UltraSharp 27 4K', FALSE, 2),
  ('/images/hardware/used/dell-ultrasharp-27-4k-certified-grade-a/angle-3.webp', 'ภาพด้านหลังตัวเครื่องและพอร์ตเชื่อมต่อ Dell UltraSharp 27 4K', FALSE, 3)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-MON-DELL-USED';

-- LC-NB-G16-USED (asus-rog-zephyrus-g16-rtx4070-certified)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-NB-G16-USED');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/asus-rog-zephyrus-g16-rtx4070-certified/angle-1.webp', 'ภาพมุมเฉียงโน้ตบุ๊ก ASUS ROG Zephyrus G16 RTX 4070 เกรด A', TRUE, 1),
  ('/images/hardware/used/asus-rog-zephyrus-g16-rtx4070-certified/angle-2.webp', 'ภาพมุมบนชุดคีย์บอร์ดและทัชแพด ASUS ROG Zephyrus G16', FALSE, 2),
  ('/images/hardware/used/asus-rog-zephyrus-g16-rtx4070-certified/angle-3.webp', 'ภาพพอร์ตเชื่อมต่อด้านข้างเครื่อง ASUS ROG Zephyrus G16', FALSE, 3),
  ('/images/hardware/used/asus-rog-zephyrus-g16-rtx4070-certified/angle-4.webp', 'ภาพฝาหลังพร้อมแถบไฟ Slash Lighting เมื่อปิดเครื่อง ROG Zephyrus G16', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-NB-G16-USED';

-- LC-PC-CERT-3070 (loopcore-eco-rig-rtx3070-certified-grade-b)
DELETE FROM product_images WHERE product_id = (SELECT id FROM products WHERE sku = 'LC-PC-CERT-3070');
INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order, is_defect_photo)
SELECT p.id, v.url, v.alt_text, v.is_primary, FALSE, v.sort_order, FALSE
FROM products p
CROSS JOIN (VALUES
  ('/images/hardware/used/loopcore-eco-rig-rtx3070-certified-grade-b/angle-1.webp', 'ภาพมุมเฉียงพีซีประกอบ LOOPCORE Eco Rig RTX 3070 เกรด B', TRUE, 1),
  ('/images/hardware/used/loopcore-eco-rig-rtx3070-certified-grade-b/angle-2.webp', 'ภาพมุมด้านข้างเคสกระจกนิรภัยพีซี LOOPCORE Eco Rig RTX 3070', FALSE, 2),
  ('/images/hardware/used/loopcore-eco-rig-rtx3070-certified-grade-b/angle-3.webp', 'ภาพภายในตัวเครื่องแสดงการจัดเก็บสายไฟและชุดระบายความร้อน', FALSE, 3),
  ('/images/hardware/used/loopcore-eco-rig-rtx3070-certified-grade-b/angle-4.webp', 'ภาพพอร์ตเชื่อมต่อด้านหลังเคสพีซี LOOPCORE Eco Rig RTX 3070', FALSE, 4)
) AS v(url, alt_text, is_primary, sort_order)
WHERE p.sku = 'LC-PC-CERT-3070';

COMMIT;

-- Phase 5B: Replace placeholder .svg product photos with real studio .jpg photos
BEGIN;

-- 1. Direct category/hardware .svg -> .jpg mappings
UPDATE product_images SET url = '/images/hardware/case.jpg' WHERE url = '/images/hardware/case.svg';
UPDATE product_images SET url = '/images/hardware/cooling.jpg' WHERE url = '/images/hardware/cooling.svg';
UPDATE product_images SET url = '/images/hardware/cpu.jpg' WHERE url = '/images/hardware/cpu.svg';
UPDATE product_images SET url = '/images/hardware/gaming-gear.jpg' WHERE url = '/images/hardware/gaming-gear.svg';
UPDATE product_images SET url = '/images/hardware/monitor.jpg' WHERE url = '/images/hardware/monitor.svg';
UPDATE product_images SET url = '/images/hardware/notebook.jpg' WHERE url = '/images/hardware/notebook.svg';
UPDATE product_images SET url = '/images/hardware/psu.jpg' WHERE url = '/images/hardware/psu.svg';
UPDATE product_images SET url = '/images/hardware/ram.jpg' WHERE url = '/images/hardware/ram.svg';
UPDATE product_images SET url = '/images/hardware/ssd.jpg' WHERE url = '/images/hardware/ssd.svg';

-- 2. repair-lab.svg -> defect-closeup.jpg for angle 2 on used_certified/clearance, repair-lab.jpg otherwise
UPDATE product_images pi
SET url = '/images/hardware/defect-closeup.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND pi.url = '/images/hardware/repair-lab.svg'
  AND pi.sort_order = 2
  AND p.condition_type IN ('used_certified', 'clearance');

UPDATE product_images
SET url = '/images/hardware/repair-lab.jpg'
WHERE url = '/images/hardware/repair-lab.svg';

-- 3. certified-rig.svg -> SKU/angle-specific real photos
UPDATE product_images pi
SET url = '/images/hardware/certified-rig.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND pi.url = '/images/hardware/certified-rig.svg'
  AND p.sku = 'LC-PC-CERT-3070'
  AND pi.sort_order = 1;

UPDATE product_images pi
SET url = '/images/hardware/gpu-used.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND pi.url = '/images/hardware/certified-rig.svg'
  AND p.sku = 'LC-GPU-3060-CLR'
  AND pi.sort_order = 1;

UPDATE product_images pi
SET url = '/images/hardware/ssd.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND pi.url = '/images/hardware/certified-rig.svg'
  AND p.sku = 'LC-SSD-980-C'
  AND pi.sort_order = 1;

UPDATE product_images
SET url = '/images/hardware/repair-lab.jpg'
WHERE url = '/images/hardware/certified-rig.svg'
  AND sort_order = 4;

UPDATE product_images
SET url = '/images/hardware/certified-rig.jpg'
WHERE url = '/images/hardware/certified-rig.svg';

-- 4. Upgrade used GPUs (LC-GPU-3080-USED and LC-GPU-6700XT-B) to real used GPU + close-up inspection photos
UPDATE product_images pi
SET url = '/images/hardware/gpu-used.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND p.sku IN ('LC-GPU-3080-USED', 'LC-GPU-6700XT-B')
  AND pi.sort_order = 1;

UPDATE product_images pi
SET url = '/images/hardware/defect-closeup.jpg'
FROM products p
WHERE pi.product_id = p.id
  AND p.sku IN ('LC-GPU-3080-USED', 'LC-GPU-6700XT-B')
  AND pi.sort_order = 2;

COMMIT;

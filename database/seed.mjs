import crypto from "node:crypto";
import { Pool } from "pg";

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://loopcore:loopcore_dev_pass@localhost:5432/loopcore",
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existingProducts = await client.query(
      "SELECT COUNT(*)::int AS cnt FROM products"
    );
    if (existingProducts.rows[0].cnt > 0) {
      console.log("Database already seeded. Skipping duplicate seed.");
      await client.query("COMMIT");
      return;
    }

    // 1. ROLES
    const rolesData = [
      ["super_admin", "Super Admin", "ผู้ดูแลระบบสูงสุด", "Full unrestricted control over all systems, security, and settings"],
      ["admin", "Admin", "ผู้จัดการร้าน", "Manage store catalog, orders, trade-ins, repairs, promotions, CMS, and reports"],
      ["sales", "Sales", "ฝ่ายขายและคำสั่งซื้อ", "Verify payments, manage customer orders, shipments, and trade-in quotes"],
      ["technician", "Technician", "ช่างเทคนิคซ่อมและประกอบ", "Manage PC service bookings, repairs, diagnostics, and hardware testing"],
      ["warehouse", "Warehouse", "ฝ่ายคลังสินค้า", "Manage stock intake, serial numbers, stock adjustments, and LOOP Certified inventory"],
      ["customer", "Customer", "ลูกค้าสมาชิก", "Browse storefront, build PCs, trade-in hardware, book repairs, and track orders"],
    ];
    const roleIds = {};
    for (const [code, name, nameTh, desc] of rolesData) {
      const res = await client.query(
        `INSERT INTO roles (code, name, name_th, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [code, name, nameTh, desc]
      );
      roleIds[code] = res.rows[0].id;
    }

    // 2. PERMISSIONS
    const permsData = [
      ["dashboard.view", "View Admin Dashboard", "dashboard"],
      ["products.manage", "Manage Products & Certified Specs", "products"],
      ["inventory.manage", "Manage Inventory & Serials", "inventory"],
      ["orders.manage", "Manage Orders & Verify Payments", "orders"],
      ["payments.verify", "Verify Payment Slips", "orders"],
      ["trade_ins.manage", "Appraise & Approve Trade-ins", "trade_ins"],
      ["kyc.view", "View Trade-in KYC Documents", "trade_ins"],
      ["kyc.reveal", "Reveal Full Trade-in KYC National ID", "trade_ins"],
      ["repairs.manage", "Manage Repair Jobs & Statuses", "repairs"],
      ["customers.manage", "Manage Customers & Loyalty", "customers"],
      ["promotions.manage", "Manage Promotions & Coupons", "promotions"],
      ["cms.manage", "Manage Website CMS Content", "cms"],
      ["reports.view", "View Financial & Operational Reports", "reports"],
      ["settings.manage", "Manage Store Settings & Backups", "settings"],
      ["users.manage", "Manage Staff Roles & Permissions", "users"],
      ["audit.view", "View System Audit Logs", "audit"],
    ];
    const permIds = {};
    for (const [code, name, mod] of permsData) {
      const res = await client.query(
        `INSERT INTO permissions (code, name, module)
         VALUES ($1, $2, $3)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [code, name, mod]
      );
      permIds[code] = res.rows[0].id;
    }

    const rolePermMatrix = {
      super_admin: Object.keys(permIds),
      admin: [
        "dashboard.view",
        "products.manage",
        "inventory.manage",
        "orders.manage",
        "payments.verify",
        "trade_ins.manage",
        "kyc.view",
        "kyc.reveal",
        "repairs.manage",
        "customers.manage",
        "promotions.manage",
        "cms.manage",
        "reports.view",
        "audit.view",
      ],
      sales: [
        "dashboard.view",
        "orders.manage",
        "payments.verify",
        "customers.manage",
        "trade_ins.manage",
        "kyc.view",
        "promotions.manage",
      ],
      technician: ["dashboard.view", "repairs.manage", "trade_ins.manage", "products.manage"],
      warehouse: ["dashboard.view", "inventory.manage", "products.manage", "orders.manage"],
      customer: [],
    };
    for (const [roleCode, perms] of Object.entries(rolePermMatrix)) {
      for (const permCode of perms) {
        await client.query(
          `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [roleIds[roleCode], permIds[permCode]]
        );
      }
    }

    // 3. USERS & CUSTOMERS
    const defaultPassHash = hashPassword("Loop@2026!");
    const usersSeed = [
      { email: "superadmin@loopcore.th", name: "ธนกฤต วงศ์เทคโน (Super Admin)", phone: "081-900-0001", role: "super_admin" },
      { email: "admin@loopcore.th", name: "นภัสวรรณ ศิริวัฒน์ (Admin)", phone: "081-900-0002", role: "admin" },
      { email: "sales@loopcore.th", name: "ปิยะพงษ์ ใจดี (Sales)", phone: "081-900-0003", role: "sales" },
      { email: "tech@loopcore.th", name: "วรากร ช่างคอม (Lead Tech)", phone: "081-900-0004", role: "technician" },
      { email: "warehouse@loopcore.th", name: "กิตติศักดิ์ คลังสินค้า (Warehouse)", phone: "081-900-0005", role: "warehouse" },
      { email: "member@loopcore.th", name: "อรรถพล เกมเมอร์", phone: "089-555-1234", role: "customer", memberCode: "LC-M0001", tier: "Gold", points: 1450, credit: 3500, spent: 48900 },
      { email: "kanya@example.com", name: "กัญญา รัตนากร", phone: "086-444-8899", role: "customer", memberCode: "LC-M0002", tier: "Platinum", points: 3200, credit: 5000, spent: 112400 },
      { email: "narong@example.com", name: "ณรงค์ฤทธิ์ พัฒนา", phone: "082-333-7711", role: "customer", memberCode: "LC-M0003", tier: "Silver", points: 620, credit: 0, spent: 22900 },
    ];

    const userIds = {};
    const customerIds = {};
    for (const u of usersSeed) {
      const res = await client.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [u.email, defaultPassHash, u.name, u.phone, roleIds[u.role]]
      );
      userIds[u.email] = res.rows[0].id;
      if (u.role === "customer") {
        const custRes = await client.query(
          `INSERT INTO customers (user_id, member_code, tier, points, trade_in_credit, total_spent, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id`,
          [
            res.rows[0].id,
            u.memberCode,
            u.tier,
            u.points,
            u.credit,
            u.spent,
            "ลูกค้าประจำสายอัปเกรด สนใจสินค้า High-end & LOOP Certified",
          ]
        );
        customerIds[u.email] = custRes.rows[0].id;
      }
    }

    await client.query(
      `INSERT INTO addresses (customer_id, label, recipient_name, phone, address_line, subdistrict, district, province, postal_code, is_default)
       VALUES
       ($1, 'บ้าน (Home)', 'อรรถพล เกมเมอร์', '089-555-1234', '88/24 หมู่บ้านเดอะลูป ซอยรัชดา 32', 'จันทรเกษม', 'จตุจักร', 'กรุงเทพมหานคร', '10900', TRUE),
       ($1, 'ออฟฟิศ (Office)', 'อรรถพล เกมเมอร์', '089-555-1234', 'อาคาร Cyber Tower ชั้น 14 ถนนพระราม 9', 'ห้วยขวาง', 'ห้วยขวาง', 'กรุงเทพมหานคร', '10310', FALSE)`,
      [customerIds["member@loopcore.th"]]
    );

    // 4. CATEGORIES
    const categoriesSeed = [
      ["cpu", "CPU", "ซีพียู (CPU)", "Cpu", 1],
      ["gpu", "GPU", "การ์ดจอ (GPU)", "MonitorPlay", 2],
      ["ram", "RAM", "แรม (RAM)", "MemoryStick", 3],
      ["mainboard", "Mainboard", "เมนบอร์ด (Mainboard)", "CircuitBoard", 4],
      ["ssd-hdd", "SSD / HDD", "พื้นที่เก็บข้อมูล (SSD / HDD)", "HardDrive", 5],
      ["psu", "PSU", "พาวเวอร์ซัพพลาย (PSU)", "Zap", 6],
      ["computer-case", "Computer Case", "เคสคอมพิวเตอร์ (Case)", "Box", 7],
      ["cooling", "Cooling", "ชุดระบายความร้อน (Cooling)", "Fan", 8],
      ["monitor", "Monitor", "จอมอนิเตอร์ (Monitor)", "Monitor", 9],
      ["gaming-gear", "Gaming Gear", "เกมมิ่งเกียร์ (Gaming Gear)", "Gamepad2", 10],
      ["notebook", "Notebook", "โน้ตบุ๊ก (Notebook)", "Laptop", 11],
      ["gaming-pc", "Gaming PC", "คอมประกอบสำเร็จ (Gaming PC)", "PcCase", 12],
      ["accessories", "Accessories", "อุปกรณ์เสริม (Accessories)", "Cable", 13],
    ];
    const catIds = {};
    for (const [slug, name, nameTh, icon, sortOrder] of categoriesSeed) {
      const res = await client.query(
        `INSERT INTO categories (slug, name, name_th, icon, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [slug, name, nameTh, icon, sortOrder]
      );
      catIds[slug] = res.rows[0].id;
    }

    // 5. PRODUCTS
    const productsSeed = [
      {
        cat: "cpu",
        sku: "LC-CPU-9800X3D",
        slug: "amd-ryzen-7-9800x3d",
        name: "AMD Ryzen 7 9800X3D 8-Core 3D V-Cache",
        name_th: "AMD Ryzen 7 9800X3D (8C/16T) 3D V-Cache ประกันศูนย์ 3 ปี",
        brand: "AMD",
        model: "Ryzen 7 9800X3D",
        short_desc: "สุดยอด CPU สายเกมมิ่ง 3D V-Cache Gen ล่าสุด บนซ็อกเก็ต AM5",
        desc: "ชิปประมวลผลระดับเรือธงสำหรับเกมเมอร์และครีเอเตอร์ มาพร้อมเทคโนโลยี 2nd Gen AMD 3D V-Cache 96MB L3 Cache รองรับ DDR5 และ PCIe 5.0",
        condition_type: "new",
        condition_grade: null,
        cost_price: 15800,
        sale_price: 18490,
        compare_at_price: 19900,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        official_url: "https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9800x3d.html",
        rich_overview: [
          {
            icon: "Layers",
            metric: "96 MB L3",
            title: "2nd Gen AMD 3D V-Cache",
            subtitle: "จัดวางแคช L3 ใต้ CCD ลดความร้อนสะสม",
            body: "สถาปัตยกรรม 3D V-Cache รุ่นที่ 2 ย้ายชั้นแคชไปไว้ใต้แกนประมวลผล Zen 5 ทำให้ระบายความร้อนดีขึ้นและดันคล็อกได้สูงถึง 5.2 GHz",
          },
          {
            icon: "Cpu",
            metric: "8C / 16T",
            title: "สถาปัตยกรรม Zen 5 ขนาด 4nm",
            subtitle: "ปลดล็อกการโอเวอร์คล็อกเต็มรูปแบบ",
            body: "รองรับ PBO, Curve Optimizer และชุดคำสั่ง AVX-512 มอบเฟรมเรตขั้นต่ำ (1% Low) ที่นิ่งเหนือกว่าสำหรับการแข่งขันอีสปอร์ต",
          },
          {
            icon: "Zap",
            metric: "AM5 / DDR5",
            title: "แพลตฟอร์มอัปเกรดระยะยาว",
            subtitle: "PCIe 5.0 และ AMD EXPO พร้อมใช้งาน",
            body: "รองรับแรม DDR5 ความเร็วสูงและช่องทาง PCIe 5.0 เต็มแบนด์วิดท์บนเมนบอร์ดชิปเซ็ต B650 / X670 / X870 / X870E",
          },
        ],
        pc_builder_role: "cpu",
        compat: { socket: "AM5", supported_memory: ["DDR5"], tdp_watts: 120 },
        featured: true,
        new_arrival: true,
        best_seller: true,
        popularity: 98,
        stock: 14,
        img: "/images/hardware/cpu.jpg",
        specs: [
          ["Socket", "AM5"],
          ["Cores / Threads", "8 Cores / 16 Threads"],
          ["Boost Clock", "Up to 5.2 GHz"],
          ["L3 Cache", "96 MB 3D V-Cache"],
          ["TDP", "120W"],
        ],
      },
      {
        cat: "cpu",
        sku: "LC-CPU-14700K-USED",
        slug: "intel-core-i7-14700k-certified",
        name: "Intel Core i7-14700K (LOOP Certified Grade A)",
        name_th: "Intel Core i7-14700K มือสองสภาพนางฟ้า เกรด A (LOOP Certified)",
        brand: "Intel",
        model: "Core i7-14700K",
        short_desc: "20 Cores (8P+12E) ผ่านการเทส Prime95 & Cinebench 100% เสถียร",
        desc: "CPU มือสองคัดสภาพเกรด A ผ่านการทดสอบโหลดเต็ม 100% เป็นเวลา 2 ชั่วโมง พร้อมเทส Memory Controller เรียบร้อย",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 9200,
        sale_price: 11490,
        compare_at_price: 15900,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 97,
        inspection_summary: "ผ่านการทดสอบ 32 จุดโดยช่าง LOOPCORE ไม่มีรอยไหม้ หน้าสัมผัสทองคำสมบูรณ์",
        test_results: { cinebench_r23: "34,820 pts", stress_temp_max: "78°C", prime95_2h: "PASSED", cosmetic_grade: "Grade A (97/100)" },
        pc_builder_role: "cpu",
        compat: { socket: "LGA1700", supported_memory: ["DDR4", "DDR5"], tdp_watts: 185 },
        featured: true,
        new_arrival: false,
        best_seller: true,
        popularity: 92,
        stock: 5,
        img: "/images/hardware/cpu.jpg",
        specs: [
          ["Socket", "LGA1700"],
          ["Cores / Threads", "20 Cores / 28 Threads"],
          ["Boost Clock", "Up to 5.6 GHz"],
          ["Memory Support", "DDR5 / DDR4"],
          ["Warranty", "LOOP Certified 90 วัน"],
        ],
      },
      {
        cat: "cpu",
        sku: "LC-CPU-7500F",
        slug: "amd-ryzen-5-7500f",
        name: "AMD Ryzen 5 7500F 6-Core AM5",
        name_th: "AMD Ryzen 5 7500F (6C/12T) AM5 สุดคุ้มสายประกอบ",
        brand: "AMD",
        model: "Ryzen 5 7500F",
        short_desc: "CPU สุดคุ้มสำหรับแพลตฟอร์ม AM5 + DDR5",
        desc: "ตัวคุ้มแห่งยุคสำหรับสายเกมมิ่งงบ 25,000 - 35,000 บาท รองรับการอัปเกรดในอนาคตยาวนานบนซ็อกเก็ต AM5",
        condition_type: "new",
        condition_grade: null,
        cost_price: 4900,
        sale_price: 5890,
        compare_at_price: 6490,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "cpu",
        compat: { socket: "AM5", supported_memory: ["DDR5"], tdp_watts: 65 },
        featured: false,
        new_arrival: true,
        best_seller: true,
        popularity: 90,
        stock: 20,
        img: "/images/hardware/cpu.jpg",
        specs: [
          ["Socket", "AM5"],
          ["Cores / Threads", "6 Cores / 12 Threads"],
          ["Boost Clock", "5.0 GHz"],
          ["TDP", "65W"],
        ],
      },
      {
        cat: "gpu",
        sku: "LC-GPU-4080S",
        slug: "nvidia-rtx-4080-super-rog-strix",
        name: "GeForce RTX 4080 SUPER 16GB GDDR6X",
        name_th: "GeForce RTX 4080 SUPER 16GB GDDR6X OC Edition (ของใหม่)",
        brand: "ASUS ROG",
        model: "RTX 4080 SUPER",
        short_desc: "เล่นเกม 4K Ultra Ray Tracing + DLSS 3.5 ลื่นไหลสุดขีด",
        desc: "การ์ดจอระดับ Hi-End สถาปัตยกรรม Ada Lovelace พร้อมชุดระบายความร้อน 3 พัดลม Axial-Tech",
        condition_type: "new",
        condition_grade: null,
        cost_price: 34500,
        sale_price: 39900,
        compare_at_price: 43900,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {
          time_spy: 28450,
          max_temp_c: 63,
          burn_in_hours: 24,
          passed: true,
          benchmarks: {
            timeSpyScore: 28450,
            peakTempC: 63,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน Stress Test 24 ชม. (99.4%)",
            testBenchNoteTh: "ทดสอบบนแท่นทดสอบ LOOPCORE Lab (Ryzen 7 9800X3D, DDR5-6000 CL30, ห้องปรับอากาศ 24°C) — ผลลัพธ์จริงอาจต่างตามไดรเวอร์และการตั้งค่าเกม",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 162, fps1440p: 124, preset: "High / Ultra (DLSS Q)" },
              { game: "Valorant", fps1080p: 520, fps1440p: 465, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 128, fps1440p: 96, preset: "Very High (DLSS Q)" },
              { game: "Apex Legends", fps1080p: 295, fps1440p: 248, preset: "High" },
              { game: "CS2", fps1080p: 440, fps1440p: 360, preset: "High Competitive" },
            ],
          },
        },
        official_url: "https://rog.asus.com/graphics-cards/rog-strix/rog-strix-rtx4080s-o16g-gaming/",
        rich_overview: [
          {
            icon: "Wind",
            metric: "3x Axial-tech",
            title: "พัดลม Axial-tech ลูกปืนคู่",
            subtitle: "เพิ่มแรงลม 23% พร้อมโหมดหยุดหมุนเมื่อโหลดต่ำ",
            body: "พัดลมกลางหมุนสวนทางเพื่อลดแรงต้านอากาศผ่านครีบฮีตซิงก์ 3.5 สล็อต ทำงานเงียบและเสถียรต่อเนื่องตลอดเกมหนัก",
          },
          {
            icon: "Thermometer",
            metric: "63°C Peak",
            title: "Vapor Chamber & เฟรม Die-Cast",
            subtitle: "โครงสร้างโลหะหล่อแข็งแรงกันการ์ดแอ่นตัว",
            body: "แผ่น Vapor Chamber กัดขึ้นรูปสัมผัสหน้า GPU โดยตรง ร่วมกับ Backplate ที่มีช่องเปิดระบายลมร้อนขนาดใหญ่ด้านท้าย",
          },
          {
            icon: "Gauge",
            metric: "16GB GDDR6X",
            title: "Ada Lovelace & 865 AI TOPS",
            subtitle: "พร้อม DLSS 3.5 Frame Generation และ Dual BIOS",
            body: "10,240 CUDA Cores รองรับทั้งเกม 4K Ray Tracing งานเรนเดอร์ 3D และ Local AI พร้อมสวิตช์สลับโหมด Performance / Quiet",
          },
        ],
        pc_builder_role: "gpu",
        compat: { tdp_watts: 320, length_mm: 336 },
        featured: true,
        new_arrival: true,
        best_seller: true,
        popularity: 96,
        stock: 7,
        img: "/images/gpu-rtx.jpg",
        specs: [
          ["VRAM", "16GB GDDR6X"],
          ["Power Draw (TBP)", "320W"],
          ["Length", "336 mm"],
          ["Outputs", "2x HDMI 2.1a, 3x DisplayPort 1.4a"],
        ],
      },
      {
        cat: "gpu",
        sku: "LC-GPU-3080-USED",
        slug: "rtx-3080-10gb-loop-certified-grade-a",
        name: "NVIDIA GeForce RTX 3080 10GB (LOOP Certified Grade A)",
        name_th: "RTX 3080 10GB GDDR6X มือสอง เกรด A เปลี่ยนซิลิโคนใหม่แล้ว",
        brand: "MSI",
        model: "Gaming X Trio RTX 3080",
        short_desc: "เปลี่ยน Thermal Pad & ซิลิโคน PTM7950 ใหม่ทั้งตัว เทส FurMark ผ่านฉลุย",
        desc: "การ์ดจอมือสองคุณภาพสูงจากโปรแกรม Trade-in ผ่านการทำความสะอาด Ultrasonic เปลี่ยน Thermal Pad ใหม่ และเทสความร้อนในห้อง Lab 60 นาที",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 11200,
        sale_price: 14500,
        compare_at_price: 22900,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 95,
        inspection_summary: "ซิลิโคนใหม่ PTM7950 อุณหภูมิ Full Load 67°C พัดลมเงียบ ไม่มีเสียงจี่",
        test_results: {
          timespy_graphics: "17,920",
          furmark_30m_temp: "67°C",
          vram_test: "PASSED 100%",
          fan_bearing: "98% Smooth",
          burn_in_hours: 24,
          max_temp_c: 67,
          time_spy: 17920,
          passed: true,
          benchmarks: {
            timeSpyScore: 17920,
            peakTempC: 67,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน Burn-in 24 ชม. & FurMark (PTM7950 ใหม่)",
            testBenchNoteTh: "ทดสอบจริงในห้องแล็บ LOOPCORE หลังเปลี่ยนแผ่น PTM7950 และ Thermal Pad ใหม่ — ผลลัพธ์จริงอาจต่างตามสเปกเครื่องและไดรเวอร์",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 108, fps1440p: 78, preset: "High / Ultra (DLSS Q)" },
              { game: "Valorant", fps1080p: 410, fps1440p: 345, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 88, fps1440p: 64, preset: "High (DLSS Q)" },
              { game: "Apex Legends", fps1080p: 240, fps1440p: 182, preset: "High" },
              { game: "CS2", fps1080p: 335, fps1440p: 260, preset: "High Competitive" },
            ],
          },
        },
        official_url: "https://www.msi.com/Graphics-Card/GeForce-RTX-3080-GAMING-X-TRIO-10G",
        rich_overview: [
          {
            icon: "ShieldCheck",
            metric: "เกรด A · 95/100",
            title: "ผ่านการตรวจ Lab 32 จุดโดยช่างเฉพาะทาง",
            subtitle: "ทดสอบ VRAM, พัดลม, พอร์ตเชื่อมต่อ และภาคจ่ายไฟครบถ้วน",
            body: "ทุกใบผ่านการคัดสภาพและรับประกันร้าน LOOP Certified 90 วัน พร้อมสิทธิ์เปลี่ยนตัวทันทีภายใน 7 วันหากพบปัญหา",
          },
          {
            icon: "Thermometer",
            metric: "PTM7950 ใหม่",
            title: "ฟื้นฟูระบบระบายความร้อนมาตรฐานโรงงาน",
            subtitle: "ทำความสะอาด Ultrasonic และเปลี่ยน Thermal Pad ใหม่",
            body: "ลดอุณหภูมิ Full Load เหลือเพียง 67°C ไม่เกิดปัญหา Pump-Out เมื่อใช้งานระยะยาว และเสียงพัดลมเงียบไร้เสียงจี่",
          },
          {
            icon: "CheckCircle2",
            metric: "17,920 pts",
            title: "พลังเล่นเกม 1440p คุ้มค่าที่สุดในงบ",
            subtitle: "10GB GDDR6X 320-bit แบนด์วิดท์สูง",
            body: "เล่นเกม AAA และอีสปอร์ตที่ความละเอียด 1080p / 1440p ได้ลื่นไหล พร้อมรองรับ DLSS และงานตัดต่อวิดีโอ NVENC",
          },
        ],
        pc_builder_role: "gpu",
        compat: { tdp_watts: 320, length_mm: 323 },
        featured: true,
        new_arrival: false,
        best_seller: true,
        popularity: 95,
        stock: 4,
        img: "/images/hardware/gpu-used.jpg",
        specs: [
          ["VRAM", "10GB GDDR6X"],
          ["Grade", "LOOP Certified Grade A"],
          ["Length", "323 mm"],
          ["Warranty", "90 วันเต็ม (เปลี่ยนตัวทันทีใน 7 วัน)"],
        ],
      },
      {
        cat: "gpu",
        sku: "LC-GPU-4070S",
        slug: "rtx-4070-super-12gb-oc",
        name: "GeForce RTX 4070 SUPER 12GB Dual OC",
        name_th: "GeForce RTX 4070 SUPER 12GB GDDR6X (ของใหม่)",
        brand: "Gigabyte",
        model: "RTX 4070 SUPER Windforce",
        short_desc: "ราชา 1440p Gaming กินไฟน้อย แรงเหลือเฟือ",
        desc: "เหมาะสำหรับเล่นเกม 2K 165Hz+ และตัดต่องานกราฟิก ขนาดกะทัดรัดใส่ได้แทบทุกเคส",
        condition_type: "new",
        condition_grade: null,
        cost_price: 19200,
        sale_price: 22490,
        compare_at_price: 24500,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {
          time_spy: 21120,
          max_temp_c: 64,
          burn_in_hours: 24,
          passed: true,
          benchmarks: {
            timeSpyScore: 21120,
            peakTempC: 64,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน Stress Test 24 ชม. (99.2%)",
            testBenchNoteTh: "ทดสอบบนแท่นทดสอบ LOOPCORE Lab (Ryzen 7 9800X3D, DDR5-6000 CL30, ห้องปรับอากาศ 24°C) — ผลลัพธ์จริงอาจต่างตามไดรเวอร์และการตั้งค่าเกม",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 126, fps1440p: 94, preset: "High / Ultra (DLSS Q)" },
              { game: "Valorant", fps1080p: 455, fps1440p: 390, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 102, fps1440p: 76, preset: "High (DLSS Q)" },
              { game: "Apex Legends", fps1080p: 265, fps1440p: 205, preset: "High" },
              { game: "CS2", fps1080p: 375, fps1440p: 295, preset: "High Competitive" },
            ],
          },
        },
        official_url: "https://www.gigabyte.com/Graphics-Card/GV-N407SWF3OC-12GD-Rev-10",
        rich_overview: [
          {
            icon: "Wind",
            metric: "3x 80mm Fan",
            title: "WINDFORCE หมุนสลับทิศทาง",
            subtitle: "ลดลมหมุนวนและเพิ่มแรงดันผ่านฟินอลูมิเนียม",
            body: "ผสานฮีตไปป์ทองแดงคอมโพสิตสัมผัสหน้าชิป GPU โดยตรง พร้อมโหมด 3D Active Fan หยุดหมุนเงียบสนิทเมื่อโหลดต่ำ",
          },
          {
            icon: "Zap",
            metric: "220W TBP",
            title: "ประสิทธิภาพต่อวัตต์ระดับแนวหน้า",
            subtitle: "เล่นเกม 1440p 165Hz+ ได้ลื่นโดยไม่ต้องเปลี่ยน PSU ใหญ่",
            body: "สถาปัตยกรรม Ada Lovelace 7,168 CUDA Cores พร้อม 12GB GDDR6X กินไฟต่ำ เย็น และเหมาะสำหรับเคสขนาดกะทัดรัด",
          },
          {
            icon: "Layers",
            metric: "261 mm",
            title: "ขนาดกะทัดรัดพร้อม Metal Backplate",
            subtitle: "PCB ทองแดง 2oz มาตรฐาน Ultra Durable",
            body: "รองรับการติดตั้งในเคส Micro-ATX และ Mid-Tower เกือบทุกรุ่น พร้อมช่องลม Screen Cooling ระบายความร้อนทะลุซิงก์",
          },
        ],
        pc_builder_role: "gpu",
        compat: { tdp_watts: 220, length_mm: 261 },
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 89,
        stock: 11,
        img: "/images/gpu-rtx.jpg",
        specs: [
          ["VRAM", "12GB GDDR6X"],
          ["Length", "261 mm"],
          ["TBP", "220W"],
        ],
      },
      {
        cat: "gpu",
        sku: "LC-GPU-6700XT-B",
        slug: "rx-6700-xt-12gb-certified-grade-b",
        name: "AMD Radeon RX 6700 XT 12GB (LOOP Certified Grade B)",
        name_th: "Radeon RX 6700 XT 12GB มือสอง เกรด B สุดคุ้ม",
        brand: "Sapphire",
        model: "Nitro+ RX 6700 XT",
        short_desc: "VRAM 12GB ราคาประหยัด มีรอยขนแมวเล็กน้อยที่ Backplate แต่ใช้งาน 100%",
        desc: "เหมาะสำหรับสายเกม 1080p/1440p งบคุ้มค่า ผ่านการตรวจเช็กจากทีม LOOPCORE พร้อมประกันร้าน 60 วัน",
        condition_type: "used_certified",
        condition_grade: "B",
        cost_price: 6200,
        sale_price: 8290,
        compare_at_price: 13500,
        warranty_days: 60,
        is_loop_certified: true,
        inspection_score: 88,
        inspection_summary: "ใช้งานปกติ 100% มีรอยการใช้งานเล็กน้อยบริเวณขอบพลาสติกด้านข้าง",
        test_results: {
          timespy_graphics: "12,150",
          furmark_30m_temp: "71°C",
          vram_test: "PASSED",
          ports_checked: "HDMI + 3x DP OK",
          burn_in_hours: 24,
          max_temp_c: 71,
          time_spy: 12150,
          passed: true,
          benchmarks: {
            timeSpyScore: 12150,
            peakTempC: 71,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน Burn-in 24 ชม. & ตรวจพัดลม/พอร์ต 100%",
            testBenchNoteTh: "ทดสอบจริงในห้องแล็บ LOOPCORE — ผลลัพธ์จริงอาจต่างตามไดรเวอร์ AMD Adrenalin และสเปกเครื่องที่ใช้งาน",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 82, fps1440p: 56, preset: "High (FSR Q)" },
              { game: "Valorant", fps1080p: 325, fps1440p: 270, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 66, fps1440p: 46, preset: "High (FSR Q)" },
              { game: "Apex Legends", fps1080p: 185, fps1440p: 138, preset: "High" },
              { game: "CS2", fps1080p: 265, fps1440p: 195, preset: "High Competitive" },
            ],
          },
        },
        official_url: "https://www.sapphiretech.com/en/consumer/nitro-radeon-rx-6700-xt-12g-gddr6",
        rich_overview: [
          {
            icon: "Layers",
            metric: "12GB GDDR6",
            title: "VRAM 12GB คุ้มค่าสุดสำหรับเกมยุคใหม่",
            subtitle: "พร้อม Infinity Cache 96MB รองรับเท็กซ์เจอร์สูง",
            body: "เล่นเกม AAA ความละเอียด 1080p Ultra และ 1440p High ได้สบายโดยไม่ติดข้อจำกัดด้าน VRAM เหมือนการ์ด 8GB",
          },
          {
            icon: "ShieldCheck",
            metric: "เกรด B · 88/100",
            title: "ตรวจสภาพจริง โปร่งใสทุกจุด",
            subtitle: "มีรอยขนแมวเล็กน้อยที่ Backplate แต่ใช้งาน 100%",
            body: "ผ่านการทดสอบ 32 จุดโดยทีม LOOPCORE พร้อมรายงานผล FurMark 71°C และรับประกันร้านเต็ม 60 วันตามมาตรฐาน",
          },
          {
            icon: "Activity",
            metric: "12,150 pts",
            title: "ดีไซน์ Sapphire Nitro+ ระบายความร้อนเงียบ",
            subtitle: "พอร์ต HDMI + 3x DisplayPort ผ่านการเทสครบทุกช่อง",
            body: "ชุดซิงก์ Tri-X Triple-Fan คุมอุณหภูมิได้ดีแม้อยู่ในเคสขนาดกะทัดรัด เหมาะสำหรับอัปเกรดเครื่องสายประหยัดงบ",
          },
        ],
        pc_builder_role: "gpu",
        compat: { tdp_watts: 230, length_mm: 310 },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 79,
        stock: 3,
        img: "/images/hardware/gpu-used.jpg",
        specs: [
          ["VRAM", "12GB GDDR6"],
          ["Grade", "LOOP Certified Grade B"],
          ["Warranty", "60 วัน"],
        ],
      },
      {
        cat: "mainboard",
        sku: "LC-MB-X870E",
        slug: "asus-rog-strix-x870e-gaming-wifi",
        name: "ROG Strix X870E-E Gaming WiFi (AM5 DDR5)",
        name_th: "ASUS ROG Strix X870E-E Gaming WiFi (AM5 / DDR5 / WiFi 7)",
        brand: "ASUS ROG",
        model: "ROG Strix X870E-E",
        short_desc: "ภาคจ่ายไฟ 18+2+2 Phases รองรับ PCIe 5.0 + DDR5 + WiFi 7",
        desc: "เมนบอร์ดระดับเรือธงสำหรับ Ryzen 9000 Series พร้อมชุดระบายความร้อน M.2 ขนาดใหญ่",
        condition_type: "new",
        condition_grade: null,
        cost_price: 14200,
        sale_price: 16890,
        compare_at_price: 18500,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "mainboard",
        compat: { socket: "AM5", memory_type: "DDR5", form_factor: "ATX" },
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 88,
        stock: 9,
        img: "/images/motherboard.jpg",
        specs: [
          ["Socket", "AM5"],
          ["Memory", "4x DDR5 up to 8000+ MT/s"],
          ["Form Factor", "ATX"],
          ["Networking", "WiFi 7 + 5Gb Ethernet"],
        ],
      },
      {
        cat: "mainboard",
        sku: "LC-MB-B650M",
        slug: "msi-mag-b650m-mortar-wifi",
        name: "MSI MAG B650M Mortar WiFi (AM5 mATX DDR5)",
        name_th: "MSI MAG B650M Mortar WiFi (AM5 / DDR5 / mATX)",
        brand: "MSI",
        model: "MAG B650M Mortar WiFi",
        short_desc: "เมนบอร์ด AM5 mATX ยอดนิยม ภาคจ่ายไฟแน่น ใส่เคสเล็กได้",
        desc: "เมนบอร์ดขนาด Micro-ATX ที่ครบเครื่องทั้ง WiFi 6E และ M.2 Gen4 คู่",
        condition_type: "new",
        condition_grade: null,
        cost_price: 5400,
        sale_price: 6590,
        compare_at_price: 7290,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "mainboard",
        compat: { socket: "AM5", memory_type: "DDR5", form_factor: "mATX" },
        featured: false,
        new_arrival: false,
        best_seller: true,
        popularity: 91,
        stock: 15,
        img: "/images/motherboard.jpg",
        specs: [
          ["Socket", "AM5"],
          ["Memory", "DDR5"],
          ["Form Factor", "mATX"],
        ],
      },
      {
        cat: "mainboard",
        sku: "LC-MB-Z790-USED",
        slug: "asus-tuf-z790-plus-wifi-d4-certified",
        name: "ASUS TUF Gaming Z790-Plus WiFi D4 (LOOP Certified Grade A)",
        name_th: "ASUS TUF Z790-Plus WiFi D4 มือสอง เกรด A (LGA1700 / DDR4)",
        brand: "ASUS",
        model: "TUF Z790-Plus D4",
        short_desc: "เมนบอร์ด LGA1700 รองรับ DDR4 ขา Socket ตรงเป๊ะทุกขา พร้อมกล่องครบ",
        desc: "ผ่านการเช็กขา Socket LGA1700 ด้วยกล้องจุลทรรศน์และทดสอบสล็อต RAM ทั้ง 4 ช่อง",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 4200,
        sale_price: 5490,
        compare_at_price: 8900,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 96,
        inspection_summary: "ขา Socket 100% ครบสมบูรณ์ LAN/WiFi/Audio/M.2 ใช้งานได้ทุกพอร์ต",
        test_results: { socket_pins: "100% Intact", dimm_slots: "4/4 OK", pcie_x16: "Gen5 OK", vrm_temp: "54°C" },
        pc_builder_role: "mainboard",
        compat: { socket: "LGA1700", memory_type: "DDR4", form_factor: "ATX" },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 80,
        stock: 3,
        img: "/images/motherboard.jpg",
        specs: [
          ["Socket", "LGA1700"],
          ["Memory", "DDR4"],
          ["Form Factor", "ATX"],
          ["Warranty", "LOOP Certified 90 วัน"],
        ],
      },
      {
        cat: "ram",
        sku: "LC-RAM-DDR5-32G",
        slug: "gskill-trident-z5-neo-rgb-32gb-ddr5-6000",
        name: "G.SKILL Trident Z5 Neo RGB 32GB (16x2) DDR5 6000",
        name_th: "G.SKILL Trident Z5 Neo RGB 32GB DDR5-6000 CL30 (AMD EXPO)",
        brand: "G.SKILL",
        model: "Trident Z5 Neo RGB",
        short_desc: "แรม DDR5 CL30 ความเร็วสูง ปรับจูน EXPO ได้ทันที",
        desc: "แรมคู่ Dual Channel 32GB ความหน่วงต่ำ CL30 ดีไซน์อลูมิเนียมดำด้านพร้อมแถบไฟ ARGB",
        condition_type: "new",
        condition_grade: null,
        cost_price: 3600,
        sale_price: 4490,
        compare_at_price: 4990,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "ram",
        compat: { memory_type: "DDR5", capacity_gb: 32 },
        featured: true,
        new_arrival: true,
        best_seller: true,
        popularity: 93,
        stock: 18,
        img: "/images/hardware/ram.jpg",
        specs: [
          ["Type", "DDR5"],
          ["Capacity", "32GB (2x16GB)"],
          ["Speed", "6000 MT/s CL30"],
        ],
      },
      {
        cat: "ram",
        sku: "LC-RAM-DDR4-32G-USED",
        slug: "corsair-vengeance-rgb-pro-32gb-ddr4-certified",
        name: "Corsair Vengeance RGB Pro 32GB DDR4-3600 (LOOP Certified Grade A)",
        name_th: "Corsair Vengeance RGB Pro 32GB DDR4-3600 มือสอง เกรด A",
        brand: "Corsair",
        model: "Vengeance RGB Pro",
        short_desc: "ผ่านการทดสอบ MemTest86 4 Passes 0 Errors",
        desc: "แรม DDR4 Dual Channel สำหรับบอร์ด DDR4 สภาพใหม่มาก พร้อมประกัน 90 วัน",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 1700,
        sale_price: 2390,
        compare_at_price: 3690,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 98,
        inspection_summary: "MemTest86 ผ่านครบ 4 รอบ XMP Profile 3600MHz เสถียร 100%",
        test_results: { memtest86: "0 Errors (4 Passes)", xmp_3600: "Stable", rgb_leds: "100% Working" },
        pc_builder_role: "ram",
        compat: { memory_type: "DDR4", capacity_gb: 32 },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 81,
        stock: 6,
        img: "/images/hardware/ram.jpg",
        specs: [
          ["Type", "DDR4"],
          ["Capacity", "32GB (2x16GB)"],
          ["Speed", "3600 MT/s"],
        ],
      },
      {
        cat: "ssd-hdd",
        sku: "LC-SSD-990PRO-2TB",
        slug: "samsung-990-pro-2tb-nvme-gen4",
        name: "Samsung 990 PRO 2TB NVMe M.2 Gen4",
        name_th: "Samsung 990 PRO 2TB NVMe PCIe 4.0 SSD (ความเร็ว 7,450 MB/s)",
        brand: "Samsung",
        model: "990 PRO 2TB",
        short_desc: "ความเร็วอ่านสูงสุด 7,450 MB/s เหมาะกับ OS, เกม และตัดต่อ 4K",
        desc: "SSD ระดับ Flagship PCIe 4.0 ที่ได้รับความนิยมสูงสุดด้านความทนทานและความเร็ว",
        condition_type: "new",
        condition_grade: null,
        cost_price: 5100,
        sale_price: 6290,
        compare_at_price: 6990,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "storage",
        compat: { interface: "M.2 NVMe PCIe 4.0", capacity_gb: 2000 },
        featured: true,
        new_arrival: false,
        best_seller: true,
        popularity: 94,
        stock: 16,
        img: "/images/hardware/ssd.jpg",
        specs: [
          ["Capacity", "2TB"],
          ["Interface", "PCIe 4.0 x4 NVMe"],
          ["Seq Read / Write", "7,450 / 6,900 MB/s"],
        ],
      },
      {
        cat: "ssd-hdd",
        sku: "LC-SSD-SN850X-1TB-USED",
        slug: "wd-black-sn850x-1tb-certified",
        name: "WD_BLACK SN850X 1TB NVMe (LOOP Certified Grade A)",
        name_th: "WD_BLACK SN850X 1TB Gen4 มือสอง Health 98% เกรด A",
        brand: "Western Digital",
        model: "SN850X 1TB",
        short_desc: "สุขภาพ SSD 98% S.M.A.R.T. Clean ใช้เขียนไปน้อยมาก",
        desc: "ผ่านการลบข้อมูลระดับ Secure Erase และทดสอบ CrystalDiskMark เต็มสปีด 7,300 MB/s",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 1850,
        sale_price: 2490,
        compare_at_price: 3690,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 97,
        inspection_summary: "CrystalDiskInfo Health 98% ไม่มี Bad Sector ความเร็วตรงสเปกโรงงาน",
        test_results: { smart_health: "98% Good", seq_read: "7,285 MB/s", bad_sectors: "0" },
        pc_builder_role: "storage",
        compat: { interface: "M.2 NVMe PCIe 4.0", capacity_gb: 1000 },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 82,
        stock: 7,
        img: "/images/hardware/ssd.jpg",
        specs: [
          ["Capacity", "1TB"],
          ["Health Status", "98% Verified"],
          ["Warranty", "LOOP Certified 90 วัน"],
        ],
      },
      {
        cat: "psu",
        sku: "LC-PSU-1000W-ATX31",
        slug: "corsair-rm1000x-shift-atx31-gold",
        name: "Corsair RM1000x 1000W 80+ Gold ATX 3.1",
        name_th: "Corsair RM1000x 1000W 80+ Gold ATX 3.1 Fully Modular",
        brand: "Corsair",
        model: "RM1000x ATX 3.1",
        short_desc: "รองรับสาย 12V-2x6 สำหรับ RTX 4080/4090/5080 โดยตรง",
        desc: "พาวเวอร์ซัพพลายมาตรฐาน ATX 3.1 PCIe 5.1 จ่ายไฟนิ่งด้วยคาปาซิเตอร์ญี่ปุ่น 100%",
        condition_type: "new",
        condition_grade: null,
        cost_price: 5400,
        sale_price: 6490,
        compare_at_price: 7190,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "psu",
        compat: { wattage: 1000, rating: "80+ Gold" },
        featured: false,
        new_arrival: true,
        best_seller: true,
        popularity: 86,
        stock: 10,
        img: "/images/hardware/psu.jpg",
        specs: [
          ["Wattage", "1000W"],
          ["Efficiency", "80+ Gold"],
          ["Standard", "ATX 3.1 / PCIe 5.1"],
        ],
      },
      {
        cat: "psu",
        sku: "LC-PSU-650W",
        slug: "msi-mag-a650bn-650w-bronze",
        name: "MSI MAG A650BN 650W 80+ Bronze",
        name_th: "MSI MAG A650BN 650W 80+ Bronze (สำหรับสเปกระดับเริ่มต้น-กลาง)",
        brand: "MSI",
        model: "MAG A650BN",
        short_desc: "พาวเวอร์ซัพพลาย 650W เหมาะกับเครื่องประกอบสายประหยัด",
        desc: "จ่ายไฟเสถียรพร้อมวงจรป้องกันไฟกระชาก OCP/OVP/SCP",
        condition_type: "new",
        condition_grade: null,
        cost_price: 1550,
        sale_price: 1990,
        compare_at_price: 2290,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "psu",
        compat: { wattage: 650, rating: "80+ Bronze" },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 77,
        stock: 15,
        img: "/images/hardware/psu.jpg",
        specs: [
          ["Wattage", "650W"],
          ["Efficiency", "80+ Bronze"],
        ],
      },
      {
        cat: "computer-case",
        sku: "LC-CASE-O11V",
        slug: "lian-li-o11-vision-panoramic",
        name: "Lian Li O11 Vision Tempered Glass Case",
        name_th: "Lian Li O11 Vision เคสกระจกใส 3 ด้าน (รองรับ ATX / หม้อน้ำ 360mm)",
        brand: "Lian Li",
        model: "O11 Vision Black",
        short_desc: "โชว์งานประกอบเต็มตาด้วยกระจกไร้เสา รองรับการ์ดจอยาวถึง 455mm",
        desc: "เคส Dual-Chamber ดีไซน์ระดับไฮเอนด์ จัดสายง่าย แยกโซน PSU และพื้นที่ระบายความร้อนดีเยี่ยม",
        condition_type: "new",
        condition_grade: null,
        cost_price: 4100,
        sale_price: 4990,
        compare_at_price: 5490,
        warranty_days: 730,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "case",
        compat: { supported_form_factors: ["ATX", "mATX", "ITX"], max_gpu_length_mm: 455, max_radiator_mm: 360 },
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 87,
        stock: 8,
        img: "/images/hardware/case.jpg",
        specs: [
          ["Form Factor", "ATX / mATX / ITX"],
          ["Max GPU Length", "455 mm"],
          ["Max Radiator", "360 mm"],
        ],
      },
      {
        cat: "computer-case",
        sku: "LC-CASE-ITX-MINI",
        slug: "loopcore-compact-matx-mesh",
        name: "DeepCool CH370 Compact mATX Mesh",
        name_th: "DeepCool CH370 mATX Compact Case (รองรับเฉพาะ mATX / ITX)",
        brand: "DeepCool",
        model: "CH370 Black",
        short_desc: "เคสขนาดกะทัดรัด ระบายอากาศหน้าตะแกรง รองรับบอร์ด mATX / ITX",
        desc: "ประหยัดพื้นที่โต๊ะทำงาน เย็นสบายด้วยหน้ากาก Mesh พร้อมที่ค้ำการ์ดจอในตัว",
        condition_type: "new",
        condition_grade: null,
        cost_price: 1500,
        sale_price: 1890,
        compare_at_price: 2190,
        warranty_days: 365,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "case",
        compat: { supported_form_factors: ["mATX", "ITX"], max_gpu_length_mm: 320, max_radiator_mm: 240 },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 74,
        stock: 12,
        img: "/images/hardware/case.jpg",
        specs: [
          ["Form Factor", "mATX / ITX Only"],
          ["Max GPU Length", "320 mm"],
          ["Max Radiator", "240 mm"],
        ],
      },
      {
        cat: "cooling",
        sku: "LC-COOL-360AIO",
        slug: "nzxt-kraken-elite-360-rgb",
        name: "NZXT Kraken Elite 360 RGB LCD Liquid Cooler",
        name_th: "NZXT Kraken Elite 360 RGB จอ LCD ระบายความร้อนระดับโปร",
        brand: "NZXT",
        model: "Kraken Elite 360",
        short_desc: "หม้อน้ำ 360mm หน้าจอ IPS LCD แสดงอุณหภูมิและ GIF ได้",
        desc: "ชุดระบายความร้อนด้วยน้ำระบบปิด ปั๊ม Asetek Gen 7 เงียบและเย็นจัด",
        condition_type: "new",
        condition_grade: null,
        cost_price: 7900,
        sale_price: 9490,
        compare_at_price: 10500,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "cooling",
        compat: { cooler_type: "liquid", radiator_mm: 360 },
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 84,
        stock: 6,
        img: "/images/hardware/cooling.jpg",
        specs: [
          ["Radiator", "360 mm Aluminum"],
          ["Display", "2.36-inch IPS LCD"],
        ],
      },
      {
        cat: "cooling",
        sku: "LC-COOL-240AIO",
        slug: "arctic-liquid-freezer-iii-240",
        name: "ARCTIC Liquid Freezer III 240 Black",
        name_th: "ARCTIC Liquid Freezer III 240mm ชุดน้ำปิดสุดคุ้ม เย็นเงียบ",
        brand: "ARCTIC",
        model: "Liquid Freezer III 240",
        short_desc: "ชุดน้ำ 2 ตอนพร้อมพัดลมระบายความร้อนภาคจ่ายไฟ VRM",
        desc: "ประสิทธิภาพระดับท็อปในขนาด 240mm ใส่ได้ทั้งเคสเล็กและเคสใหญ่",
        condition_type: "new",
        condition_grade: null,
        cost_price: 2700,
        sale_price: 3390,
        compare_at_price: 3890,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "cooling",
        compat: { cooler_type: "liquid", radiator_mm: 240 },
        featured: false,
        new_arrival: false,
        best_seller: true,
        popularity: 85,
        stock: 11,
        img: "/images/hardware/cooling.jpg",
        specs: [
          ["Radiator", "240 mm Thick Core"],
          ["VRM Fan", "Integrated"],
        ],
      },
      {
        cat: "monitor",
        sku: "LC-MON-OLED240",
        slug: "lg-ultragear-27-oled-240hz",
        name: "LG UltraGear 27\" QHD OLED 240Hz 0.03ms",
        name_th: "LG UltraGear 27GS95QE 27\" OLED 240Hz 0.03ms (ของใหม่)",
        brand: "LG",
        model: "27GS95QE-B",
        short_desc: "จอ OLED 240Hz คอนทราสต์ 1.5M:1 ตอบสนองไว 0.03ms",
        desc: "ภาพคมชัดสีตรง DCI-P3 98.5% พร้อม Anti-Glare Low Reflection เหมาะกับเกม FPS และ AAA",
        condition_type: "new",
        condition_grade: null,
        cost_price: 21500,
        sale_price: 25900,
        compare_at_price: 29900,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: "monitor",
        compat: { resolution: "2560x1440", refresh_hz: 240 },
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 83,
        stock: 5,
        img: "/images/hardware/monitor.jpg",
        specs: [
          ["Panel", "27\" OLED QHD"],
          ["Refresh Rate", "240Hz / 0.03ms"],
        ],
      },
      {
        cat: "monitor",
        sku: "LC-MON-DELL-USED",
        slug: "dell-ultrasharp-27-4k-certified-grade-a",
        name: "Dell UltraSharp 27\" 4K USB-C Hub (LOOP Certified Grade A)",
        name_th: "Dell UltraSharp U2723QE 27\" 4K IPS Black มือสอง เกรด A",
        brand: "Dell",
        model: "U2723QE",
        short_desc: "ไร้ Dead Pixel 100% คาลิเบรตสี Delta E < 2 พร้อมขาตั้งแท้",
        desc: "จอทำงานสีตรงระดับมืออาชีพ ผ่านการเช็ก Uniformity และ Dead/Bright Pixel ทุกตารางนิ้ว",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 9800,
        sale_price: 12900,
        compare_at_price: 19900,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 96,
        inspection_summary: "ไม่มี Dead Pixel / ไม่มีแสงรั่วผิดปกติ พอร์ต USB-C 90W PD ใช้งานได้ครบ",
        test_results: { dead_pixels: "0 Found", color_accuracy: "Delta E 1.4", usbc_pd: "90W Verified" },
        pc_builder_role: "monitor",
        compat: { resolution: "3840x2160", refresh_hz: 60 },
        featured: false,
        new_arrival: false,
        best_seller: false,
        popularity: 80,
        stock: 4,
        img: "/images/hardware/monitor.jpg",
        specs: [
          ["Resolution", "4K UHD (3840x2160)"],
          ["Grade", "LOOP Certified Grade A"],
          ["Warranty", "90 วัน"],
        ],
      },
      {
        cat: "gaming-gear",
        sku: "LC-GEAR-WOOTING",
        slug: "wooting-60he-magnetic-keyboard",
        name: "Wooting 60HE+ Rapid Trigger Magnetic Keyboard",
        name_th: "Wooting 60HE+ คีย์บอร์ด Magnetic Rapid Trigger สำหรับโปรเพลเยอร์",
        brand: "Wooting",
        model: "60HE+",
        short_desc: "Hall Effect Lekker Switch ปรับระยะกด 0.1mm - 4.0mm ได้ดั่งใจ",
        desc: "คีย์บอร์ดสาย Esports ที่ดีที่สุดสำหรับ Valorant / CS2",
        condition_type: "new",
        condition_grade: null,
        cost_price: 5900,
        sale_price: 7290,
        compare_at_price: 7990,
        warranty_days: 730,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: null,
        compat: {},
        featured: false,
        new_arrival: true,
        best_seller: true,
        popularity: 90,
        stock: 10,
        img: "/images/hardware/gaming-gear.jpg",
        specs: [
          ["Switches", "Lekker L60 Hall Effect"],
          ["Polling Rate", "1000Hz / Tachyon Mode"],
        ],
      },
      {
        cat: "notebook",
        sku: "LC-NB-G16-USED",
        slug: "asus-rog-zephyrus-g16-rtx4070-certified",
        name: "ROG Zephyrus G16 OLED RTX 4070 (LOOP Certified Grade A)",
        name_th: "ROG Zephyrus G16 OLED Core Ultra 9 / RTX 4070 มือสอง เกรด A",
        brand: "ASUS ROG",
        model: "Zephyrus G16 GU605",
        short_desc: "แบตเตอรี่ Health 94% ตัวเครื่องอลูมิเนียมไร้รอยบุบ ประกันศูนย์เหลือ + LOOP 90 วัน",
        desc: "โน้ตบุ๊กบางเบาจอ OLED 240Hz สำหรับทั้งเกมเมอร์และครีเอเตอร์ ผ่านการคลีนพัดลมและเช็กพอร์ตทั้งหมด",
        condition_type: "used_certified",
        condition_grade: "A",
        cost_price: 42000,
        sale_price: 49900,
        compare_at_price: 74900,
        warranty_days: 90,
        is_loop_certified: true,
        inspection_score: 97,
        inspection_summary: "สภาพเหมือนใหม่ 97% แบตเตอรี่ Wear Level เพียง 6% คีย์บอร์ดและลำโพงสมบูรณ์",
        test_results: { battery_health: "94%", ssd_health: "99%", screen_burn_in: "None", thermal_stress: "PASSED" },
        pc_builder_role: null,
        compat: {},
        featured: true,
        new_arrival: true,
        best_seller: false,
        popularity: 92,
        stock: 2,
        img: "/images/hardware/notebook.jpg",
        specs: [
          ["CPU / GPU", "Ultra 9 185H / RTX 4070 8GB"],
          ["Display", "16\" 2.5K OLED 240Hz"],
          ["RAM / SSD", "32GB LPDDR5X / 1TB NVMe"],
          ["Warranty", "90 วัน LOOP Certified"],
        ],
      },
      {
        cat: "gaming-pc",
        sku: "LC-PC-APEX-LOOP",
        slug: "loopcore-apex-rtx4080s-9800x3d-rig",
        name: "LOOPCORE APEX X1 Custom Gaming PC",
        name_th: "LOOPCORE APEX X1 (Ryzen 7 9800X3D + RTX 4080 SUPER + 32GB DDR5)",
        brand: "LOOPCORE Custom",
        model: "APEX X1",
        short_desc: "เครื่องประกอบ Flagship พร้อมระบบระบายความร้อน Custom Tune + สายถัก",
        desc: "ประกอบและจูน BIOS / Fan Curve โดยวิศวกร LOOPCORE พร้อมใบผลเทส 3DMark และ Stress Test ประจำเครื่อง",
        condition_type: "new",
        condition_grade: null,
        cost_price: 78000,
        sale_price: 89900,
        compare_at_price: 96900,
        warranty_days: 1095,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {
          time_spy: 27980,
          max_temp_c: 62,
          burn_in_hours: 24,
          passed: true,
          bios_profile: "AMD EXPO + PBO Tuned",
          benchmarks: {
            timeSpyScore: 27980,
            peakTempC: 62,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน Burn-in เต็มระบบ 24 ชม. (BIOS + Fan Curve Tuned)",
            testBenchNoteTh: "วัดผลจริงจากเครื่องประกอบ LOOPCORE APEX X1 หลังจูน BIOS และรอบพัดลมในห้องแล็บ 24°C",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 168, fps1440p: 128, preset: "High / Ultra (DLSS Q)" },
              { game: "Valorant", fps1080p: 640, fps1440p: 560, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 132, fps1440p: 98, preset: "Very High (DLSS Q)" },
              { game: "Apex Legends", fps1080p: 300, fps1440p: 262, preset: "High" },
              { game: "CS2", fps1080p: 540, fps1440p: 430, preset: "High Competitive" },
            ],
          },
        },
        official_url: "",
        rich_overview: [
          {
            icon: "Cpu",
            metric: "9800X3D + 4080S",
            title: "คู่หู Flagship สำหรับ 1440p / 4K สูงสุด",
            subtitle: "ชิ้นส่วนมือหนึ่งแกะกล่องทุกชิ้น ประกันศูนย์ 3 ปีเต็ม",
            body: "ผสานซีพียูเกมมิ่งอันดับหนึ่ง AMD Ryzen 7 9800X3D เข้ากับการ์ดจอ RTX 4080 SUPER 16GB และแรม DDR5-6000 CL30",
          },
          {
            icon: "Thermometer",
            metric: "62°C Full Load",
            title: "ประกอบและจูน BIOS / Fan Curve โดยวิศวกร",
            subtitle: "จัดสาย Cable Management เรียบร้อย พร้อมสายถัก PSU",
            body: "ทุกเครื่องผ่านการเปิด AMD EXPO, อัปเดต BIOS ล่าสุด, ตั้งค่ารอบพัดลมเงียบเย็น และแนบใบผลเทสประจำเครื่อง",
          },
          {
            icon: "CheckCircle2",
            metric: "24 ชม. Burn-in",
            title: "ทดสอบเสถียรภาพเต็มระบบก่อนส่งมอบ",
            subtitle: "จัดส่งแบบ Fragile ป้องกันแรงกระแทกทั่วประเทศ",
            body: "ผ่านการรัน 3DMark, OCCT Power และ MemTest เต็มรูปแบบ รับประกันประกอบและดูแล On-site ตามเงื่อนไข",
          },
        ],
        pc_builder_role: null,
        compat: {
          prebuilt_components: [
            { key: "cpu", categoryTh: "ซีพียู (CPU)", model: "AMD Ryzen 7 9800X3D (8C/16T 3D V-Cache)", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "mainboard", categoryTh: "เมนบอร์ด (Mainboard)", model: "ASUS ROG STRIX X870E-E GAMING WIFI (AM5)", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "gpu", categoryTh: "การ์ดจอ (GPU)", model: "ASUS ROG Strix GeForce RTX 4080 SUPER OC 16GB", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "ram", categoryTh: "หน่วยความจำ (RAM)", model: "G.SKILL Trident Z5 Neo RGB 32GB (16GBx2) DDR5-6000 CL30", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "storage", categoryTh: "พื้นที่จัดเก็บ (SSD)", model: "Samsung 990 PRO 2TB NVMe PCIe 4.0 x4", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "psu", categoryTh: "พาวเวอร์ซัพพลาย (PSU)", model: "1000W 80+ Gold ATX 3.1 Full Modular", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "case", categoryTh: "เคส (Case)", model: "Lian Li O11 Vision Panoramic Tempered Glass", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "cooling", categoryTh: "ชุดระบายความร้อน (Cooling)", model: "360mm AIO Liquid Cooler (Custom Fan Curve)", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
          ],
        },
        featured: true,
        new_arrival: true,
        best_seller: true,
        popularity: 99,
        stock: 3,
        img: "/images/hero-pc.jpg",
        specs: [
          ["CPU", "AMD Ryzen 7 9800X3D (8C/16T 3D V-Cache)"],
          ["Mainboard", "ASUS ROG STRIX X870E-E GAMING WIFI (AM5)"],
          ["GPU", "ASUS ROG Strix GeForce RTX 4080 SUPER OC 16GB"],
          ["RAM", "G.SKILL Trident Z5 Neo RGB 32GB (16GBx2) DDR5-6000 CL30"],
          ["Storage", "Samsung 990 PRO 2TB NVMe PCIe 4.0 x4"],
          ["PSU", "1000W 80+ Gold ATX 3.1 Full Modular"],
          ["Case", "Lian Li O11 Vision Panoramic Tempered Glass"],
          ["Cooling", "360mm AIO Liquid Cooler (Custom Fan Curve)"],
        ],
      },
      {
        cat: "gaming-pc",
        sku: "LC-PC-CERT-3070",
        slug: "loopcore-eco-rig-rtx3070-certified-grade-b",
        name: "LOOPCORE Circular Rig R5 + RTX 3070 (LOOP Certified Grade B)",
        name_th: "LOOPCORE Circular Rig i5-13400F + RTX 3070 มือสอง เกรด B พร้อมเล่น",
        brand: "LOOPCORE Certified",
        model: "Circular Eco Pro",
        short_desc: "สเปก Circular Economy ประหยัดกว่าของใหม่ 40% พร้อมซิลิโคนใหม่และประกัน 60 วัน",
        desc: "คอมพิวเตอร์มือสองรีบิวด์มาตรฐาน LOOPCORE เปลี่ยน SSD ใหม่แกะกล่อง เก็บสายเรียบร้อย เล่นได้ทุกเกม 1080p/1440p",
        condition_type: "used_certified",
        condition_grade: "B",
        cost_price: 17500,
        sale_price: 23900,
        compare_at_price: 36900,
        warranty_days: 60,
        is_loop_certified: true,
        inspection_score: 91,
        inspection_summary: "ผ่านการทดสอบ OCCT Power + 3DMark Stress Test 99.1% เคสมีรอยเล็กน้อยด้านข้าง",
        test_results: {
          occt_stability: "100% 1Hr Pass",
          timespy_score: "13,420",
          ssd_new: "100% Health",
          time_spy: 13420,
          max_temp_c: 68,
          burn_in_hours: 24,
          passed: true,
          benchmarks: {
            timeSpyScore: 13420,
            peakTempC: 68,
            burnInHours: 24,
            burnInStatusTh: "ผ่าน OCCT Power + 3DMark Stress Test 24 ชม. (99.1%)",
            testBenchNoteTh: "วัดผลจริงจากเครื่องประกอบ LOOPCORE Circular Eco Pro หลังเปลี่ยน SSD ใหม่และซิลิโคน PTM7950",
            games: [
              { game: "Cyberpunk 2077", fps1080p: 92, fps1440p: 64, preset: "High (DLSS Q)" },
              { game: "Valorant", fps1080p: 345, fps1440p: 285, preset: "High Competitive" },
              { game: "Black Myth: Wukong", fps1080p: 72, fps1440p: 50, preset: "High (DLSS Q)" },
              { game: "Apex Legends", fps1080p: 198, fps1440p: 146, preset: "High" },
              { game: "CS2", fps1080p: 290, fps1440p: 218, preset: "High Competitive" },
            ],
          },
        },
        official_url: "",
        rich_overview: [
          {
            icon: "ShieldCheck",
            metric: "ประหยัด ~35%",
            title: "Circular Rig มือสองคัดสภาพเกรด B",
            subtitle: "โปร่งใสทุกชิ้นส่วน พร้อมประกันร้าน LOOP Certified 60 วัน",
            body: "รีบิวด์โดยทีมช่าง LOOPCORE จากอะไหล่คุณภาพสูงที่ผ่านการตรวจ 32 จุด ลดขยะอิเล็กทรอนิกส์ในงบที่เข้าถึงได้จริง",
          },
          {
            icon: "HardDrive",
            metric: "SSD ใหม่ 100%",
            title: "เปลี่ยน 1TB NVMe SSD เป็นของใหม่แกะกล่อง",
            subtitle: "ประกันศูนย์ 3 ปีเต็ม (1,095 วัน) หมดห่วงเรื่องสุขภาพไดรฟ์",
            body: "ทุกเครื่องในซีรีส์ Circular Rig ติดตั้ง SSD NVMe ใหม่มือหนึ่ง 100% เพื่อความเร็วและอายุการใช้งานข้อมูลที่มั่นใจได้",
          },
          {
            icon: "Wrench",
            metric: "PTM7950 ใหม่",
            title: "เปลี่ยนซิลิโคนใหม่ เก็บสายพร้อมเล่นทันที",
            subtitle: "ผ่าน OCCT Power + 3DMark Stress Test 99.1%",
            body: "คุมอุณหภูมิ Full Load เพียง 68°C เสียบปลั๊กใช้งานได้ทันที เหมาะสำหรับเล่นเกม 1080p/1440p และงานสร้างสรรค์",
          },
        ],
        pc_builder_role: null,
        compat: {
          prebuilt_components: [
            { key: "cpu", categoryTh: "ซีพียู (CPU)", model: "Intel Core i5-13400F (10C/16T)", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "mainboard", categoryTh: "เมนบอร์ด (Mainboard)", model: "B760M DDR4 Micro-ATX Wi-Fi", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "gpu", categoryTh: "การ์ดจอ (GPU)", model: "NVIDIA GeForce RTX 3070 8GB GDDR6 (ซิลิโคนใหม่ PTM7950)", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "ram", categoryTh: "หน่วยความจำ (RAM)", model: "16GB (8GBx2) DDR4-3200 Dual Channel", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "storage", categoryTh: "พื้นที่จัดเก็บ (SSD)", model: "1TB M.2 NVMe PCIe Gen4 SSD (ของใหม่แกะกล่อง)", conditionType: "new", conditionGrade: null, warrantyType: "official", warrantyDays: 1095 },
            { key: "psu", categoryTh: "พาวเวอร์ซัพพลาย (PSU)", model: "650W 80+ Bronze Certified", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "case", categoryTh: "เคส (Case)", model: "ATX Mid-Tower Airflow Mesh (มีรอยเล็กน้อยด้านข้าง)", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
            { key: "cooling", categoryTh: "ชุดระบายความร้อน (Cooling)", model: "Tower Air Cooler 120mm (ซิลิโคนใหม่)", conditionType: "used_certified", conditionGrade: "B", warrantyType: "shop", warrantyDays: 60 },
          ],
        },
        featured: true,
        new_arrival: false,
        best_seller: true,
        popularity: 93,
        stock: 4,
        img: "/images/hardware/certified-rig.jpg",
        specs: [
          ["CPU", "Intel Core i5-13400F (10C/16T) — เกรด B (ประกันร้าน 60 วัน)"],
          ["Mainboard", "B760M DDR4 Micro-ATX Wi-Fi — เกรด B (ประกันร้าน 60 วัน)"],
          ["GPU", "NVIDIA GeForce RTX 3070 8GB GDDR6 — เกรด B (ประกันร้าน 60 วัน)"],
          ["RAM", "16GB (8GBx2) DDR4-3200 — เกรด B (ประกันร้าน 60 วัน)"],
          ["Storage", "1TB M.2 NVMe PCIe Gen4 SSD (ของใหม่ · ประกันศูนย์ 3 ปี)"],
          ["PSU", "650W 80+ Bronze Certified — เกรด B (ประกันร้าน 60 วัน)"],
          ["Case", "ATX Mid-Tower Airflow Mesh — เกรด B (ประกันร้าน 60 วัน)"],
          ["Cooling", "Tower Air Cooler 120mm (ซิลิโคนใหม่) — เกรด B (ประกันร้าน 60 วัน)"],
        ],
      },
      {
        cat: "accessories",
        sku: "LC-ACC-PTM7950",
        slug: "loopcore-thermal-kit-ptm7950-cable",
        name: "LOOPCORE Pro Thermal & Sleeved Cable Kit",
        name_th: "ชุดอัปเกรดซิลิโคน PTM7950 + สายถัก PSU Neon Orange/Blue",
        brand: "LOOPCORE Gear",
        model: "Thermal + Sleeved Kit",
        short_desc: "ลดอุณหภูมิ GPU/CPU ลง 4-8°C พร้อมสายถักแต่งเคส",
        desc: "อุปกรณ์เสริมยอดนิยมสำหรับสาย Custom PC ช่วยให้เครื่องเย็นและสวยงามระดับโชว์รูม",
        condition_type: "new",
        condition_grade: null,
        cost_price: 650,
        sale_price: 1190,
        compare_at_price: 1490,
        warranty_days: 365,
        is_loop_certified: false,
        inspection_score: null,
        inspection_summary: "",
        test_results: {},
        pc_builder_role: null,
        compat: {},
        featured: false,
        new_arrival: true,
        best_seller: false,
        popularity: 75,
        stock: 25,
        img: "/images/hardware/repair-lab.jpg",
        specs: [
          ["Thermal Pad", "Phase-change PTM7950"],
          ["Cables", "24-pin ATX + 2x 8-pin PCIe Orange/Blue"],
        ],
      },
    ];

    // Ensure columns introduced in Migration 012/014 exist before seeding products
    await client.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS official_url TEXT DEFAULT '';`);
    await client.query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS rich_overview JSONB NOT NULL DEFAULT '[]'::jsonb;`);

    const productIds = {};
    for (const p of productsSeed) {
      const prodRes = await client.query(
        `INSERT INTO products (
           category_id, sku, slug, name, name_th, brand, model, short_description, description,
           condition_type, condition_grade, cost_price, sale_price, compare_at_price, warranty_days,
           is_loop_certified, inspection_score, inspection_summary, test_results,
           pc_builder_role, compatibility_meta, is_featured, is_new_arrival, is_best_seller, popularity_score,
           official_url, rich_overview
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27
         ) RETURNING id`,
        [
          catIds[p.cat],
          p.sku,
          p.slug,
          p.name,
          p.name_th,
          p.brand,
          p.model,
          p.short_desc,
          p.desc,
          p.condition_type,
          p.condition_grade,
          p.cost_price,
          p.sale_price,
          p.compare_at_price,
          p.warranty_days,
          p.is_loop_certified,
          p.inspection_score,
          p.inspection_summary,
          JSON.stringify(p.test_results),
          p.pc_builder_role,
          JSON.stringify(p.compat),
          p.featured,
          p.new_arrival,
          p.best_seller,
          p.popularity,
          p.official_url ?? "",
          JSON.stringify(Array.isArray(p.rich_overview) ? p.rich_overview : []),
        ]
      );
      const pid = prodRes.rows[0].id;
      productIds[p.sku] = pid;

      await client.query(
        `INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order)
         VALUES ($1, $2, $3, TRUE, $4, 1)`,
        [pid, p.img, p.name_th, p.condition_type === "used_certified"]
      );
      if (p.cat === "gaming-pc" || p.cat === "gpu") {
        const angle2Url = p.cat === "gpu" && p.condition_type === "used_certified"
          ? "/images/hardware/defect-closeup.jpg"
          : "/images/motherboard.jpg";
        await client.query(
          `INSERT INTO product_images (product_id, url, alt_text, is_primary, is_actual_photo, sort_order)
           VALUES ($1, $2, $3, FALSE, $4, 2)`,
          [pid, angle2Url, `${p.name} Angle 2`, p.condition_type === "used_certified"]
        );
      }

      for (let i = 0; i < p.specs.length; i++) {
        const [label, val] = p.specs[i];
        await client.query(
          `INSERT INTO product_specs (product_id, spec_key, spec_label, spec_value, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [pid, label.toLowerCase().replace(/\s+/g, "_"), label, val, i + 1]
        );
      }

      await client.query(
        `INSERT INTO inventory (product_id, quantity_on_hand, quantity_reserved, low_stock_threshold, warehouse_location)
         VALUES ($1, $2, 0, 4, $3)`,
        [pid, p.stock, p.condition_type === "used_certified" ? "BKK-CERT-LAB" : "BKK-HUB-A1"]
      );

      for (let s = 1; s <= Math.min(p.stock, 3); s++) {
        const sn = `${p.sku}-SN${String(1000 + s)}`;
        await client.query(
          `INSERT INTO inventory_serials (product_id, serial_number, status) VALUES ($1, $2, 'in_stock')`,
          [pid, sn]
        );
      }

      await client.query(
        `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, balance_after, reference_type, notes, created_by)
         VALUES ($1, 'stock_in', $2, $2, 'initial_seed', 'Initial warehouse intake', $3)`,
        [pid, p.stock, userIds["warehouse@loopcore.th"]]
      );
    }

    // 6. PROMOTIONS & COUPONS
    await client.query(
      `INSERT INTO promotions (name, name_th, description, promo_type, discount_percent, trade_in_bonus_percent, banner_image_url)
       VALUES
       ('Upgrade the Loop Trade-in Boost +8%', 'แคมเปญเทิร์นอัปเกรด รับโบนัส Trade-in Credit เพิ่ม +8%', 'นำอุปกรณ์คอมพิวเตอร์เก่ามาเทิร์นรับเครดิตซื้อสินค้าใหม่หรือมือสอง LOOP Certified เพิ่มทันที 8%', 'trade_in_bonus', 0, 8.00, '/images/hero-pc.jpg'),
       ('RTX GPU Upgrade Month', 'โปรโมชั่นประจำเดือน อัปเกรดการ์ดจอลดเพิ่ม 5%', 'ลดพิเศษสำหรับหมวด GPU ทั้งของใหม่และ LOOP Certified', 'category_discount', 5.00, 0, '/images/gpu-rtx.jpg')`
    );

    await client.query(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount_amount, usage_limit, used_count)
       VALUES
       ('LOOP10', 'ส่วนลด 10% สำหรับสมาชิก LOOPCORE (สูงสุด 2,500 บาท)', 'percentage', 10, 3000, 2500, 500, 12),
       ('UPGRADE500', 'ลดทันที 500 บาท เมื่อช้อปครบ 5,000 บาท', 'fixed', 500, 5000, NULL, 300, 8),
       ('CERTIFIED7', 'ส่วนลด 7% สำหรับสินค้ามือสอง LOOP Certified', 'percentage', 7, 2000, 1800, 200, 5)`
    );

    // 7. SAMPLE ORDERS
    const sampleOrders = [
      { num: "LC-20261124-1001", custEmail: "kanya@example.com", sku: "LC-PC-APEX-LOOP", qty: 1, status: "delivered", payStatus: "paid", method: "bank_transfer", daysAgo: 6 },
      { num: "LC-20261126-1002", custEmail: "member@loopcore.th", sku: "LC-GPU-3080-USED", qty: 1, status: "shipped", payStatus: "paid", method: "promptpay_qr", daysAgo: 4 },
      { num: "LC-20261128-1003", custEmail: "narong@example.com", sku: "LC-CPU-9800X3D", qty: 1, status: "preparing", payStatus: "paid", method: "bank_transfer", daysAgo: 2 },
      { num: "LC-20261129-1004", custEmail: "member@loopcore.th", sku: "LC-RAM-DDR5-32G", qty: 1, status: "payment_review", payStatus: "pending_verification", method: "bank_transfer", daysAgo: 0 },
    ];

    for (const o of sampleOrders) {
      const pRow = productsSeed.find((x) => x.sku === o.sku);
      const subtotal = pRow.sale_price * o.qty;
      const totalCost = pRow.cost_price * o.qty;
      const ordRes = await client.query(
        `INSERT INTO orders (
           order_number, customer_id, shipping_address_snapshot,
           subtotal, shipping_fee, discount_amount, total_amount, total_cost,
           order_status, payment_status, created_at
         ) VALUES (
           $1, $2, $3, $4, 0, 0, $4, $5, $6, $7, NOW() - make_interval(days => $8::int)
         ) RETURNING id`,
        [
          o.num,
          customerIds[o.custEmail],
          JSON.stringify({
            recipient_name: "อรรถพล เกมเมอร์",
            phone: "089-555-1234",
            address_line: "88/24 หมู่บ้านเดอะลูป ซอยรัชดา 32 จตุจักร กรุงเทพมหานคร 10900",
          }),
          subtotal,
          totalCost,
          o.status,
          o.payStatus,
          o.daysAgo,
        ]
      );
      const oid = ordRes.rows[0].id;
      const itemRes = await client.query(
        `INSERT INTO order_items (
           order_id, product_id, product_name_snapshot, sku_snapshot, condition_type,
           quantity, unit_price, unit_cost, line_total, warranty_days, serial_number
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [
          oid,
          productIds[o.sku],
          pRow.name_th,
          pRow.sku,
          pRow.condition_type,
          o.qty,
          pRow.sale_price,
          pRow.cost_price,
          subtotal,
          pRow.warranty_days,
          `${pRow.sku}-SN1001`,
        ]
      );

      await client.query(
        `INSERT INTO payments (order_id, payment_method, amount, transfer_reference, status, paid_at, verified_at, verified_by)
         VALUES ($1, $2, $3, $4, $5, NOW() - make_interval(days => $6::int), $7, $8)`,
        [
          oid,
          o.method,
          subtotal,
          `REF-${o.num}`,
          o.payStatus === "paid" ? "verified" : "pending",
          o.daysAgo,
          o.payStatus === "paid" ? new Date() : null,
          o.payStatus === "paid" ? userIds["sales@loopcore.th"] : null,
        ]
      );

      await client.query(
        `INSERT INTO shipments (order_id, carrier, tracking_number, status, shipped_at)
         VALUES ($1, 'Kerry Express', $2, $3, $4)`,
        [
          oid,
          o.status === "shipped" || o.status === "delivered" ? `KRY${Math.floor(10000000 + Math.random() * 89999999)}` : null,
          o.status === "delivered" ? "delivered" : o.status === "shipped" ? "in_transit" : "pending",
          o.status === "shipped" || o.status === "delivered" ? new Date() : null,
        ]
      );

      if (o.payStatus === "paid") {
        await client.query(
          `INSERT INTO warranties (warranty_code, product_id, order_item_id, customer_id, serial_number, warranty_days, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW() + make_interval(days => $6::int))`,
          [
            `WRN-${o.num}`,
            productIds[o.sku],
            itemRes.rows[0].id,
            customerIds[o.custEmail],
            `${pRow.sku}-SN1001`,
            pRow.warranty_days,
          ]
        );
      }
    }

    // 8. TRADE-INS (2 seed rows without KYC national ID -> kyc_crypto_status = 'missing')
    const ti1 = await client.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, estimated_min_value, estimated_max_value,
         offered_cash_price, bonus_percent, offered_credit_price, payout_type, dropoff_method, inspection_notes, appraised_by,
         kyc_crypto_status
       ) VALUES (
         'TI-20261127-2001', $1, 'quoted', 9500, 11500, 10500, 8.00, 11340, 'store_credit', 'store_dropoff',
         'ตรวจสอบรูปถ่ายเบื้องต้นสภาพสวย มีกล่องครบ เสนอราคาพร้อมโบนัส Trade-in Credit +8%', $2, 'missing'
       ) RETURNING id`,
      [customerIds["member@loopcore.th"], userIds["tech@loopcore.th"]]
    );
    await client.query(
      `INSERT INTO trade_in_items (trade_in_id, device_category, brand, model, specs_text, condition_self_rating, has_box, has_receipt, photos)
       VALUES ($1, 'GPU', 'ASUS', 'ROG Strix RTX 3070 Ti 8GB', 'ใช้งานเล่นเกมอย่างเดียว ไม่เคยขุด ประกันเพิ่งหมด มีกล่องครบ', 'excellent', TRUE, TRUE, '["/images/gpu-rtx.jpg"]'::jsonb)`,
      [ti1.rows[0].id]
    );

    const ti2 = await client.query(
      `INSERT INTO trade_ins (
         request_number, customer_id, status, estimated_min_value, estimated_max_value,
         bonus_percent, payout_type, dropoff_method, kyc_crypto_status
       ) VALUES (
         'TI-20261129-2002', $1, 'submitted', 18000, 22000, 8.00, 'store_credit', 'courier_pickup', 'missing'
       ) RETURNING id`,
      [customerIds["kanya@example.com"]]
    );
    await client.query(
      `INSERT INTO trade_in_items (trade_in_id, device_category, brand, model, specs_text, condition_self_rating, has_box, has_receipt, photos)
       VALUES ($1, 'Notebook', 'ASUS ROG', 'ROG Zephyrus G14 RTX 4060', 'Ryzen 9 7940HS / 16GB / 1TB SSD สภาพ 95%', 'excellent', TRUE, FALSE, '["/images/hardware/notebook.jpg"]'::jsonb)`,
      [ti2.rows[0].id]
    );

    // 9. REPAIRS
    const rep1 = await client.query(
      `INSERT INTO repairs (
         repair_code, customer_id, service_type, device_description, symptom_description,
         appointment_date, appointment_slot, customer_budget, assigned_technician_id,
         parts_cost, labor_cost, quoted_total, status, technician_notes
       ) VALUES (
         'REP-20261128-3001', $1, 'cleaning', 'Custom PC i7-13700K + RTX 4070 Ti',
         'เครื่องร้อน 92°C เวลาเล่นเกม พัดลมดังมาก อยากล้างเครื่อง เปลี่ยนซิลิโคน และจัดสายใหม่',
         CURRENT_DATE, '13:00 - 15:00', 2500, $2, 650, 800, 1450, 'repairing',
         'กำลังเปลี่ยนซิลิโคน PTM7950 และล้างชุดหม้อน้ำ 360mm'
       ) RETURNING id`,
      [customerIds["member@loopcore.th"], userIds["tech@loopcore.th"]]
    );
    await client.query(
      `INSERT INTO repair_status_history (repair_id, previous_status, new_status, note, changed_by)
       VALUES
       ($1, NULL, 'received', 'รับเครื่องเข้า Lab พร้อมตรวจเช็กภายนอก', $2),
       ($1, 'received', 'diagnosing', 'ตรวจวัดอุณหภูมิ Full Load พบซิลิโคนเดิมแห้งและฝุ่นอุดตันหม้อน้ำ', $2),
       ($1, 'diagnosing', 'repairing', 'ลูกค้าอนุมัติราคา 1,450 บาท กำลังดำเนินการ', $2)`,
      [rep1.rows[0].id, userIds["tech@loopcore.th"]]
    );

    const rep2 = await client.query(
      `INSERT INTO repairs (
         repair_code, customer_id, service_type, device_description, symptom_description,
         appointment_date, appointment_slot, customer_budget, assigned_technician_id,
         parts_cost, labor_cost, quoted_total, status, technician_notes
       ) VALUES (
         'REP-20261129-3002', $1, 'custom_build', 'Custom Workstation & Gaming Build',
         'ประกอบเครื่องใหม่พร้อมลง Windows 11 Pro และปรับจูน Airflow + XMP/EXPO',
         CURRENT_DATE + 1, '10:00 - 12:00', 3000, $2, 0, 1500, 1500, 'received',
         'รอรับชิ้นส่วนจากลูกค้าตามเวลานัดหมาย'
       ) RETURNING id`,
      [customerIds["narong@example.com"], userIds["tech@loopcore.th"]]
    );
    await client.query(
      `INSERT INTO repair_status_history (repair_id, previous_status, new_status, note, changed_by)
       VALUES ($1, NULL, 'received', 'สร้างนัดหมายบริการประกอบคอมพิวเตอร์เรียบร้อย', $2)`,
      [rep2.rows[0].id, userIds["member@loopcore.th"]]
    );

    // 10. REVIEWS
    await client.query(
      `INSERT INTO reviews (product_id, customer_id, reviewer_name, rating, title, comment, is_verified_purchase, is_featured)
       VALUES
       ($1, $4, 'อรรถพล เกมเมอร์', 5, 'RTX 3080 มือสองสภาพเหมือนใหม่มาก!', 'ได้เครื่องพร้อมผลเทส FurMark 30 นาที เปลี่ยนซิลิโคนมาให้เรียบร้อย เย็นกว่าที่คิด มีประกัน LOOP Certified 90 วัน อุ่นใจสุดๆ', TRUE, TRUE),
       ($2, $5, 'กัญญา รัตนากร', 5, 'เอาของเก่ามา Trade-in ได้โบนัสเพิ่ม 8%', 'ประเมินราคาไวมาก ส่งเครื่องตรวจวันเดียวได้ Credit มาซื้อ APEX X1 เลย แถมช่างจัดสายเนียนมาก', TRUE, TRUE),
       ($3, $6, 'ณรงค์ฤทธิ์ พัฒนา', 5, 'PC Builder ใช้งานง่าย เช็ก Compatibility แม่นยำ', 'จัดสเปก AM5 ตอนแรกเกือบกด RAM DDR4 ผิด แต่ระบบแจ้งเตือนทันที สั่งประกอบครบชุดในคลิกเดียว', TRUE, TRUE)`,
      [
        productIds["LC-GPU-3080-USED"],
        productIds["LC-PC-APEX-LOOP"],
        productIds["LC-CPU-9800X3D"],
        customerIds["member@loopcore.th"],
        customerIds["kanya@example.com"],
        customerIds["narong@example.com"],
      ]
    );

    // 11. CMS BANNERS, ARTICLES, FAQS
    await client.query(
      `INSERT INTO cms_banners (title, title_th, subtitle, subtitle_th, cta_label, cta_url, image_url, placement, sort_order)
       VALUES
       ('Upgrade the Loop — Circular PC Tech Platform', 'อัปเกรดได้ ไม่ต้องทิ้ง — แพลตฟอร์มคอมพิวเตอร์ครบวงจร', 'Buy New & LOOP Certified Used Hardware, Custom PC Builder, Trade-in & Precision Repair Lab', 'ซื้อ ขาย เทิร์น อัปเกรด และซ่อมคอมพิวเตอร์มาตรฐานวิศวกรรม พร้อมการันตี LOOP Certified', 'เลือกซื้อสินค้า', '/shop', '/images/hero-pc.jpg', 'hero', 1),
       ('Trade-in Bonus +8% Credit', 'เทิร์นอุปกรณ์เก่า รับเครดิตเพิ่มทันที +8%', 'Instant estimate & verified store credit towards your next upgrade', 'ประเมินราคาไว เปลี่ยนฮาร์ดแวร์เก่าให้มีมูลค่า อัปเกรดสู่สเปกใหม่ได้คุ้มกว่า', 'ประเมินราคา Trade-in', '/trade-in', '/images/gpu-rtx.jpg', 'promo', 2)`
    );

    await client.query(
      `INSERT INTO cms_articles (slug, title, title_th, excerpt, content, category, cover_image_url)
       VALUES
       ('what-is-loop-certified-32-point-inspection', 'Inside the LOOP Certified 32-Point Hardware Lab', 'เจาะลึกมาตรฐาน LOOP Certified ตรวจเช็ก 32 จุดก่อนส่งมอบ', 'ทุกชิ้นส่วนมือสองผ่านการทดสอบ Stress Test, Thermal Imaging และทำความสะอาดระดับ Ultrasonic', 'LOOPCORE เชื่อว่าฮาร์ดแวร์มือสองคุณภาพสูงควรได้รับความมั่นใจเทียบเท่าของใหม่ ทุกชิ้นส่วนในโปรแกรม LOOP Certified ต้องผ่านการตรวจด้วยเครื่องมือเฉพาะทาง การทดสอบ FurMark / Prime95 / MemTest86 พร้อมระบุเกรด A, B, C ตามจริงและรับประกัน 7–90 วัน', 'Circular Tech', '/images/hardware/certified-rig.jpg'),
       ('how-to-upgrade-pc-with-trade-in-credit', 'How Trade-in Credit Helps You Upgrade Smarter', 'วิธีเปลี่ยนการ์ดจอเก่าเป็น RTX Series ใหม่ด้วย Trade-in Credit +8%', 'ไม่ต้องทิ้งอุปกรณ์เก่าไว้เฉยๆ ส่งประเมินออนไลน์ได้ใน 2 นาที', 'เพียงเลือกหมวดหมู่ กรอกรุ่นและสเปก อัปโหลดรูปจริง ทีมช่างจะตีราคาและมอบโบนัสเพิ่ม 5–10% เมื่อเลือกรับเป็น Trade-in Credit เพื่อใช้ลดราคาสินค้าในคำสั่งซื้อถัดไปได้ทันที', 'Upgrade Guide', '/images/gpu-rtx.jpg')`
    );

    await client.query(
      `INSERT INTO cms_faqs (question, question_th, answer, answer_th, category, sort_order)
       VALUES
       ('What does LOOP Certified cover?', 'สินค้ามือสอง LOOP Certified แตกต่างจากมือสองทั่วไปอย่างไร?', 'Every LOOP Certified product undergoes a 32-point diagnostic check, stress test, grading (A/B/C), and includes a 7–90 day warranty.', 'สินค้าทุกชิ้นผ่านการตรวจเช็ก 32 จุด ทดสอบ Stress Test จริง ทำความสะอาดเปลี่ยนซิลิโคนใหม่ ระบุเกรด A/B/C ชัดเจน และมีประกันร้าน 7–90 วัน', 'LOOP Certified', 1),
       ('How do I get extra Trade-in Credit?', 'รับโบนัส Trade-in Credit เพิ่ม 5–10% ได้อย่างไร?', 'Choose Store Credit payout when accepting your appraisal quote to receive the active campaign bonus automatically.', 'เมื่อเจ้าหน้าที่เสนอราคาแล้ว ให้เลือกรับเป็น Trade-in Credit (แทนเงินสด) ระบบจะบวกโบนัส 5–10% ตามแคมเปญปัจจุบันให้อัตโนมัติ', 'Trade-in', 2),
       ('How long does PC assembly & repair take?', 'บริการประกอบคอมพิวเตอร์และซ่อมใช้เวลากี่วัน?', 'Standard assembly takes 24 hours including BIOS/thermal stress testing. Repairs are quoted before any work proceeds.', 'งานประกอบใหม่พร้อมลงระบบและ Stress Test ใช้เวลา 1 วัน ส่วนงานซ่อมจะแจ้งประเมินราคาก่อนดำเนินการทุกครั้ง และติดตามสถานะได้แบบ Real-time', 'Repair & Service', 3)`
    );

    // 12. SETTINGS
    await client.query(
      `INSERT INTO settings (key, value, category, description)
       VALUES
       ('site_identity', '{"brand":"LOOPCORE","tagline_th":"อัปเกรดได้ ไม่ต้องทิ้ง","tagline_en":"Upgrade the Loop","phone":"รออัปเดตเบอร์โทรศัพท์ร้าน","line":"@loopcore","email":"support@loopcore.th","address":"อยู่ระหว่างอัปเดตที่อยู่หน้าร้าน (ติดต่อนัดหมายผ่าน LINE @loopcore)","hours":"ทุกวัน 10:30 - 20:30 น.","is_placeholder":true,"dbd_registered":false}'::jsonb, 'cms', 'Brand identity & contact info'),
       ('homepage_copy', '{"hero_badge":"อุปกรณ์คอมมือสองผ่านตรวจ Lab 32 จุด","hero_title_th":"อัปเกรดได้ ไม่ต้องทิ้ง","hero_subtitle_th":"แพลตฟอร์มคอมพิวเตอร์ครบวงจร ซื้อสินค้าใหม่ มือสอง LOOP Certified เกรด A/B/C จัดสเปกคอม เทิร์นของเก่า และซ่อมบำรุงพร้อมติดตามสถานะ","monthly_promo_title":"โปรโมชันอัปเกรด: เทิร์นของเก่ารับเครดิตเพิ่ม +8% และโค้ดลด LOOP10"}'::jsonb, 'cms', 'Editable homepage headline & copy'),
       ('shipping_config', '{"standard_fee":120,"free_shipping_threshold":3000,"express_fee":250}'::jsonb, 'commerce', 'Shipping fees and free-shipping threshold'),
       ('trade_in_campaign', '{"default_bonus_percent":8,"min_bonus":5,"max_bonus":10,"credit_expiry_days":180}'::jsonb, 'trade_in', 'Trade-in credit campaign configuration'),
       ('payment_accounts', '{"bank_name":"รอตั้งค่าธนาคารใน Admin Settings","account_name":"รอตั้งค่าชื่อบัญชีร้าน","account_number":"","promptpay_id":"","is_configured":false,"gateway_ready":false}'::jsonb, 'payment', 'Bank transfer & PromptPay details')`
    );

    // 13. NOTIFICATIONS & AUDIT LOGS
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type, link_url)
       VALUES
       ($1, 'ข้อเสนอราคา Trade-in พร้อมแล้ว!', 'คำขอ TI-20261127-2001 ได้รับการประเมิน ฿10,500 (รับ Trade-in Credit ฿11,340 +8%)', 'trade_in', '/account'),
       ($1, 'อัปเดตสถานะงานซ่อม REP-20261128-3001', 'สถานะเปลี่ยนเป็น: กำลังซ่อม — เปลี่ยนซิลิโคน PTM7950 และล้างหม้อน้ำ 360mm', 'repair', '/account'),
       ($2, 'มีคำสั่งซื้อรอตรวจสอบสลิป 1 รายการ', 'ออเดอร์ LC-20261129-1004 รอการยืนยันการชำระเงิน', 'order', '/admin/orders')`,
      [userIds["member@loopcore.th"], userIds["admin@loopcore.th"]]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, after_data)
       VALUES
       ($1, 'superadmin@loopcore.th', 'super_admin', 'SYSTEM_SEED_INITIALIZED', 'system', 'bootstrap', '{"products":26,"roles":6,"status":"ready"}'::jsonb)`,
      [userIds["superadmin@loopcore.th"]]
    );

    await client.query("COMMIT");
    console.log("LOOPCORE seed completed successfully!");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Seed failed:", err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();

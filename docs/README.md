# `docs/` — เอกสารประกอบการพัฒนา, ความปลอดภัย และกฎหมาย

สารบัญเอกสารหลักในโฟลเดอร์ `docs/` เรียงตามลำดับความสำคัญสำหรับทีมพัฒนาและ AI Agents:

| ลำดับ | ไฟล์ | เนื้อหาและการใช้งาน |
|---:|---|---|
| 1 | [`LOOPCORE_AGENT_HANDOVER.md`](LOOPCORE_AGENT_HANDOVER.md) | **จุดเริ่มต้นสำหรับ AI Agent ใหม่:** สรุปโปรเจคทั้งหมด สถาปัตยกรรม กฎเหล็ก บทบาทหน้าที่ และแผนพัฒนาต่อ |
| 2 | [`LAUNCH_COMPLIANCE_CHECKLIST.md`](LAUNCH_COMPLIANCE_CHECKLIST.md) | เช็กลิสต์ก่อนเปิดขายจริง 9 ข้อ (DBD, ใบอนุญาตค้าของเก่า, PDPA Hold, VAT, SEO, GA4, `/api/health`, OAuth Flag) + ขั้นตอนทดสอบจ่ายเงินจริงยอดเล็ก |
| 3 | [`SECURITY_KEYS.md`](SECURITY_KEYS.md) | มาตรฐานการสร้าง/สำรอง/หมุนเวียน `KYC_AES_KEY` และข้อห้ามเปลี่ยน `KYC_HMAC_PEPPER` รวมถึงนโยบาย `pg_dump` |
| 4 | [`LOOPCORE_V3_STANDARDS.md`](LOOPCORE_V3_STANDARDS.md) | มาตรฐานกลางด้านคำศัพท์ เกรดสินค้า และการออกแบบระบบ v3 |
| 5 | [`loopcore_upgrade_plan.md`](loopcore_upgrade_plan.md) | แผนการอัปเกรด UI/UX และโครงสร้างระบบที่ใช้ในรอบพัฒนาที่ผ่านมา (Reference ทางประวัติศาสตร์) |

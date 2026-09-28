-- เลิกให้เว็บสั่งจ่ายยา: ยาออกจากกล่องได้เฉพาะตอนมีคนกดปุ่มเขียวอยู่หน้ากล่อง
-- คำสั่งจ่ายยาที่ยังค้างอยู่ต้องไม่ถูกส่งให้กล่องอีก
UPDATE "DeviceCommand"
SET "status" = 'CANCELLED',
    "result" = 'ปิดการจ่ายยาจากเว็บแล้ว',
    "completed_at" = CURRENT_TIMESTAMP
WHERE "type" = 'DISPENSE' AND "status" IN ('PENDING', 'SENT');

-- ค่าเริ่มต้นเดิมคือ DISPENSE ถ้ามีที่ไหนสร้างคำสั่งโดยไม่ระบุชนิด จะกลายเป็นคำสั่งจ่ายยา
ALTER TABLE "DeviceCommand" ALTER COLUMN "type" SET DEFAULT 'BUZZ';

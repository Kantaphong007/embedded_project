#!/bin/sh
# ปรับโครงสร้างฐานข้อมูลให้ตรงกับ schema ก่อนเปิดรับ request
# migrate deploy รันเฉพาะ migration ที่ยังไม่เคยรัน จึงเรียกซ้ำทุกครั้งที่ container เริ่มได้อย่างปลอดภัย
set -e

echo "[entrypoint] กำลังปรับโครงสร้างฐานข้อมูล (prisma migrate deploy)..."
npx prisma migrate deploy

echo "[entrypoint] เริ่ม backend"
exec "$@"

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { IS_PRODUCTION, PORT, readCorsOrigins } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. CORS: อ่านจาก env เพื่อไม่ให้ production เปิดกว้างโดยไม่ตั้งใจ
  //    ESP32 ไม่ใช่เบราว์เซอร์จึงไม่ถูก CORS บังคับ การปิดตรงนี้ไม่กระทบอุปกรณ์
  app.enableCors({
    origin: readCorsOrigins(),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // 2. Enable Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // 3. ปิดการเชื่อมต่อฐานข้อมูลให้เรียบร้อยเมื่อ container ถูกสั่งหยุด
  app.enableShutdownHooks();

  // ต้อง bind 0.0.0.0 ไม่ใช่ localhost ไม่อย่างนั้น ESP32 หรือ container อื่นจะเรียกไม่ถึง
  await app.listen(PORT, '0.0.0.0');

  const base = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;
  console.log(`🚀 IoT Smart Pill Dispenser Backend listening on port ${PORT}`);
  console.log(`   โหมด: ${IS_PRODUCTION ? 'production' : 'development'}`);
  console.log('--- ESP32 endpoints (ยืนยันตัวตนด้วย header X-API-Key ของอุปกรณ์) ---');
  console.log(`⏰ ตั้งเวลา RTC          : GET  ${base}/api/device/time`);
  console.log(`📅 ตารางยา+คำสั่งค้าง    : GET  ${base}/api/device/sync`);
  console.log(`📨 ส่งผลการจ่ายยา        : POST ${base}/api/device/events`);
  console.log(`🏷️ ผูกยาจากการสแกน RFID : POST ${base}/api/medications/device-sync`);
  console.log(`📡 ช่องทางเดิม (legacy)  : POST ${base}/api/intake-logs`);
  console.log(`❤️ Health check          : GET  ${base}/api/health`);

  if (!IS_PRODUCTION) {
    console.log('ตั้ง SERVER_BASE_URL ใน secrets.h ของ ESP32 เป็น IP ของเครื่องนี้ในวง LAN (ไม่ใช่ localhost)');
  }
}
bootstrap();

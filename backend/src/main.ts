import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. Enable CORS for Vite Frontend & ESP32 Devices
  app.enableCors({
    origin: '*',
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

  const PORT = process.env.PORT || 3000;
  await app.listen(PORT);
  console.log(`🚀 IoT Smart Pill Dispenser Backend listening on http://localhost:${PORT}`);
  console.log(`📡 ESP32 Ingestion Endpoint: POST http://localhost:${PORT}/api/intake-logs`);
  console.log(`🏷️ ESP32 Device Sync Endpoint: POST http://localhost:${PORT}/api/medications/device-sync`);
}
bootstrap();

import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/** ใช้กับ healthcheck ของ Docker และการตรวจว่า deploy ขึ้นสำเร็จ ไม่ต้องยืนยันตัวตน */
@Controller('api/health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      // ตรวจว่าต่อฐานข้อมูลได้จริง ไม่ใช่แค่ process ยังอยู่
      await this.prisma.$queryRaw`SELECT 1`;
      return { ok: true, database: 'up', timestamp: new Date().toISOString() };
    } catch {
      throw new ServiceUnavailableException({ ok: false, database: 'down' });
    }
  }
}

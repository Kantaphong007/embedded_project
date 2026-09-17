import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * ยืนยันตัวตนของ ESP32 ด้วย API Key แบบเข้มงวด (ใช้กับ /api/device/* เท่านั้น)
 *
 * ต่างจาก ApiKeyGuard เดิมตรงที่ "ไม่มี key = ปฏิเสธ" เสมอ เพราะ endpoint กลุ่มนี้
 * เขียนข้อมูลการจ่ายยาจริงและรับคำสั่งขยับ Servo จึงปล่อยให้เรียกโดยไม่ยืนยันตัวตนไม่ได้
 */
@Injectable()
export class DeviceAuthGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const header = request.headers['x-api-key'];
    const apiKey = (Array.isArray(header) ? header[0] : header) || request.query?.api_key;

    if (!apiKey || typeof apiKey !== 'string') {
      throw new UnauthorizedException('ต้องส่ง X-API-Key ของอุปกรณ์มาด้วย');
    }

    const device = await this.prisma.device.findUnique({
      where: { api_key: apiKey },
    });

    if (!device) {
      throw new UnauthorizedException('ESP32 API Key ไม่ถูกต้อง');
    }

    request.device = device;
    return true;
  }
}

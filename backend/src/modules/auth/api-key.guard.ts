import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthGuard } from '@nestjs/passport';
import { IS_PRODUCTION } from '../../config/env';

@Injectable()
export class ApiKeyGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(private prisma: PrismaService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'] || request.body?.api_key || request.query?.api_key;

    // เว็บใช้ JWT; อุปกรณ์ใช้ API key. อนุญาต demo ที่ไม่ล็อกอินเฉพาะ development.
    if (!apiKey) {
      if (!IS_PRODUCTION && !request.headers.authorization) return true;
      return (await super.canActivate(context)) as boolean;
    }

    if (typeof apiKey !== 'string') {
      throw new UnauthorizedException('ESP32 API Key ไม่ถูกต้อง');
    }

    const device = await this.prisma.device.findFirst({
      where: { api_key: apiKey },
    });

    if (!device) {
      throw new UnauthorizedException('ESP32 API Key ไม่ถูกต้อง');
    }

    request.device = device;
    return true;
  }
}

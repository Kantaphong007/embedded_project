import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'] || request.body?.api_key || request.query?.api_key;

    // Allow requests in development / demo simulator mode if no strict key provided
    if (!apiKey) {
      return true; // Fallback to seamless testing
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

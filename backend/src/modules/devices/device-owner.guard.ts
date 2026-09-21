import { CanActivate, ExecutionContext, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DeviceOwnerGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    const id = req.params.deviceId || req.params.id;
    const device = req.user?.id && await this.prisma.device.findFirst({
      where: { user_id: req.user.id, OR: [{ id }, { mac_address: id }] }, select: { id: true },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่จับคู่กับบัญชีนี้');
    return true;
  }
}

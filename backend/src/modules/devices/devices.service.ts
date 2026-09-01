import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';

@Injectable()
export class DevicesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.device.findMany({
      include: {
        medications: true,
        _count: {
          select: { intake_logs: true },
        },
      },
    });
  }

  async findOne(id: string) {
    return this.prisma.device.findUnique({
      where: { id },
      include: { medications: true, intake_logs: true },
    });
  }

  async create(dto: CreateDeviceDto) {
    return this.prisma.device.upsert({
      where: { mac_address: dto.mac_address },
      update: { name: dto.name, status: dto.status || 'ONLINE' },
      create: {
        mac_address: dto.mac_address,
        name: dto.name,
        status: dto.status || 'ONLINE',
      },
    });
  }

  async updateStatus(id: string, status: string) {
    return this.prisma.device.update({
      where: { id },
      data: { status },
    });
  }
}

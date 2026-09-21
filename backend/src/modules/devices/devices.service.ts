import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { OFFLINE_AFTER_SEC } from '../device/device.service';
import { DEVICE_PUBLIC_SELECT } from './device-public';

@Injectable()
export class DevicesService {
  constructor(private prisma: PrismaService) {}

  /**
   * ESP32 ไม่มีทางแจ้งตอน "ดับ" ได้ สถานะออฟไลน์จึงคำนวณจาก last_seen_at ตอนอ่านข้อมูล
   * แทนการรอให้เครื่องรายงาน
   */
  private async sweepOffline() {
    const staleBefore = new Date(Date.now() - OFFLINE_AFTER_SEC * 1000);
    await this.prisma.device.updateMany({
      where: {
        status: 'ONLINE',
        OR: [{ last_seen_at: null }, { last_seen_at: { lt: staleBefore } }],
      },
      data: { status: 'OFFLINE' },
    });
  }

  async findAllForAdmin(role: string) {
    if (role !== 'ADMIN') throw new ForbiddenException('เฉพาะผู้ดูแลระบบเท่านั้น');
    await this.sweepOffline();
    return this.prisma.device.findMany({
      select: { ...DEVICE_PUBLIC_SELECT, user: { select: { id: true, name: true, email: true } } },
      orderBy: { created_at: 'desc' },
    });
  }

  async renameForAdmin(id: string, name: string, role: string) {
    if (role !== 'ADMIN') throw new ForbiddenException('เฉพาะผู้ดูแลระบบเท่านั้น');
    const device = await this.prisma.device.findUnique({ where: { id }, select: { id: true } });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
    return this.prisma.device.update({ where: { id }, data: { name }, select: DEVICE_PUBLIC_SELECT });
  }

  async findAll(userId: string, role: string) {
    await this.sweepOffline();
    return this.prisma.device.findMany({
      where: { user_id: userId },
      select: {
        ...DEVICE_PUBLIC_SELECT,
        medications: { where: { user_id: userId } },
        compartments: {
          include: { medication: { where: { user_id: userId } } },
          orderBy: { slot_number: 'asc' },
        },
        _count: {
          select: { intake_logs: { where: { medication: { user_id: userId } } } },
        },
      },
      orderBy: { created_at: 'asc' },
    });
  }

  async findOne(id: string, userId: string) {
    await this.sweepOffline();
    const device = await this.prisma.device.findFirst({
      where: { user_id: userId, OR: [{ id }, { mac_address: id }] },
      select: {
        ...DEVICE_PUBLIC_SELECT,
        medications: { where: { user_id: userId } },
        compartments: {
          include: { medication: { where: { user_id: userId }, include: { schedules: true } } },
          orderBy: { slot_number: 'asc' },
        },
        intake_logs: {
          where: { medication: { user_id: userId } },
          orderBy: { timestamp: 'desc' },
          take: 50,
          include: { medication: true },
        },
      },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
    return device;
  }

  async create(dto: CreateDeviceDto, userId: string, role: string) {
    if (role !== 'ADMIN') throw new ForbiddenException('เฉพาะผู้ดูแลระบบสามารถลงทะเบียนฮาร์ดแวร์ใหม่ได้');
    const existing = await this.prisma.device.findFirst({ where: { mac_address: { equals: dto.mac_address, mode: 'insensitive' } } });
    if (existing) throw new ConflictException('MAC นี้ลงทะเบียนแล้ว ให้ใช้ QR ของเครื่องเดิม');
    const device = await this.prisma.device.create({
      data: {
        mac_address: dto.mac_address,
        name: dto.name,
        status: 'OFFLINE',
      },
    });

    // กล่องยารุ่นนี้มี 3 ช่องเสมอ สร้างไว้ล่วงหน้าเพื่อให้เว็บจัดยาลงช่องได้ทันที
    for (let slot = 1; slot <= 3; slot++) {
      await this.prisma.compartment.upsert({
        where: { device_id_slot_number: { device_id: device.id, slot_number: slot } },
        update: {},
        create: { device_id: device.id, slot_number: slot },
      });
    }

    return device;
  }

  async updateStatus(id: string, status: string, userId: string) {
    const device = await this.prisma.device.findFirst({
      where: { user_id: userId, OR: [{ id }, { mac_address: id }] },
      select: { id: true },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    return this.prisma.device.update({
      where: { id: device.id },
      data: { status },
      select: DEVICE_PUBLIC_SELECT,
    });
  }
}

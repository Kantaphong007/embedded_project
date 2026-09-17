import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDeviceDto } from './dto/create-device.dto';
import { OFFLINE_AFTER_SEC } from '../device/device.service';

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

  async findAll() {
    await this.sweepOffline();
    return this.prisma.device.findMany({
      include: {
        medications: true,
        compartments: {
          include: { medication: true },
          orderBy: { slot_number: 'asc' },
        },
        _count: {
          select: { intake_logs: true },
        },
      },
      orderBy: { created_at: 'asc' },
    });
  }

  async findOne(id: string) {
    await this.sweepOffline();
    const device = await this.prisma.device.findFirst({
      where: { OR: [{ id }, { mac_address: id }] },
      include: {
        medications: true,
        compartments: {
          include: { medication: { include: { schedules: true } } },
          orderBy: { slot_number: 'asc' },
        },
        intake_logs: {
          orderBy: { timestamp: 'desc' },
          take: 50,
          include: { medication: true },
        },
      },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
    return device;
  }

  async create(dto: CreateDeviceDto) {
    const device = await this.prisma.device.upsert({
      where: { mac_address: dto.mac_address },
      update: { name: dto.name, ...(dto.status ? { status: dto.status } : {}) },
      create: {
        mac_address: dto.mac_address,
        name: dto.name,
        status: dto.status || 'OFFLINE',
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

  async updateStatus(id: string, status: string) {
    const device = await this.prisma.device.findFirst({
      where: { OR: [{ id }, { mac_address: id }] },
      select: { id: true },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    return this.prisma.device.update({
      where: { id: device.id },
      data: { status },
    });
  }
}

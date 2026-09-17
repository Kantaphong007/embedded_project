import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateIntakeLogDto } from './dto/create-intake-log.dto';

@Injectable()
export class IntakeLogsService {
  constructor(private prisma: PrismaService) {}

  /**
   * ช่องทางเดิมสำหรับ ESP32 / ตัวจำลองบนเว็บ
   * รับได้ทั้ง device id และ MAC address, ทั้ง medication id และ rfid_code
   */
  async create(dto: CreateIntakeLogDto, authenticatedDeviceId?: string) {
    const deviceId = await this.resolveDeviceId(dto.device_id, authenticatedDeviceId);
    const medicationId = await this.resolveMedicationId(dto.medication_id);

    const parsed = dto.timestamp ? new Date(dto.timestamp) : new Date();
    const timestamp = isNaN(parsed.getTime()) ? new Date() : parsed;

    return this.prisma.intakeLog.create({
      data: {
        device_id: deviceId,
        medication_id: medicationId,
        status: dto.status.toUpperCase(),
        timestamp,
        schedule_id: dto.schedule_id ?? null,
        slot_number: dto.slot_number ?? null,
        amount: dto.amount ?? null,
        source: dto.source ?? 'WEB',
      },
      include: {
        medication: true,
        device: true,
      },
    });
  }

  /** ค้นด้วย id หรือ MAC; ถ้าเป็น MAC ที่ยังไม่เคยเห็นให้ลงทะเบียนเครื่องใหม่พร้อม 3 ช่อง */
  private async resolveDeviceId(deviceIdOrMac: string, authenticatedDeviceId?: string) {
    // ถ้ายืนยันตัวตนด้วย API Key มาแล้ว ให้เชื่อ key มากกว่าค่าที่ส่งมาใน body
    if (authenticatedDeviceId) return authenticatedDeviceId;

    const existing = await this.prisma.device.findFirst({
      where: { OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }] },
      select: { id: true },
    });
    if (existing) return existing.id;

    if (!deviceIdOrMac.includes(':')) {
      throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
    }

    const created = await this.prisma.device.create({
      data: {
        mac_address: deviceIdOrMac,
        name: `กล่องยา ESP32 (${deviceIdOrMac.slice(-5)})`,
        status: 'ONLINE',
        last_seen_at: new Date(),
      },
    });

    for (let slot = 1; slot <= 3; slot++) {
      await this.prisma.compartment.upsert({
        where: { device_id_slot_number: { device_id: created.id, slot_number: slot } },
        update: {},
        create: { device_id: created.id, slot_number: slot },
      });
    }

    return created.id;
  }

  private async resolveMedicationId(medicationIdOrRfid: string) {
    const med = await this.prisma.medication.findFirst({
      where: { OR: [{ id: medicationIdOrRfid }, { rfid_code: medicationIdOrRfid }] },
      select: { id: true },
    });
    if (!med) throw new NotFoundException('ไม่พบข้อมูลยาที่ตรงกับรหัสที่ส่งมา');
    return med.id;
  }

  async updateStatus(id: string, status: string) {
    const log = await this.prisma.intakeLog.findUnique({ where: { id } });
    if (!log) throw new NotFoundException('ไม่พบประวัติการจ่ายยาที่ระบุ');

    return this.prisma.intakeLog.update({
      where: { id },
      data: { status: status.toUpperCase() },
      include: { medication: true, device: true },
    });
  }

  async findAll(startDate?: string, endDate?: string, medicationId?: string) {
    const where: any = {};

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) {
        where.timestamp.gte = new Date(startDate);
      }
      if (endDate) {
        where.timestamp.lte = new Date(endDate);
      }
    }

    if (medicationId) {
      where.medication_id = medicationId;
    }

    return this.prisma.intakeLog.findMany({
      where,
      include: {
        medication: true,
        device: true,
      },
      orderBy: { timestamp: 'desc' },
    });
  }

  async getSummaryToday() {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todayLogs = await this.prisma.intakeLog.findMany({
      where: {
        timestamp: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: { medication: true },
      orderBy: { timestamp: 'desc' },
    });

    const countOf = (...statuses: string[]) =>
      todayLogs.filter((l) => statuses.includes(l.status)).length;

    return {
      todayCount: todayLogs.length,
      dispensedCount: countOf('DISPENSED'),
      takenLateCount: countOf('TAKEN_LATE'),
      missedCount: countOf('MISSED'),
      skippedCount: countOf('SKIPPED'),
      failedCount: countOf('FAILED'),
      logs: todayLogs,
    };
  }
}

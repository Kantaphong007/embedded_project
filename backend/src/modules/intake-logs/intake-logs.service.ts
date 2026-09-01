import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateIntakeLogDto } from './dto/create-intake-log.dto';

@Injectable()
export class IntakeLogsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateIntakeLogDto) {
    // 1. ถ้าส่งมาเป็น mac_address ของ ESP32 ให้ค้นหา Device ID ก่อน
    let deviceId = dto.device_id;
    if (dto.device_id.includes(':')) {
      let device = await this.prisma.device.findUnique({
        where: { mac_address: dto.device_id },
      });
      if (!device) {
        device = await this.prisma.device.create({
          data: {
            mac_address: dto.device_id,
            name: `กล่องยา ESP32 (${dto.device_id.slice(-5)})`,
            status: 'ONLINE',
          },
        });
      }
      deviceId = device.id;
    }

    // 2. ถ้าส่งมาเป็น RFID code ของ Medication ให้ค้นหา Medication ID
    let medId = dto.medication_id;
    if (dto.medication_id.startsWith('RFID-') || dto.medication_id.length < 20) {
      const med = await this.prisma.medication.findFirst({
        where: {
          OR: [
            { id: dto.medication_id },
            { rfid_code: dto.medication_id },
          ],
        },
      });
      if (med) {
        medId = med.id;
      }
    }

    return this.prisma.intakeLog.create({
      data: {
        device_id: deviceId,
        medication_id: medId,
        status: dto.status.toUpperCase(),
        timestamp: dto.timestamp ? new Date(dto.timestamp) : new Date(),
      },
      include: {
        medication: true,
        device: true,
      },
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
    });

    const totalDispensed = todayLogs.filter((l) => l.status === 'DISPENSED').length;
    const totalMissed = todayLogs.filter((l) => l.status === 'MISSED').length;

    return {
      todayCount: todayLogs.length,
      dispensedCount: totalDispensed,
      missedCount: totalMissed,
      logs: todayLogs,
    };
  }
}

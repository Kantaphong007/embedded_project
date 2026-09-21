import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CompartmentsService {
  constructor(private prisma: PrismaService) {}

  // Get or initialize 3 compartment slots for a device
  async findByDevice(deviceIdOrMac: string, userId: string) {
    // Resolve device by ID or MAC address
    const device = await this.prisma.device.findFirst({
      where: {
        user_id: userId,
        OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }],
      },
    });

    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    // Ensure slots 1, 2, 3 exist
    for (let slot = 1; slot <= 3; slot++) {
      await this.prisma.compartment.upsert({
        where: {
          device_id_slot_number: {
            device_id: device.id,
            slot_number: slot,
          },
        },
        update: {},
        create: {
          device_id: device.id,
          slot_number: slot,
        },
      });
    }

    return this.prisma.compartment.findMany({
      where: { device_id: device.id },
      include: {
        medication: {
          where: { user_id: userId },
          include: {
            schedules: true,
          },
        },
      },
      orderBy: { slot_number: 'asc' },
    });
  }

  // Assign or unassign medication to a compartment slot
  async updateSlot(deviceIdOrMac: string, slotNumber: number, medicationId: string | null, userId: string) {
    if (slotNumber < 1 || slotNumber > 3) {
      throw new BadRequestException('กล่องยาอัจฉริยะรองรับช่องใส่ยาเฉพาะช่อง 1, 2, 3 เท่านั้น');
    }

    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findFirst({
        where: {
          user_id: userId,
          OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }],
        },
      });

      if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
      const owned = await tx.device.updateMany({ where: { id: device.id, user_id: userId }, data: { user_id: userId } });
      if (!owned.count) throw new NotFoundException('ไม่พบอุปกรณ์ที่จับคู่กับบัญชีนี้');

      // If medicationId provided, check if it's currently in another slot for this device
      if (medicationId) {
        const med = await tx.medication.findUnique({
          where: { id: medicationId, user_id: userId },
        });
        if (!med) throw new NotFoundException('ไม่พบข้อมูลยาในระบบ');

        // Clear existing slot if this medication is already assigned elsewhere
        await tx.compartment.updateMany({
          where: {
            device_id: device.id,
            medication_id: medicationId,
          },
          data: {
            medication_id: null,
          },
        });
      }

      if (medicationId) {
        await tx.medication.update({ where: { id: medicationId, user_id: userId }, data: { device_id: device.id } });
      }

      // Upsert target slot
      return tx.compartment.upsert({
        where: {
          device_id_slot_number: {
            device_id: device.id,
            slot_number: slotNumber,
          },
        },
        update: {
          medication_id: medicationId || null,
        },
        create: {
          device_id: device.id,
          slot_number: slotNumber,
          medication_id: medicationId || null,
        },
        include: {
          medication: {
            where: { user_id: userId },
            include: { schedules: true },
          },
        },
      });
    });
  }

  /**
   * ปิด/เปิดช่องชั่วคราวโดยไม่ต้องเอายาออก
   * ช่องที่ปิดอยู่จะถูกส่งไปให้ ESP32 เป็น active=false เครื่องจะไม่ปลุกและไม่จ่ายยาช่องนั้น
   */
  async toggleActive(deviceIdOrMac: string, slotNumber: number, isActive: boolean, userId: string) {
    if (slotNumber < 1 || slotNumber > 3) {
      throw new BadRequestException('กล่องยาอัจฉริยะรองรับช่องใส่ยาเฉพาะช่อง 1, 2, 3 เท่านั้น');
    }

    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findFirst({
        where: {
          user_id: userId,
          OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }],
        },
      });

      if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');
      const owned = await tx.device.updateMany({ where: { id: device.id, user_id: userId }, data: { user_id: userId } });
      if (!owned.count) throw new NotFoundException('ไม่พบอุปกรณ์ที่จับคู่กับบัญชีนี้');

      return tx.compartment.upsert({
        where: {
          device_id_slot_number: {
            device_id: device.id,
            slot_number: slotNumber,
          },
        },
        update: { is_active: isActive },
        create: {
          device_id: device.id,
          slot_number: slotNumber,
          is_active: isActive,
        },
        include: {
          medication: {
            where: { user_id: userId },
            include: { schedules: true },
          },
        },
      });
    });
  }
}

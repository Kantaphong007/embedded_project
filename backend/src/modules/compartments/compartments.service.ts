import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CompartmentsService {
  constructor(private prisma: PrismaService) {}

  // Get or initialize 3 compartment slots for a device
  async findByDevice(deviceIdOrMac: string) {
    // Resolve device by ID or MAC address
    const device = await this.prisma.device.findFirst({
      where: {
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
          include: {
            schedules: true,
          },
        },
      },
      orderBy: { slot_number: 'asc' },
    });
  }

  // Assign or unassign medication to a compartment slot
  async updateSlot(deviceIdOrMac: string, slotNumber: number, medicationId: string | null) {
    if (slotNumber < 1 || slotNumber > 3) {
      throw new BadRequestException('กล่องยาอัจฉริยะรองรับช่องใส่ยาเฉพาะช่อง 1, 2, 3 เท่านั้น');
    }

    const device = await this.prisma.device.findFirst({
      where: {
        OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }],
      },
    });

    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    // If medicationId provided, check if it's currently in another slot for this device
    if (medicationId) {
      const med = await this.prisma.medication.findUnique({
        where: { id: medicationId },
      });
      if (!med) throw new NotFoundException('ไม่พบข้อมูลยาในระบบ');

      // Clear existing slot if this medication is already assigned elsewhere
      await this.prisma.compartment.updateMany({
        where: {
          device_id: device.id,
          medication_id: medicationId,
        },
        data: {
          medication_id: null,
        },
      });
    }

    // Upsert target slot
    return this.prisma.compartment.upsert({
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
          include: { schedules: true },
        },
      },
    });
  }

  /**
   * ปิด/เปิดช่องชั่วคราวโดยไม่ต้องเอายาออก
   * ช่องที่ปิดอยู่จะถูกส่งไปให้ ESP32 เป็น active=false เครื่องจะไม่ปลุกและไม่จ่ายยาช่องนั้น
   */
  async toggleActive(deviceIdOrMac: string, slotNumber: number, isActive: boolean) {
    if (slotNumber < 1 || slotNumber > 3) {
      throw new BadRequestException('กล่องยาอัจฉริยะรองรับช่องใส่ยาเฉพาะช่อง 1, 2, 3 เท่านั้น');
    }

    const device = await this.prisma.device.findFirst({
      where: {
        OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }],
      },
    });

    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    return this.prisma.compartment.upsert({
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
          include: { schedules: true },
        },
      },
    });
  }
}

import { Account, medicationScope } from '../auth/account-scope';
import { DEVICE_PUBLIC_SELECT } from '../devices/device-public';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { DeviceSyncMedicationDto } from './dto/device-sync.dto';

@Injectable()
export class MedicationsService {
  constructor(private prisma: PrismaService) {}

  async findAll(account: Account) {
    return this.prisma.medication.findMany({
      where: medicationScope(account),
      include: {
        schedules: true,
        device: { select: DEVICE_PUBLIC_SELECT },
        compartment: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findOne(id: string, account: Account) {
    const med = await this.prisma.medication.findUnique({
      where: { id, AND: medicationScope(account) },
      include: { schedules: true, device: { select: DEVICE_PUBLIC_SELECT }, compartment: true, intake_logs: true },
    });
    if (!med) throw new NotFoundException('ไม่พบข้อมูลยาในระบบ');
    return med;
  }

  async create(dto: CreateMedicationDto, account: Account) {
    if (dto.device_id) {
      const device = await this.prisma.device.findFirst({ where: { id: dto.device_id, user_id: account.id } });
      if (!device) throw new NotFoundException("ไม่พบกล่องที่จับคู่กับบัญชีนี้");
    }
    // Build nested schedule create data from DTO and sort chronologically by scheduled_time
    const scheduleData = (dto.schedules || [])
      .map((s) => ({
        label: s.label || null,
        scheduled_time: s.scheduled_time,
        days_of_week: s.days_of_week || 'MON,TUE,WED,THU,FRI,SAT,SUN',
      }))
      .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

    return this.prisma.medication.create({
      data: {
        name: dto.name,
        pill_size_mm: dto.pill_size_mm,
        description: dto.description,
        amount_per_dose: dto.amount_per_dose ?? 1.0,
        meal_timing: dto.meal_timing || null,
        take_morning: dto.take_morning ?? false,
        take_noon: dto.take_noon ?? false,
        take_evening: dto.take_evening ?? false,
        take_bedtime: dto.take_bedtime ?? false,
        take_immediately_after: dto.take_immediately_after ?? false,
        before_meal_30_60_min: dto.before_meal_30_60_min ?? false,
        take_until_finished: dto.take_until_finished ?? false,
        drink_plenty_water: dto.drink_plenty_water ?? false,
        causes_drowsiness: dto.causes_drowsiness ?? false,
        avoid_milk_antacids: dto.avoid_milk_antacids ?? false,
        take_as_needed: dto.take_as_needed ?? false,
        do_not_use_after: dto.do_not_use_after ? new Date(dto.do_not_use_after) : null,
        rfid_code: dto.rfid_code || null,
        source: 'WEB',
        user_id: account.id,
        device_id: dto.device_id || null,
        // Auto-create schedules from frontend auto-calculated times
        schedules: {
          create: scheduleData,
        },
      },
      include: { schedules: true },
    });
  }

  async update(id: string, dto: CreateMedicationDto, account: Account) {
    const current = await this.findOne(id, account);

    const scheduleData = (dto.schedules || [])
      .map((s) => ({
        label: s.label || null,
        scheduled_time: s.scheduled_time,
        days_of_week: s.days_of_week || 'MON,TUE,WED,THU,FRI,SAT,SUN',
      }))
      .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

    // มื้อที่เวลาเดิมต้องเป็นมื้อเดิม (id เดิม) ห้ามลบแล้วสร้างใหม่
    // ประวัติการกินยาและกล่องอ้างมื้อด้วย id ถ้า id เปลี่ยน มื้อที่กินไปแล้ววันนี้จะกลายเป็น "ยังไม่กิน"
    // แล้วกล่องเตือนซ้ำ ผู้ป่วยอาจได้ยาซ้ำ แค่แก้ชื่อยาก็เกิดได้
    const unmatched = Array.isArray(current.schedules) ? [...current.schedules] : [];
    const toCreate: typeof scheduleData = [];
    for (const wanted of scheduleData) {
      // เวลาและวันตรงกันก่อน (มื้อเวลาเดียวกันคนละวันจะได้ไม่สลับ id กัน) แล้วค่อยดูแค่เวลา
      let index = unmatched.findIndex(
        (s) => s.scheduled_time === wanted.scheduled_time && s.days_of_week === wanted.days_of_week,
      );
      if (index < 0) index = unmatched.findIndex((s) => s.scheduled_time === wanted.scheduled_time);
      if (index < 0) {
        toCreate.push(wanted);
        continue;
      }
      const [kept] = unmatched.splice(index, 1);
      if (kept.label !== wanted.label || kept.days_of_week !== wanted.days_of_week) {
        await this.prisma.schedule.update({
          where: { id: kept.id },
          data: { label: wanted.label, days_of_week: wanted.days_of_week },
        });
      }
    }
    if (unmatched.length > 0) {
      await this.prisma.schedule.deleteMany({
        where: { medication_id: id, id: { in: unmatched.map((s) => s.id) } },
      });
    }

    return this.prisma.medication.update({
      where: { id },
      data: {
        user_id: account.id,
        name: dto.name,
        pill_size_mm: dto.pill_size_mm,
        description: dto.description,
        amount_per_dose: dto.amount_per_dose,
        meal_timing: dto.meal_timing,
        take_morning: dto.take_morning,
        take_noon: dto.take_noon,
        take_evening: dto.take_evening,
        take_bedtime: dto.take_bedtime,
        take_immediately_after: dto.take_immediately_after,
        before_meal_30_60_min: dto.before_meal_30_60_min,
        take_until_finished: dto.take_until_finished,
        drink_plenty_water: dto.drink_plenty_water,
        causes_drowsiness: dto.causes_drowsiness,
        avoid_milk_antacids: dto.avoid_milk_antacids,
        take_as_needed: dto.take_as_needed,
        do_not_use_after: dto.do_not_use_after ? new Date(dto.do_not_use_after) : null,
        // เพิ่มเฉพาะมื้อที่เวลาใหม่ มื้อเดิมถูกเก็บไว้ด้านบนแล้ว
        schedules: {
          create: toCreate,
        },
      },
      include: { schedules: true },
    });
  }

  async remove(id: string, account: Account) {
    await this.findOne(id, account);
    return this.prisma.medication.delete({ where: { id } });
  }

  /**
   * ESP32 สแกนซองยาแล้วส่ง rfid_code มาผูกกับเครื่อง
   * ยาที่มีอยู่แล้วจะถูกอัปเดตให้ชี้มาที่เครื่องนี้ ยาใหม่จะถูกสร้างเป็นรายการร่าง (ยังไม่มีตารางเวลา)
   */
  async deviceSync(dto: DeviceSyncMedicationDto, authenticatedDeviceId?: string) {
    const device = authenticatedDeviceId
      ? await this.prisma.device.findUnique({ where: { id: authenticatedDeviceId } })
      : await this.prisma.device.findUnique({ where: { mac_address: dto.mac_address } });

    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ กรุณาลงทะเบียนเครื่องก่อน');

    const existing = await this.prisma.medication.findUnique({
      where: { rfid_code: dto.rfid_code },
      include: { schedules: true, compartment: true },
    });

    if (!device.user_id || (existing && existing.user_id !== device.user_id)) {
      throw new NotFoundException('ไม่พบยาในบัญชีที่จับคู่กับกล่องนี้');
    }

    if (existing) {
      return this.prisma.medication.update({
        where: { id: existing.id },
        data: {
          device_id: device.id,
          ...(dto.name ? { name: dto.name } : {}),
        },
        include: { schedules: true, compartment: true },
      });
    }

    return this.prisma.medication.create({
      data: {
        name: dto.name || `ยาที่สแกนใหม่ (${dto.rfid_code})`,
        rfid_code: dto.rfid_code,
        device_id: device.id,
        user_id: device.user_id,
        source: 'ESP32_DEVICE',
      },
      include: { schedules: true, compartment: true },
    });
  }
}

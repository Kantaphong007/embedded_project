import { isTestIntake } from '../intake-logs/intake-note';
import { Account, medicationScope } from '../auth/account-scope';
import { DEVICE_PUBLIC_SELECT } from '../devices/device-public';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { DayCode, DAY_CODES, QueryScheduleDto } from './dto/query-schedule.dto';

const DEFAULT_DAYS = 'MON,TUE,WED,THU,FRI,SAT,SUN';

/** ระยะเวลาผ่อนผัน (นาที) หลังเลยเวลามื้อยาก่อนจะนับว่า "ขาดยา" */
const GRACE_MINUTES = 30;
/** ช่วงเวลาที่ยอมให้จับคู่ Log การจ่ายยาเข้ากับมื้อยาหนึ่งๆ (นาที) */
const MATCH_WINDOW_MINUTES = 120;

const MEDICATION_INCLUDE = {
  medication: {
    include: {
      device: { select: DEVICE_PUBLIC_SELECT },
      compartment: true,
    },
  },
} as const;

export type ScheduleStatus =
  | 'DISPENSED'
  | 'TAKEN_LATE'
  | 'MISSED'
  | 'DUE'
  | 'UPCOMING'
  | 'INACTIVE';

@Injectable()
export class SchedulesService {
  constructor(private prisma: PrismaService) {}

  // ---------- Helpers ----------

  /** แปลงรหัสวันจาก Date (0 = อาทิตย์) เป็นรหัส MON..SUN */
  private dayCodeOf(date: Date): DayCode {
    return DAY_CODES[(date.getDay() + 6) % 7];
  }

  private parseDays(days?: string | null): DayCode[] {
    if (!days) return [...DAY_CODES];
    const parsed = days
      .split(',')
      .map((d) => d.trim().toUpperCase())
      .filter((d): d is DayCode => (DAY_CODES as readonly string[]).includes(d));
    return parsed.length ? parsed : [...DAY_CODES];
  }

  private toMinutes(time: string): number {
    const [h, m] = (time || '').split(':').map((n) => parseInt(n, 10));
    return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
  }

  private async assertMedicationExists(medication_id: string, account: Account) {
    const med = await this.prisma.medication.findUnique({
      where: { id: medication_id, AND: medicationScope(account) },
      select: { id: true },
    });
    if (!med) throw new NotFoundException('ไม่พบข้อมูลยาที่ต้องการตั้งเวลาในระบบ');
  }

  /** เรียงมื้อยาตามเวลาจริง (นาที) ไม่ใช่การเรียงตามตัวอักษร */
  private sortByTime<T extends { scheduled_time: string }>(rows: T[]): T[] {
    return [...rows].sort(
      (a, b) => this.toMinutes(a.scheduled_time) - this.toMinutes(b.scheduled_time),
    );
  }

  // ---------- Queries ----------

  /** ตารางการจ่ายยาทั้งหมด (รองรับตัวกรอง ยา / อุปกรณ์ / วัน / คำค้น / การอยู่ในช่องจ่ายยา) */
  async findAll(query: QueryScheduleDto, account: Account) {
    const where: any = {};

    if (query.medication_id) where.medication_id = query.medication_id;
    if (query.day) where.days_of_week = { contains: query.day };

    const medicationWhere: any = { ...medicationScope(account) };
    if (query.device_id) medicationWhere.device_id = query.device_id;
    // "อยู่ในกล่อง" นับเฉพาะช่องที่เปิดใช้งานอยู่ ช่องที่ถูกปิดถือว่ายังจ่ายไม่ได้
    if (query.placement === 'IN_BOX') medicationWhere.compartment = { is: { is_active: true } };
    if (query.placement === 'STORAGE') medicationWhere.compartment = { is: null };
    if (Object.keys(medicationWhere).length) where.medication = medicationWhere;

    if (query.search) {
      where.OR = [
        { label: { contains: query.search, mode: 'insensitive' } },
        { medication: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const schedules = await this.prisma.schedule.findMany({
      where,
      include: MEDICATION_INCLUDE,
    });

    return this.sortByTime(schedules);
  }

  async findOne(id: string, account: Account) {
    const schedule = await this.prisma.schedule.findUnique({
      where: { id, medication: medicationScope(account) },
      include: MEDICATION_INCLUDE,
    });
    if (!schedule) throw new NotFoundException('ไม่พบมื้อยาที่ระบุในระบบ');
    return schedule;
  }

  async findByMedication(medication_id: string, account: Account) {
    await this.assertMedicationExists(medication_id, account);
    const schedules = await this.prisma.schedule.findMany({
      where: { medication_id },
      include: MEDICATION_INCLUDE,
    });
    return this.sortByTime(schedules);
  }

  /**
   * ตารางการจ่ายยารายสัปดาห์: 1 แถว = 1 เวลา, 1 ช่อง = มื้อยาของวันนั้น
   * ใช้แสดงผลหน้า "ตารางการจ่ายยาทั้งหมด" บนเว็บ
   */
  async getTimetable(query: QueryScheduleDto, account: Account) {
    const schedules = await this.findAll(query, account);

    const timeKeys = Array.from(new Set(schedules.map((s) => s.scheduled_time))).sort(
      (a, b) => this.toMinutes(a) - this.toMinutes(b),
    );

    const rows = timeKeys.map((time) => {
      const atTime = schedules.filter((s) => s.scheduled_time === time);
      const cells: Record<string, any[]> = {};

      for (const day of DAY_CODES) {
        cells[day] = atTime
          .filter((s) => this.parseDays(s.days_of_week).includes(day))
          .map((s) => ({
            schedule_id: s.id,
            medication_id: s.medication_id,
            medication_name: s.medication?.name ?? 'ไม่ทราบชื่อยา',
            label: s.label,
            amount_per_dose: s.medication?.amount_per_dose ?? 1,
            meal_timing: s.medication?.meal_timing ?? null,
            slot_number: s.medication?.compartment?.slot_number ?? null,
            in_box: Boolean(s.medication?.compartment?.is_active),
          }));
      }

      return {
        scheduled_time: time,
        total_doses: atTime.reduce(
          (sum, s) =>
            sum +
            this.parseDays(s.days_of_week).length * (s.medication?.amount_per_dose ?? 1),
          0,
        ),
        cells,
      };
    });

    const perDay: Record<string, number> = {};
    for (const day of DAY_CODES) {
      perDay[day] = rows.reduce((sum, r) => sum + r.cells[day].length, 0);
    }

    return {
      days: [...DAY_CODES],
      rows,
      summary: {
        total_schedules: schedules.length,
        total_medications: new Set(schedules.map((s) => s.medication_id)).size,
        total_time_slots: timeKeys.length,
        in_box_medications: new Set(
          schedules
            .filter((s) => s.medication?.compartment?.is_active)
            .map((s) => s.medication_id),
        ).size,
        doses_per_day: perDay,
        weekly_doses: Object.values(perDay).reduce((a, b) => a + b, 0),
      },
    };
  }

  /**
   * แผนการจ่ายยาของวันที่ระบุ (ค่าเริ่มต้น = วันนี้)
   * จับคู่มื้อยากับ IntakeLog จริงเพื่อสรุปสถานะรายมื้อ
   */
  async getDailyPlan(dateStr: string | undefined, query: QueryScheduleDto, account: Account) {
    const baseDate = dateStr ? new Date(dateStr) : new Date();
    if (isNaN(baseDate.getTime())) {
      throw new NotFoundException('รูปแบบวันที่ไม่ถูกต้อง');
    }

    const dayCode = this.dayCodeOf(baseDate);
    const schedules = await this.findAll({ ...query, day: dayCode }, account);

    const startOfDay = new Date(baseDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(baseDate);
    endOfDay.setHours(23, 59, 59, 999);

    const logs = await this.prisma.intakeLog.findMany({
      where: { medication: medicationScope(account), timestamp: { gte: startOfDay, lte: endOfDay } },
      orderBy: { timestamp: 'asc' },
    });

    const now = new Date();
    const isPastDay = endOfDay.getTime() < now.getTime();
    const isFutureDay = startOfDay.getTime() > now.getTime();
    const usedLogIds = new Set<string>();

    const items = schedules.map((s) => {
      const scheduledAt = new Date(startOfDay);
      scheduledAt.setMinutes(this.toMinutes(s.scheduled_time));

      // จับคู่ Log ที่ใกล้เวลามื้อยานี้ที่สุด และยังไม่ถูกใช้กับมื้ออื่น
      const candidate = logs
        .filter(
          (l) =>
            !isTestIntake(l) &&
            l.medication_id === s.medication_id &&
            !usedLogIds.has(l.id) &&
            Math.abs(l.timestamp.getTime() - scheduledAt.getTime()) <=
              MATCH_WINDOW_MINUTES * 60 * 1000,
        )
        .sort(
          (a, b) =>
            Math.abs(a.timestamp.getTime() - scheduledAt.getTime()) -
            Math.abs(b.timestamp.getTime() - scheduledAt.getTime()),
        )[0];

      if (candidate) usedLogIds.add(candidate.id);

      const inBox = Boolean(s.medication?.compartment?.is_active);
      let status: ScheduleStatus;

      if (candidate) {
        status = candidate.status as ScheduleStatus;
      } else if (!inBox) {
        status = 'INACTIVE'; // ยังไม่ได้ใส่ยาลงช่องจ่ายยา จึงยังจ่ายไม่ได้
      } else if (isFutureDay) {
        status = 'UPCOMING';
      } else if (isPastDay) {
        status = 'MISSED';
      } else if (now.getTime() > scheduledAt.getTime() + GRACE_MINUTES * 60 * 1000) {
        status = 'MISSED';
      } else if (now.getTime() >= scheduledAt.getTime()) {
        status = 'DUE';
      } else {
        status = 'UPCOMING';
      }

      return {
        schedule_id: s.id,
        medication_id: s.medication_id,
        medication: s.medication,
        label: s.label,
        scheduled_time: s.scheduled_time,
        scheduled_at: scheduledAt.toISOString(),
        amount_per_dose: s.medication?.amount_per_dose ?? 1,
        slot_number: s.medication?.compartment?.slot_number ?? null,
        in_box: inBox,
        status,
        log_id: candidate?.id ?? null,
        log_timestamp: candidate?.timestamp?.toISOString() ?? null,
      };
    });

    const countOf = (...statuses: ScheduleStatus[]) =>
      items.filter((i) => statuses.includes(i.status)).length;

    const done = countOf('DISPENSED', 'TAKEN_LATE');
    const missed = countOf('MISSED');
    const settled = done + missed;

    return {
      date: startOfDay.toISOString(),
      day_of_week: dayCode,
      items,
      summary: {
        total: items.length,
        dispensed: countOf('DISPENSED'),
        taken_late: countOf('TAKEN_LATE'),
        missed,
        due: countOf('DUE'),
        upcoming: countOf('UPCOMING'),
        inactive: countOf('INACTIVE'),
        compliance_rate: settled > 0 ? Math.round((done / settled) * 100) : 100,
      },
    };
  }

  // ---------- Mutations ----------

  async create(dto: CreateScheduleDto, account: Account) {
    await this.assertMedicationExists(dto.medication_id, account);
    return this.prisma.schedule.create({
      data: {
        medication_id: dto.medication_id,
        label: dto.label ?? null,
        scheduled_time: dto.scheduled_time,
        days_of_week: dto.days_of_week || DEFAULT_DAYS,
      },
      include: MEDICATION_INCLUDE,
    });
  }

  async update(id: string, dto: UpdateScheduleDto, account: Account) {
    await this.findOne(id, account);
    return this.prisma.schedule.update({
      where: { id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label || null } : {}),
        ...(dto.scheduled_time !== undefined ? { scheduled_time: dto.scheduled_time } : {}),
        ...(dto.days_of_week !== undefined ? { days_of_week: dto.days_of_week } : {}),
      },
      include: MEDICATION_INCLUDE,
    });
  }

  async remove(id: string, account: Account) {
    await this.findOne(id, account);
    return this.prisma.schedule.delete({ where: { id } });
  }
}

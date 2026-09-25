import { isTestIntake } from '../intake-logs/intake-note';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { Device } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DAY_CODES, DayCode } from '../schedules/dto/query-schedule.dto';
import { SyncDeviceDto } from './dto/sync-device.dto';
import { WaitDeviceDto } from './dto/wait-device.dto';
import { ChangeBus, changeBus } from './change-bus';
import { DeviceEventBatchDto, DeviceEventDto } from './dto/device-event.dto';
import { CreateDispenseCommandDto } from './dto/dispense-command.dto';

/** ผ่อนผันหลังเลยเวลามื้อยา ก่อนนับว่า "ขาดยา" (ต้องตรงกับ schedules.service) */
export const GRACE_MINUTES = 30;
/** ช่วงเวลาที่ยอมให้จับคู่ log กับมื้อยาหนึ่งๆ */
const MATCH_WINDOW_MINUTES = 120;
/**
 * รอบ polling ปกติของ ESP32
 *
 * แก้ตารางบนเว็บแล้วจอของกล่องต้องเปลี่ยนภายในไม่กี่วินาที (เดิม 60 วินาที ผู้ใช้เห็นว่าไม่อัปเดต)
 * กล่องคุยกับ server ใน task เบื้องหลัง การถามถี่จึงไม่ทำให้ปุ่มหรือจอค้าง
 */
const POLL_INTERVAL_SEC = 5;
/** ถ้ามีคำสั่งค้างอยู่ ให้เครื่องกลับมาถามถี่ขึ้น */
const POLL_INTERVAL_BUSY_SEC = 2;
/**
 * กล่องรุ่นที่เก็บตารางในเครื่อง (schema 2) รู้การเปลี่ยนแปลงทันทีผ่าน /wait อยู่แล้ว
 * sync เต็มรอบนี้มีไว้เป็นตาข่ายรองรับ เผื่อการแจ้งเตือนหายระหว่างทาง
 */
const FULL_SYNC_INTERVAL_SEC = 300;
/** คำสั่งที่ส่งไปแล้วแต่ไม่มีผลกลับใน 15 นาที ถือว่าหมดอายุ */
const COMMAND_TTL_MINUTES = 15;
/** ไม่ได้ยินจากเครื่องเกินเท่านี้ ถือว่าออฟไลน์ */
export const OFFLINE_AFTER_SEC = 180;
/** จำนวนคำสั่งสูงสุดที่ส่งให้เครื่องต่อหนึ่งรอบ sync */
const MAX_COMMANDS_PER_SYNC = 5;

type SyncDose = {
  schedule_id: string;
  time: string;
  minutes: number;
  label: string | null;
  done: boolean;
  /** schema 2: วันที่ต้องกิน เช่น "MON,WED,FRI" หรือ "" = ทุกวัน */
  days?: string;
};

@Injectable()
export class DeviceService {
  private readonly logger = new Logger(DeviceService.name);
  /** เปลี่ยนได้ในเทสต์ ปกติใช้ตัวเดียวกับที่ Prisma เคาะ */
  bus: ChangeBus = changeBus;

  constructor(private prisma: PrismaService) {}

  // ---------- Helpers ----------

  private dayCodeOf(date: Date): DayCode {
    return DAY_CODES[(date.getDay() + 6) % 7];
  }

  private toMinutes(time: string): number {
    const [h, m] = (time || '').split(':').map((n) => parseInt(n, 10));
    return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
  }

  private matchesDay(daysOfWeek: string | null, day: DayCode): boolean {
    if (!daysOfWeek) return true;
    const parsed = daysOfWeek
      .split(',')
      .map((d) => d.trim().toUpperCase())
      .filter((d) => (DAY_CODES as readonly string[]).includes(d));
    return parsed.length === 0 || parsed.includes(day);
  }

  /**
   * ชื่อยาสำหรับจอ LCD
   *
   * จอ HD44780 แสดงภาษาไทยไม่ได้ จึงต้องเลือกเฉพาะส่วนที่เป็นอักษรละติน
   * เช่น "พาราเซตามอล (Paracetamol)" -> "Paracetamol"
   * ถ้าชื่อยาไม่มีอักษรละตินเลย ให้ใช้หมายเลขช่องแทนเพื่อไม่ให้จอขึ้นอักขระเพี้ยน
   *
   * ส่งได้ถึง 32 ตัวอักษร (ยาวกว่าความกว้างจอ 16) เพราะฝั่งอุปกรณ์เลื่อนข้อความวนได้
   * ถ้าตัดเหลือ 16 ตั้งแต่ที่นี่ ผู้ใช้จะไม่มีวันเห็นชื่อยาเต็ม
   */
  private lcdName(name: string, slotNumber: number): string {
    const candidates = (name || '')
      .split(/[^ -~]+/) // ตัดตรงอักขระที่ไม่ใช่ ASCII ที่พิมพ์ได้
      .map((part) => part.replace(/[()[\]{}]/g, ' ').trim())
      .filter((part) => /[A-Za-z0-9]/.test(part));

    const best = candidates.sort((a, b) => b.length - a.length)[0];

    // ชื่อยาที่ไม่มีอักษรละตินเลย (ภาษาไทยล้วน) แสดงบนจอ HD44780 ไม่ได้
    // จึงใช้หมายเลขช่องแทน ผู้ใช้ดูคู่กับหน้าเว็บที่แสดงชื่อเต็มได้
    if (!best) return `Slot ${slotNumber}`;

    // ตัดให้พอดีกับ Slot::name ใน schedule_store.h (34 ไบต์) และ LCD_MARQUEE_MAX_TEXT
    return best.length > 32 ? best.slice(0, 32).trim() : best;
  }

  private startOfDay(date: Date): Date {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** ใส่ namespace ให้ event_id ด้วย device เพื่อไม่ให้เครื่องคนละตัวชนกัน */
  private scopedEventId(deviceId: string, eventId: string): string {
    return `${deviceId}:${eventId}`;
  }

  // ---------- Sync (เว็บ -> ฮาร์ดแวร์) ----------

  /**
   * Payload เดียวที่ ESP32 ต้องใช้ทั้งหมด: เวลาปัจจุบันสำหรับตั้ง RTC,
   * ตารางยาของ "วันนี้" แยกตามช่อง และคำสั่งที่เว็บฝากไว้
   */
  async sync(device: Device, dto: SyncDeviceDto = {}) {
    const now = new Date();

    const updated = await this.prisma.device.update({
      where: { id: device.id },
      data: {
        status: 'ONLINE',
        last_seen_at: now,
        ...(dto.firmware_version ? { firmware_version: dto.firmware_version } : {}),
        ...(dto.ip_address ? { ip_address: dto.ip_address } : {}),
        ...(dto.rssi !== undefined ? { rssi: dto.rssi } : {}),
      },
    });

    const { slots, dayCode, tzOffset, configVersion, stateVersion } = await this.snapshot(updated, dto, now);
    const commands = updated.user_id ? await this.claimCommands(device.id, updated.user_id, now) : [];
    const weekly = dto.schema === '2';

    return {
      ok: true,
      server_time: now.toISOString(),
      utc_epoch: Math.floor(now.getTime() / 1000),
      // epoch ที่บวก timezone แล้ว: firmware เขียนลง DS1307 ได้ตรงๆ โดยไม่ต้องคำนวณเอง
      local_epoch: Math.floor(now.getTime() / 1000) + tzOffset * 60,
      tz_offset_minutes: tzOffset,
      day_of_week: dayCode,
      device: {
        id: updated.id,
        name: updated.name,
        grace_minutes: GRACE_MINUTES,
      },
      next_poll_sec: commands.length ? POLL_INTERVAL_BUSY_SEC : weekly ? FULL_SYNC_INTERVAL_SEC : POLL_INTERVAL_SEC,
      config_version: configVersion,
      // เปลี่ยนเมื่อสิ่งที่กล่องเห็นเปลี่ยน กล่องส่งค่านี้กลับมาที่ /wait
      state_version: stateVersion,
      slots,
      commands,
    };
  }

  /**
   * สิ่งที่กล่องควรเห็นตอนนี้ ใช้ร่วมกันระหว่าง sync กับ wait เวอร์ชันจึงคำนวณตรงกันเสมอ
   * ไม่เขียนอะไรลงฐานข้อมูล (wait เรียกซ้ำได้โดยไม่มีผลข้างเคียง)
   */
  private async snapshot(updated: Device, dto: SyncDeviceDto, now: Date) {
    const weekly = dto.schema === '2';
    const tzOffset = updated.timezone_offset ?? 420;
    const dayCode = this.dayCodeOf(now);
    const startOfDay = this.startOfDay(now);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 3600 * 1000 - 1);

    const compartments = await this.prisma.compartment.findMany({
      where: { device_id: updated.id },
      include: { medication: { include: { schedules: true } } },
      orderBy: { slot_number: 'asc' },
    });

    const todayLogs = await this.prisma.intakeLog.findMany({
      where: { device_id: updated.id, timestamp: { gte: startOfDay, lte: endOfDay } },
      select: { schedule_id: true, medication_id: true, timestamp: true, status: true, note: true },
    });

    const slots = compartments.map((c) => {
      const med = c.medication;
      if (!med || !updated.user_id || med.user_id !== updated.user_id) {
        return {
          slot: c.slot_number,
          active: false,
          medication_id: null,
          name: '',
          full_name: '',
          amount_per_dose: 0,
          pill_size_mm: null,
          meal_timing: null,
          doses: [] as SyncDose[],
        };
      }

      const doses: SyncDose[] = med.schedules
        .filter((s) => weekly || this.matchesDay(s.days_of_week, dayCode))
        .map((s) => {
          const scheduledAt = new Date(startOfDay);
          scheduledAt.setMinutes(this.toMinutes(s.scheduled_time));

          // มื้อนี้มี log แล้วหรือยัง ใช้กันไม่ให้ปลุกซ้ำหลัง ESP32 รีบูตกลางวัน
          // มื้อที่ไม่ใช่ของวันนี้ (มีเฉพาะ schema 2) ยังไม่ถึงวัน จึงยังไม่ถือว่ากินแล้ว
          const done = this.matchesDay(s.days_of_week, dayCode) && todayLogs.filter(l => dto.dry_run === 'true' || !isTestIntake(l)).some(
            (l) =>
              l.schedule_id === s.id ||
              (l.schedule_id === null &&
                l.medication_id === med.id &&
                Math.abs(l.timestamp.getTime() - scheduledAt.getTime()) <=
                  MATCH_WINDOW_MINUTES * 60 * 1000),
          );

          return {
            schedule_id: s.id,
            time: s.scheduled_time,
            minutes: this.toMinutes(s.scheduled_time),
            label: s.label,
            done,
            ...(weekly ? { days: this.normalizeDays(s.days_of_week) } : {}),
          };
        })
        .sort((a, b) => a.minutes - b.minutes);

      return {
        slot: c.slot_number,
        active: Boolean(updated.user_id) && c.is_active,
        medication_id: med.id,
        name: this.lcdName(med.name, c.slot_number),
        full_name: med.name,
        amount_per_dose: med.amount_per_dose,
        // กล่องใช้เลือกช่องปล่อยยาบนจาน: 8/13/15 = ทรงกลม, 25 = ทรงรี/แคปซูล, null = ไม่ระบุ
        pill_size_mm: med.pill_size_mm ?? null,
        meal_timing: med.meal_timing,
        doses,
      };
    });

    const configVersion = this.configVersion(slots);
    const stateVersion = this.stateVersion(configVersion, slots, tzOffset, dayCode);
    return { slots, dayCode, tzOffset, configVersion, stateVersion };
  }

  /**
   * ถือสายไว้จนกว่าสิ่งที่กล่องเห็นจะเปลี่ยน มีคำสั่งใหม่ หรือหมดเวลา
   * ถ้า state ที่กล่องถือมาเก่าอยู่แล้ว ตอบทันทีโดยไม่ต้องรอ
   */
  async wait(device: Device, dto: WaitDeviceDto = {}, signal?: AbortSignal) {
    const timeoutMs = Math.min(Math.max(dto.timeout_sec ?? 20, 1), 25) * 1000;
    const deadline = Date.now() + timeoutMs;

    // ระหว่างรอก็ถือว่าออนไลน์ หน้าเว็บจะไม่ขึ้นว่ากล่องหลุด
    await this.prisma.device.update({ where: { id: device.id }, data: { status: 'ONLINE', last_seen_at: new Date() } });

    for (;;) {
      // จดรุ่นก่อนตรวจ การเปลี่ยนที่เกิดระหว่างตรวจจะทำให้ waitForChange คืนทันที ไม่หลุดรอบ
      const generation = this.bus.generation;
      const current = await this.peek(device.id, dto);
      if (current.pendingCommands > 0 || current.stateVersion !== dto.state) {
        return { ok: true, changed: true, state_version: current.stateVersion, pending_commands: current.pendingCommands };
      }
      const remaining = deadline - Date.now();
      if (remaining <= 0 || signal?.aborted) {
        return { ok: true, changed: false, state_version: current.stateVersion, pending_commands: 0 };
      }
      await this.bus.waitForChange(generation, remaining, signal);
    }
  }

  /** สถานะปัจจุบันของกล่องแบบไม่เขียนอะไรเลย (ไม่รับคำสั่งแทนกล่อง ไม่แก้ last_seen) */
  private async peek(deviceId: string, dto: WaitDeviceDto) {
    const device = await this.prisma.device.findUnique({ where: { id: deviceId } });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์');
    const { stateVersion } = await this.snapshot(device, { schema: '2', dry_run: dto.dry_run }, new Date());
    // นับเฉพาะ PENDING: คำสั่งที่ SENT แล้วถูกส่งซ้ำทุก sync จนกล่องรายงานผล
    // ถ้านับ SENT ด้วย wait จะตอบ "เปลี่ยน" ตลอด แล้วกล่องจะวนถามรัวไม่หยุด
    const pendingCommands = device.user_id
      ? await this.prisma.deviceCommand.count({
          where: { device_id: deviceId, user_id: device.user_id, status: 'PENDING' },
        })
      : 0;
    return { stateVersion, pendingCommands };
  }

  /** เปลี่ยนเมื่อมื้อไหนถูกบันทึกว่ากินแล้วด้วย (ญาติกดบนเว็บ) กล่องต้องหยุดเตือนมื้อนั้น */
  private stateVersion(configVersion: string, slots: { doses: SyncDose[] }[], tzOffset: number, dayCode: string): string {
    const done = slots
      .flatMap((s) => s.doses.filter((d) => d.done).map((d) => d.schedule_id))
      .sort()
      .join(',');
    return createHash('sha1').update(`${configVersion}|${done}|${tzOffset}|${dayCode}`).digest('hex').slice(0, 8);
  }

  /** รูปแบบเดียวกันเสมอ เรียงตามสัปดาห์ "" = ทุกวัน (ตรงกับ matchesDay ที่ไม่ระบุ = ทุกวัน) */
  private normalizeDays(daysOfWeek: string | null): string {
    if (!daysOfWeek) return '';
    const parsed = new Set(daysOfWeek.split(',').map((d) => d.trim().toUpperCase()));
    const days = DAY_CODES.filter((d) => parsed.has(d));
    return days.length === 0 || days.length === DAY_CODES.length ? '' : days.join(',');
  }

  /** ลายนิ้วมือของตารางยา ให้ firmware รู้ว่าตารางเปลี่ยนโดยไม่ต้องเทียบทีละมื้อ */
  private configVersion(
    slots: {
      slot: number;
      active: boolean;
      medication_id: string | null;
      name: string;
      amount_per_dose: number;
      pill_size_mm: number | null;
      meal_timing: string | null;
      doses: SyncDose[];
    }[],
  ): string {
    // ต้องครอบทุกอย่างที่กล่องแสดงหรือใช้ ไม่งั้นแก้ชื่อยาหรือขนาดยาแล้วเวอร์ชันไม่เปลี่ยน
    const seed = slots
      .map(
        (s) =>
          `${s.slot}:${s.active ? 1 : 0}:${s.medication_id ?? '-'}:${s.name}:${s.amount_per_dose}:` +
          `${s.pill_size_mm ?? '-'}:${s.meal_timing ?? '-'}:` +
          s.doses.map((d) => `${d.schedule_id}@${d.time}${d.days !== undefined ? '#' + d.days : ''}`).join('|'),
      )
      .join(';');
    return createHash('sha1').update(seed).digest('hex').slice(0, 8);
  }

  /** ดึงคำสั่งที่ค้างให้เครื่อง พร้อมหมดอายุคำสั่งที่ส่งไปแล้วแต่ไม่มีผลกลับ */
  private async claimCommands(deviceId: string, userId: string, now: Date) {
    const expiredBefore = new Date(now.getTime() - COMMAND_TTL_MINUTES * 60 * 1000);
    await this.prisma.deviceCommand.updateMany({
      where: {
        device_id: deviceId,
        status: { in: ['PENDING', 'SENT'] },
        created_at: { lt: expiredBefore },
      },
      data: {
        status: 'EXPIRED',
        result: 'หมดอายุก่อนอุปกรณ์มารับคำสั่ง',
        completed_at: now,
      },
    });

    const pending = await this.prisma.deviceCommand.findMany({
      where: { device_id: deviceId, user_id: userId, status: { in: ['PENDING', 'SENT'] } },
      orderBy: { created_at: 'asc' },
      take: MAX_COMMANDS_PER_SYNC,
    });

    if (pending.length) {
      await this.prisma.deviceCommand.updateMany({
        where: { id: { in: pending.map((c) => c.id) } },
        data: { status: 'SENT', delivered_at: now },
      });
    }

    return pending.map((c) => ({
      id: c.id,
      type: c.type,
      slot: c.slot_number,
      amount: c.amount,
      schedule_id: c.schedule_id,
    }));
  }

  // ---------- Events (ฮาร์ดแวร์ -> เว็บ) ----------

  /**
   * รับผลการจ่ายยาเป็นชุด และตอบว่ารายการไหน "จบแล้ว" เพื่อให้ firmware ลบออกจากคิว
   * ทุกรายการมี event_id จึงส่งซ้ำได้อย่างปลอดภัยเมื่อเน็ตหลุดกลางทาง
   */
  async ingestEvents(device: Device, batch: DeviceEventBatchDto) {
    const accepted: string[] = [];
    const rejected: { event_id: string; reason: string }[] = [];

    for (const event of batch.events) {
      try {
        const saved = await this.ingestOne(device, event);
        if (saved) {
          accepted.push(event.event_id);
        } else {
          rejected.push({
            event_id: event.event_id,
            reason: 'ไม่พบยาที่ตรงกับช่องหรือรหัสที่ส่งมา',
          });
        }
      } catch (e) {
        // ข้อผิดพลาดของรายการเดียวต้องไม่ทำให้ทั้งชุดตกไป
        this.logger.error(`ingest event ${event.event_id} ล้มเหลว: ${(e as Error).message}`);
        rejected.push({ event_id: event.event_id, reason: 'บันทึกไม่สำเร็จ' });
      }
    }

    return { ok: true, received: batch.events.length, accepted, rejected };
  }

  private async ingestOne(device: Device, event: DeviceEventDto) {
    // ACK เป็นการยืนยันว่าทำคำสั่งที่ไม่ใช่การจ่ายยาเสร็จแล้ว (เช่น BUZZ, CANCEL)
    // จึงปิดคำสั่งอย่างเดียวโดยไม่บันทึกเป็นประวัติการจ่ายยา
    // ส่งซ้ำได้ เพราะการปิดคำสั่งที่ปิดไปแล้วไม่มีผลอะไร
    if (event.status === 'ACK') {
      await this.closeCommand(device.id, event, 'DONE', event.note ?? 'acknowledged');
      return { id: event.event_id } as { id: string };
    }

    const eventId = this.scopedEventId(device.id, event.event_id);

    const existing = await this.prisma.intakeLog.findUnique({ where: { event_id: eventId } });
    if (existing) {
      await this.closeCommand(device.id, event, 'DONE');
      return existing;
    }

    const medicationId = await this.resolveMedicationId(device, event);
    if (!medicationId) {
      await this.closeCommand(device.id, event, 'FAILED', 'ไม่พบยาที่ตรงกับช่องที่ส่งมา');
      return null;
    }

    const parsed = event.timestamp ? new Date(event.timestamp) : new Date();
    const timestamp = isNaN(parsed.getTime()) ? new Date() : parsed;
    const status = await this.resolveStatus(device, event, timestamp);

    const log = await this.prisma.intakeLog.create({
      data: {
        event_id: eventId,
        device_id: device.id,
        medication_id: medicationId,
        schedule_id: event.schedule_id ?? null,
        slot_number: event.slot_number ?? null,
        amount: event.amount ?? null,
        command_id: event.command_id ?? null,
        note: event.note ?? null,
        source: 'DEVICE',
        status,
        timestamp,
      },
      include: { medication: true },
    });

    await this.closeCommand(
      device.id, event,
      status === 'DISPENSED' || status === 'TAKEN_LATE' ? 'DONE' : 'FAILED',
      event.note ?? status,
    );

    return log;
  }

  /** ช่องใส่ยาเป็นแหล่งความจริงหลัก รองรับ medication_id / rfid_code เผื่อสั่งจากทางอื่น */
  private async resolveMedicationId(device: Device, event: DeviceEventDto) {
    if (!device.user_id) return null;
    if (event.medication_id) {
      const med = await this.prisma.medication.findFirst({
        where: { user_id: device.user_id, OR: [{ id: event.medication_id }, { rfid_code: event.medication_id }] },
        select: { id: true },
      });
      if (med) return med.id;
    }

    if (event.schedule_id) {
      const schedule = await this.prisma.schedule.findUnique({
        where: { id: event.schedule_id, medication: { user_id: device.user_id } },
        select: { medication_id: true },
      });
      if (schedule) return schedule.medication_id;
    }

    if (event.slot_number) {
      const compartment = await this.prisma.compartment.findUnique({
        where: {
          device_id_slot_number: { device_id: device.id, slot_number: event.slot_number },
        },
        select: { medication_id: true },
      });
      if (compartment?.medication_id) {
        const med = await this.prisma.medication.findFirst({ where: { id: compartment.medication_id, user_id: device.user_id } });
        if (med) return med.id;
      }
    }

    return null;
  }

  /** เครื่องรายงาน DISPENSED แต่ถ้าเลยเวลามื้อยาเกินระยะผ่อนผัน ให้บันทึกเป็น TAKEN_LATE */
  private async resolveStatus(device: Device, event: DeviceEventDto, timestamp: Date): Promise<string> {
    if (event.status !== 'DISPENSED' || !event.schedule_id) return event.status;

    const schedule = await this.prisma.schedule.findUnique({
      where: { id: event.schedule_id, medication: { user_id: device.user_id } },
      select: { scheduled_time: true },
    });
    if (!schedule) return event.status;

    const scheduledAt = this.startOfDay(timestamp);
    scheduledAt.setMinutes(this.toMinutes(schedule.scheduled_time));

    const lateByMs = timestamp.getTime() - scheduledAt.getTime();
    return lateByMs > GRACE_MINUTES * 60 * 1000 ? 'TAKEN_LATE' : 'DISPENSED';
  }

  private async closeCommand(deviceId: string, event: DeviceEventDto, status: string, result?: string) {
    if (!event.command_id) return;
    await this.prisma.deviceCommand.updateMany({
      where: { id: event.command_id, device_id: deviceId, status: { in: ['PENDING', 'SENT'] } },
      data: { status, result: result ?? null, completed_at: new Date() },
    });
  }

  // ---------- Commands (เว็บสั่งจ่ายทันที) ----------

  async queueCommand(deviceIdOrMac: string, dto: CreateDispenseCommandDto, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findFirst({
        where: { user_id: userId, OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }] },
      });
      if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

      const owned = await tx.device.updateMany({
        where: { id: device.id, user_id: userId }, data: { user_id: userId },
      });
      if (!owned.count) throw new NotFoundException('ไม่พบอุปกรณ์ที่จับคู่กับบัญชีนี้');

      const compartment = await tx.compartment.findUnique({
        where: { device_id_slot_number: { device_id: device.id, slot_number: dto.slot_number } },
        include: { medication: true },
      });

      const type = dto.type ?? 'DISPENSE';

      if (type === 'DISPENSE' && (!compartment?.medication_id || compartment.medication?.user_id !== userId)) {
        throw new NotFoundException(`ช่องที่ ${dto.slot_number} ยังไม่ได้ใส่ยา จึงสั่งจ่ายไม่ได้`);
      }
      if (type === 'DISPENSE' && compartment && !compartment.is_active) {
        throw new NotFoundException(`ช่องที่ ${dto.slot_number} ถูกปิดใช้งานอยู่`);
      }

      return tx.deviceCommand.create({
        data: {
          device_id: device.id,
          user_id: userId,
          type,
          slot_number: dto.slot_number,
          medication_id: compartment?.medication_id ?? null,
          schedule_id: dto.schedule_id ?? null,
          amount: dto.amount ?? compartment?.medication?.amount_per_dose ?? 1,
          note: dto.note ?? null,
        },
      });
    });
  }

  async listCommands(deviceIdOrMac: string, userId: string, limit = 20) {
    const device = await this.prisma.device.findFirst({
      where: { user_id: userId, OR: [{ id: deviceIdOrMac }, { mac_address: deviceIdOrMac }] },
      select: { id: true },
    });
    if (!device) throw new NotFoundException('ไม่พบอุปกรณ์ที่ระบุ');

    return this.prisma.deviceCommand.findMany({
      where: { device_id: device.id, user_id: userId },
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }
}

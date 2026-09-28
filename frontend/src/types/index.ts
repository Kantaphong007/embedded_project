export interface Device {
  user_id?: string | null;
  id: string;
  mac_address: string;
  api_key?: string;
  name: string;
  status: 'ONLINE' | 'OFFLINE';
  /** Telemetry ที่ ESP32 รายงานมาตอน sync */
  last_seen_at?: string | null;
  firmware_version?: string | null;
  ip_address?: string | null;
  rssi?: number | null;
  created_at?: string;
  medications?: Medication[];
  compartments?: Compartment[];
  _count?: {
    intake_logs: number;
  };
}

export interface AdminDevice extends Device {
  user: { id: string; name: string; email: string } | null;
}

export interface Compartment {
  id: string;
  slot_number: number; // 1, 2, 3
  device_id: string;
  medication_id?: string | null;
  medication?: Medication | null;
  is_active?: boolean;
}

export interface Schedule {
  id?: string;
  medication_id?: string;
  label?: string;
  scheduled_time: string; // e.g. "08:00"
  days_of_week: string;   // e.g. "MON,TUE,WED,THU,FRI,SAT,SUN"
}

export interface Medication {
  id: string;
  name: string;
  pill_size_mm?: number | null;
  description?: string;
  amount_per_dose: number;
  meal_timing?: 'BEFORE_MEAL' | 'AFTER_MEAL';
  
  // Timing checkable flags
  take_morning?: boolean;
  take_noon?: boolean;
  take_evening?: boolean;
  take_bedtime?: boolean;
  
  // Thai prescription envelope fields
  take_immediately_after?: boolean;
  before_meal_30_60_min?: boolean;
  take_until_finished?: boolean;
  drink_plenty_water?: boolean;
  causes_drowsiness?: boolean;
  avoid_milk_antacids?: boolean;
  take_as_needed?: boolean;
  other_instructions?: string;
  instructions?: string[];
  
  do_not_use_after?: string;
  rfid_code?: string;
  source?: 'WEB' | 'ESP32_DEVICE';
  device_id?: string;
  device?: Device;
  compartment?: Compartment | null;
  schedules?: Schedule[];
  image_url?: string;
  created_at?: string;
}

export type IntakeStatus =
  | 'DISPENSING'
  | 'DISPENSED'
  | 'TAKEN_LATE'
  | 'MISSED'
  | 'SKIPPED'
  | 'FAILED'
  | 'PENDING';

export interface IntakeLog {
  id: string;
  device_id: string;
  medication_id: string;
  status: IntakeStatus;
  timestamp: string;
  /** ข้อมูลย้อนรอยจากเครื่อง: มื้อยา ช่อง จำนวน และที่มาของคำสั่ง */
  schedule_id?: string | null;
  slot_number?: number | null;
  amount?: number | null;
  source?: 'DEVICE' | 'WEB' | 'AUTO';
  note?: string | null;
  medication?: Medication;
  device?: Device;
}

/** คำสั่งที่เว็บฝากไว้ให้ ESP32 มารับตอน sync รอบถัดไป */
export interface DeviceCommand {
  id: string;
  device_id: string;
  type: 'DISPENSE' | 'BUZZ' | 'CANCEL' | 'SYNC_TIME';  // DISPENSE มีได้แค่ในประวัติเก่า (เลิกสั่งจ่ายจากเว็บแล้ว)
  slot_number?: number | null;
  medication_id?: string | null;
  schedule_id?: string | null;
  amount: number;
  status: 'PENDING' | 'SENT' | 'DONE' | 'FAILED' | 'EXPIRED' | 'CANCELLED';
  note?: string | null;
  result?: string | null;
  created_at: string;
  delivered_at?: string | null;
  completed_at?: string | null;
}

/** รหัสเหตุผลแบบ ASCII ที่ firmware ส่งมาใน note (จำกัด 32 ไบต์บนอุปกรณ์) */
export const DEVICE_NOTE_LABELS_TH: Record<string, string> = {
  'no response in time': 'ไม่มีการกดรับยาในเวลาที่กำหนด',
  'cancelled by user': 'ผู้ใช้กดยกเลิกมื้อนี้',
  'incomplete cycles': 'จานหมุนไม่ครบรอบ',
  'servo disabled': 'ปิดการขยับ Servo อยู่ (ENABLE_SERVO_MOVEMENT=false)',
  'servo attach failed': 'ต่อ Servo ไม่สำเร็จ',
  'dispenser busy': 'เครื่องกำลังจ่ายยาอยู่',
  'cancel held': 'ปุ่ม Cancel ถูกกดค้างอยู่',
  'invalid request': 'พารามิเตอร์ไม่ถูกต้อง',
};

/** อุปกรณ์แนบจำนวนครั้งที่ผู้ใช้กดเลื่อนมาใน note เช่น "snoozed 2x" */
export const parseSnoozeCount = (note?: string | null): number => {
  const match = /snoozed (\d+)x/.exec(note || '');
  return match ? parseInt(match[1], 10) : 0;
};

// ---------- ตารางการจ่ายยา (Dispensing Schedule) ----------

export type DayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export const DAY_CODES: DayCode[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export const DAY_LABELS_TH: Record<DayCode, string> = {
  MON: 'จันทร์',
  TUE: 'อังคาร',
  WED: 'พุธ',
  THU: 'พฤหัสบดี',
  FRI: 'ศุกร์',
  SAT: 'เสาร์',
  SUN: 'อาทิตย์',
};

export const DAY_LABELS_SHORT_TH: Record<DayCode, string> = {
  MON: 'จ.',
  TUE: 'อ.',
  WED: 'พ.',
  THU: 'พฤ.',
  FRI: 'ศ.',
  SAT: 'ส.',
  SUN: 'อา.',
};

export type ScheduleStatus =
  | 'DISPENSED'
  | 'TAKEN_LATE'
  | 'MISSED'
  | 'SKIPPED'
  | 'FAILED'
  | 'DUE'
  | 'UPCOMING'
  | 'INACTIVE';

/** มื้อยา 1 รายการพร้อมข้อมูลยาที่ผูกอยู่ (ผลลัพธ์จาก GET /api/schedules) */
export interface ScheduleEntry extends Schedule {
  id: string;
  medication_id: string;
  medication?: Medication;
}

/** 1 ช่องในตารางรายสัปดาห์ */
export interface TimetableCell {
  schedule_id: string;
  medication_id: string;
  medication_name: string;
  label?: string | null;
  amount_per_dose: number;
  meal_timing?: 'BEFORE_MEAL' | 'AFTER_MEAL' | null;
  slot_number?: number | null;
  in_box: boolean;
}

/** 1 แถวในตารางรายสัปดาห์ = 1 ช่วงเวลา */
export interface TimetableRow {
  scheduled_time: string;
  total_doses: number;
  cells: Record<DayCode, TimetableCell[]>;
}

export interface ScheduleTimetable {
  days: DayCode[];
  rows: TimetableRow[];
  summary: {
    total_schedules: number;
    total_medications: number;
    total_time_slots: number;
    in_box_medications: number;
    doses_per_day: Record<DayCode, number>;
    weekly_doses: number;
  };
}

/** 1 มื้อยาในแผนการจ่ายยาประจำวัน */
export interface DailyPlanItem {
  schedule_id: string;
  medication_id: string;
  medication?: Medication;
  label?: string | null;
  scheduled_time: string;
  scheduled_at: string;
  amount_per_dose: number;
  slot_number?: number | null;
  in_box: boolean;
  status: ScheduleStatus;
  log_id?: string | null;
  log_timestamp?: string | null;
}

export interface DailyPlan {
  date: string;
  day_of_week: DayCode;
  items: DailyPlanItem[];
  summary: {
    total: number;
    dispensed: number;
    taken_late: number;
    missed: number;
    due: number;
    upcoming: number;
    inactive: number;
    compliance_rate: number;
  };
}

export interface ScheduleQuery {
  medication_id?: string;
  device_id?: string;
  day?: DayCode;
  search?: string;
  placement?: 'ALL' | 'IN_BOX' | 'STORAGE';
}

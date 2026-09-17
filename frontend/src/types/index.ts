export interface Device {
  id: string;
  mac_address: string;
  api_key?: string;
  name: string;
  status: 'ONLINE' | 'OFFLINE';
  created_at?: string;
  medications?: Medication[];
  compartments?: Compartment[];
  _count?: {
    intake_logs: number;
  };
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

export interface IntakeLog {
  id: string;
  device_id: string;
  medication_id: string;
  status: 'DISPENSING' | 'DISPENSED' | 'MISSED' | 'TAKEN_LATE' | 'PENDING';
  timestamp: string;
  medication?: Medication;
  device?: Device;
}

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

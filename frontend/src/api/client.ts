import axios from 'axios';
import {
  Device,
  Medication,
  IntakeLog,
  Schedule,
  Compartment,
  ScheduleEntry,
  ScheduleTimetable,
  TimetableRow,
  TimetableCell,
  DailyPlan,
  DailyPlanItem,
  ScheduleStatus,
  ScheduleQuery,
  DayCode,
  DeviceCommand,
} from '../types';

/**
 * ที่อยู่ของ API
 *
 * ค่าเริ่มต้นเป็น path สัมพัทธ์ '/api' ซึ่งใช้ได้เลยเมื่อ deploy แบบโดเมนเดียวกัน
 * (Caddy เสิร์ฟหน้าเว็บและ proxy /api ไปที่ backend) จึงไม่ต้องยุ่งกับ CORS
 *
 * ตอน dev ให้ตั้ง VITE_API_BASE_URL=http://localhost:3000 ใน frontend/.env
 * หรือจะเปิดหน้าเว็บจากมือถือในวง LAN ก็ตั้งเป็น IP ของเครื่องที่รัน backend
 */
const API_BASE_URL = `${(import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 5000,
});

// Interceptor to attach JWT Token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A scanned setup link must survive a session expiry as well as a fresh login.
api.interceptors.response.use(response => response, error => {
  if (error?.response?.status === 401 && !error.config?.url?.startsWith('/auth/')) {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_profile');
    const returnTo = window.location.pathname + window.location.search;
    if (window.location.pathname !== '/login') window.location.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  }
  return Promise.reject(error);
});

// Initial mock fallback data for rich interactive demo when backend server isn't running
const MOCK_DEVICE: Device = {
  id: 'dev-1',
  mac_address: '24:6F:28:AB:C1:99',
  name: 'กล่องยาอัจฉริยะ ESP32 (หลัก)',
  status: 'ONLINE',
};

const MOCK_MEDICATIONS: Medication[] = [
  {
    id: 'med-1',
    name: 'พาราเซตามอล (Paracetamol)',
    description: 'ยาบรรเทาปวด ลดไข้',
    amount_per_dose: 1,
    meal_timing: 'AFTER_MEAL',
    take_morning: true,
    take_noon: true,
    take_evening: true,
    take_immediately_after: true,
    drink_plenty_water: true,
    take_as_needed: true,
    do_not_use_after: '2027-12-31',
    source: 'WEB',
    device_id: 'dev-1',
    image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&q=80',
    schedules: [
      { id: 'sch-1', scheduled_time: '08:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
      { id: 'sch-2', scheduled_time: '12:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
      { id: 'sch-3', scheduled_time: '18:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
    ],
  },
  {
    id: 'med-2',
    name: 'อะม็อกซีซิลลิน (Amoxicillin)',
    description: 'ยาปฏิชีวนะ ฆ่าเชื้อแบคทีเรีย',
    amount_per_dose: 2,
    meal_timing: 'BEFORE_MEAL',
    take_morning: true,
    take_evening: true,
    before_meal_30_60_min: true,
    take_until_finished: true,
    drink_plenty_water: true,
    rfid_code: 'RFID-AMX-8801',
    source: 'WEB',
    device_id: 'dev-1',
    do_not_use_after: '2026-10-15',
    image_url: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300&q=80',
    schedules: [
      { id: 'sch-4', scheduled_time: '07:30', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
      { id: 'sch-5', scheduled_time: '17:30', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
    ],
  },
];

const MOCK_INTAKE_LOGS: IntakeLog[] = [
  {
    id: 'log-1',
    device_id: 'dev-1',
    medication_id: 'med-1',
    status: 'DISPENSED',
    timestamp: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    medication: MOCK_MEDICATIONS[0],
  },
];

const MOCK_COMPARTMENTS: Compartment[] = [
  { id: 'cmp-1', slot_number: 1, device_id: 'dev-1', medication_id: 'med-1', medication: MOCK_MEDICATIONS[0], is_active: true },
  { id: 'cmp-2', slot_number: 2, device_id: 'dev-1', medication_id: 'med-2', medication: MOCK_MEDICATIONS[1], is_active: true },
  { id: 'cmp-3', slot_number: 3, device_id: 'dev-1', medication_id: null, medication: null, is_active: false },
];

MOCK_MEDICATIONS[0].compartment = MOCK_COMPARTMENTS[0];
MOCK_MEDICATIONS[1].compartment = MOCK_COMPARTMENTS[1];

// ---------- Local Schedule Builders (ใช้เมื่อ Backend ไม่พร้อมใช้งาน) ----------

const ALL_DAYS: DayCode[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const timeToMinutes = (time: string): number => {
  const [h, m] = (time || '').split(':').map((n) => parseInt(n, 10));
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
};

const parseDays = (days?: string): DayCode[] => {
  if (!days) return [...ALL_DAYS];
  const parsed = days
    .split(',')
    .map((d) => d.trim().toUpperCase())
    .filter((d): d is DayCode => (ALL_DAYS as string[]).includes(d));
  return parsed.length ? parsed : [...ALL_DAYS];
};

const dayCodeOf = (date: Date): DayCode => ALL_DAYS[(date.getDay() + 6) % 7];

/** แปลงรายการยา (พร้อม schedules) ให้เป็นรายการมื้อยาแบบแบน */
const flattenSchedules = (meds: Medication[], query: ScheduleQuery = {}): ScheduleEntry[] => {
  const search = query.search?.trim().toLowerCase();

  return meds
    .flatMap((med) =>
      (med.schedules || []).map((s, i) => ({
        id: s.id || `${med.id}-sch-${i}`,
        medication_id: med.id,
        label: s.label,
        scheduled_time: s.scheduled_time,
        days_of_week: s.days_of_week || ALL_DAYS.join(','),
        medication: med,
      })),
    )
    .filter((entry) => {
      if (query.medication_id && entry.medication_id !== query.medication_id) return false;
      if (query.device_id && entry.medication?.device_id !== query.device_id) return false;
      if (query.day && !parseDays(entry.days_of_week).includes(query.day)) return false;
      if (query.placement === 'IN_BOX' && !entry.medication?.compartment) return false;
      if (query.placement === 'STORAGE' && entry.medication?.compartment) return false;
      if (search) {
        const haystack = `${entry.medication?.name || ''} ${entry.label || ''}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => timeToMinutes(a.scheduled_time) - timeToMinutes(b.scheduled_time));
};

const buildTimetable = (entries: ScheduleEntry[]): ScheduleTimetable => {
  const timeKeys = Array.from(new Set(entries.map((e) => e.scheduled_time))).sort(
    (a, b) => timeToMinutes(a) - timeToMinutes(b),
  );

  const rows: TimetableRow[] = timeKeys.map((time) => {
    const atTime = entries.filter((e) => e.scheduled_time === time);
    const cells = {} as Record<DayCode, TimetableCell[]>;

    ALL_DAYS.forEach((day) => {
      cells[day] = atTime
        .filter((e) => parseDays(e.days_of_week).includes(day))
        .map((e) => ({
          schedule_id: e.id,
          medication_id: e.medication_id,
          medication_name: e.medication?.name || 'ไม่ทราบชื่อยา',
          label: e.label,
          amount_per_dose: e.medication?.amount_per_dose ?? 1,
          meal_timing: e.medication?.meal_timing ?? null,
          slot_number: e.medication?.compartment?.slot_number ?? null,
          in_box: Boolean(e.medication?.compartment),
        }));
    });

    return {
      scheduled_time: time,
      total_doses: atTime.reduce(
        (sum, e) => sum + parseDays(e.days_of_week).length * (e.medication?.amount_per_dose ?? 1),
        0,
      ),
      cells,
    };
  });

  const dosesPerDay = {} as Record<DayCode, number>;
  ALL_DAYS.forEach((day) => {
    dosesPerDay[day] = rows.reduce((sum, r) => sum + r.cells[day].length, 0);
  });

  return {
    days: [...ALL_DAYS],
    rows,
    summary: {
      total_schedules: entries.length,
      total_medications: new Set(entries.map((e) => e.medication_id)).size,
      total_time_slots: timeKeys.length,
      in_box_medications: new Set(
        entries.filter((e) => e.medication?.compartment).map((e) => e.medication_id),
      ).size,
      doses_per_day: dosesPerDay,
      weekly_doses: Object.values(dosesPerDay).reduce((a, b) => a + b, 0),
    },
  };
};

const GRACE_MS = 30 * 60 * 1000;
const MATCH_WINDOW_MS = 120 * 60 * 1000;

const buildDailyPlan = (
  entries: ScheduleEntry[],
  logs: IntakeLog[],
  baseDate: Date,
): DailyPlan => {
  const startOfDay = new Date(baseDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(baseDate);
  endOfDay.setHours(23, 59, 59, 999);

  const now = new Date();
  const isPastDay = endOfDay.getTime() < now.getTime();
  const isFutureDay = startOfDay.getTime() > now.getTime();
  const dayLogs = logs.filter((l) => {
    const t = new Date(l.timestamp).getTime();
    return t >= startOfDay.getTime() && t <= endOfDay.getTime();
  });
  const usedLogIds = new Set<string>();

  const items: DailyPlanItem[] = entries.map((entry) => {
    const scheduledAt = new Date(startOfDay);
    scheduledAt.setMinutes(timeToMinutes(entry.scheduled_time));

    const candidate = dayLogs
      .filter(
        (l) =>
          l.medication_id === entry.medication_id &&
          !usedLogIds.has(l.id) &&
          Math.abs(new Date(l.timestamp).getTime() - scheduledAt.getTime()) <= MATCH_WINDOW_MS,
      )
      .sort(
        (a, b) =>
          Math.abs(new Date(a.timestamp).getTime() - scheduledAt.getTime()) -
          Math.abs(new Date(b.timestamp).getTime() - scheduledAt.getTime()),
      )[0];

    if (candidate) usedLogIds.add(candidate.id);

    const inBox = Boolean(entry.medication?.compartment);
    let status: ScheduleStatus;

    if (candidate) {
      status = candidate.status as ScheduleStatus;
    } else if (!inBox) {
      status = 'INACTIVE';
    } else if (isFutureDay) {
      status = 'UPCOMING';
    } else if (isPastDay) {
      status = 'MISSED';
    } else if (now.getTime() > scheduledAt.getTime() + GRACE_MS) {
      status = 'MISSED';
    } else if (now.getTime() >= scheduledAt.getTime()) {
      status = 'DUE';
    } else {
      status = 'UPCOMING';
    }

    return {
      schedule_id: entry.id,
      medication_id: entry.medication_id,
      medication: entry.medication,
      label: entry.label,
      scheduled_time: entry.scheduled_time,
      scheduled_at: scheduledAt.toISOString(),
      amount_per_dose: entry.medication?.amount_per_dose ?? 1,
      slot_number: entry.medication?.compartment?.slot_number ?? null,
      in_box: inBox,
      status,
      log_id: candidate?.id ?? null,
      log_timestamp: candidate?.timestamp ?? null,
    };
  });

  const countOf = (...statuses: ScheduleStatus[]) =>
    items.filter((i) => statuses.includes(i.status)).length;

  const dispensed = countOf('DISPENSED');
  const takenLate = countOf('TAKEN_LATE');
  const missed = countOf('MISSED');
  const settled = dispensed + takenLate + missed;

  return {
    date: startOfDay.toISOString(),
    day_of_week: dayCodeOf(startOfDay),
    items,
    summary: {
      total: items.length,
      dispensed,
      taken_late: takenLate,
      missed,
      due: countOf('DUE'),
      upcoming: countOf('UPCOMING'),
      inactive: countOf('INACTIVE'),
      compliance_rate: settled > 0 ? Math.round(((dispensed + takenLate) / settled) * 100) : 100,
    },
  };
};

export const clientApi = {
  async getAdminDevices(): Promise<import('../types').AdminDevice[]> {
    const res = await api.get('/admin/devices');
    return res.data;
  },
  async registerDevice(name: string, mac_address: string): Promise<Device> {
    const res = await api.post('/devices', { name, mac_address });
    return res.data;
  },
  async renameDevice(id: string, name: string): Promise<Device> {
    const res = await api.patch(`/admin/devices/${encodeURIComponent(id)}`, { name });
    return res.data;
  },
  // Auth API
  async login(email: string, password: string) {
    try {
      const res = await api.post('/auth/login', { email, password });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      console.warn('⚡ Using Mock Login Fallback');
      return {
        user: { id: 'u-1', email, name: 'คุณสมชาย ใจดี', role: 'PATIENT' },
        access_token: 'mock_jwt_token_2026',
      };
    }
  },

  async register(email: string, password: string, name: string) {
    try {
      const res = await api.post('/auth/register', { email, password, name });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      console.warn('⚡ Using Mock Register Fallback');
      return {
        user: { id: `u-${Date.now()}`, email, name, role: 'PATIENT' },
        access_token: 'mock_jwt_token_2026',
      };
    }
  },

  // Devices API
  async getDeviceSetup(id: string) {
    const res = await api.get(`/devices/${encodeURIComponent(id)}/setup`);
    return res.data as { id: string; name: string; mac_address: string; paired: boolean; status: string; setup_ssid: string };
  },
  async createDeviceSetupSession(id: string) {
    const res = await api.post(`/devices/${encodeURIComponent(id)}/setup-session`);
    return res.data as { token: string; session_id: string; expires_at: string };
  },
  async getDeviceSetupStatus(id: string, sessionId: string) {
    const res = await api.get(`/devices/${encodeURIComponent(id)}/setup-session/${encodeURIComponent(sessionId)}`);
    return res.data as { completed: boolean; expires_at: string };
  },
  async getDeviceSetupLabel(id: string) {
    const res = await api.get(`/devices/${encodeURIComponent(id)}/setup-label`);
    return res.data as { id: string; name: string; mac_address: string; setup_path: string; ssid: string; password: string };
  },
  async unpairDevice(id: string): Promise<void> {
    await api.delete(`/devices/${encodeURIComponent(id)}/pairing`);
  },
  async getDevices({ allowMock = true }: { allowMock?: boolean } = {}): Promise<Device[]> {
    try {
      const res = await api.get('/devices');
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD || !allowMock) throw e;
      return [MOCK_DEVICE];
    }
  },

  // Medications API
  async getMedications(): Promise<Medication[]> {
    try {
      const res = await api.get('/medications');
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return MOCK_MEDICATIONS;
    }
  },

  async createMedication(data: Partial<Medication>): Promise<Medication> {
    try {
      const res = await api.post('/medications', data);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const newMed: Medication = {
        id: `med-${Date.now()}`,
        name: data.name || 'ยาใหม่',
        amount_per_dose: data.amount_per_dose || 1,
        source: 'WEB',
        ...data,
      } as Medication;
      MOCK_MEDICATIONS.unshift(newMed);
      return newMed;
    }
  },

  async updateMedication(id: string, data: Partial<Medication>): Promise<Medication> {
    try {
      const res = await api.put(`/medications/${id}`, data);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const idx = MOCK_MEDICATIONS.findIndex((m) => m.id === id);
      if (idx !== -1) {
        MOCK_MEDICATIONS[idx] = { ...MOCK_MEDICATIONS[idx], ...data };
        return MOCK_MEDICATIONS[idx];
      }
      throw e;
    }
  },

  async deleteMedication(id: string): Promise<void> {
    try {
      await api.delete(`/medications/${id}`);
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const idx = MOCK_MEDICATIONS.findIndex((m) => m.id === id);
      if (idx !== -1) MOCK_MEDICATIONS.splice(idx, 1);
    }
  },

  // Intake Logs API (ESP32 POST & Frontend GET)
  async getIntakeLogs(startDate?: string, endDate?: string, medicationId?: string): Promise<IntakeLog[]> {
    try {
      const params = { startDate, endDate, medicationId };
      const res = await api.get('/intake-logs', { params });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return MOCK_INTAKE_LOGS;
    }
  },

  async postIntakeLog(logData: { device_id: string; medication_id: string; status: string }): Promise<IntakeLog> {
    try {
      const res = await api.post('/intake-logs', logData);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const med = MOCK_MEDICATIONS.find((m) => m.id === logData.medication_id || m.rfid_code === logData.medication_id) || MOCK_MEDICATIONS[0];
      const newLog: IntakeLog = {
        id: `log-${Date.now()}`,
        device_id: logData.device_id,
        medication_id: med.id,
        status: logData.status.toUpperCase() as any,
        timestamp: new Date().toISOString(),
        medication: med,
      };
      MOCK_INTAKE_LOGS.unshift(newLog);
      return newLog;
    }
  },

  async updateIntakeLogStatus(logId: string, status: string): Promise<IntakeLog> {
    try {
      const res = await api.put(`/intake-logs/${logId}`, { status });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const idx = MOCK_INTAKE_LOGS.findIndex((l) => l.id === logId);
      if (idx !== -1) {
        MOCK_INTAKE_LOGS[idx] = {
          ...MOCK_INTAKE_LOGS[idx],
          status: status.toUpperCase() as any,
        };
        return MOCK_INTAKE_LOGS[idx];
      }
      throw e;
    }
  },

  async addSchedule(schedule: Schedule): Promise<Schedule> {
    try {
      const res = await api.post('/schedules', schedule);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return { id: `sch-${Date.now()}`, ...schedule };
    }
  },

  // ---------- Schedules API (ตารางการจ่ายยา) ----------

  /** รายการมื้อยาทั้งหมดแบบแบน พร้อมข้อมูลยาที่ผูกอยู่ */
  async getSchedules(query: ScheduleQuery = {}): Promise<ScheduleEntry[]> {
    try {
      const res = await api.get('/schedules', { params: query });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return flattenSchedules(await this.getMedications(), query);
    }
  },

  /** ตารางการจ่ายยารายสัปดาห์ (แถว = เวลา, คอลัมน์ = วัน) */
  async getScheduleTimetable(query: ScheduleQuery = {}): Promise<ScheduleTimetable> {
    try {
      const res = await api.get('/schedules/timetable', { params: query });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return buildTimetable(flattenSchedules(await this.getMedications(), query));
    }
  },

  /** แผนการจ่ายยาของวันที่ระบุ (ค่าเริ่มต้น = วันนี้) พร้อมสถานะรายมื้อ */
  async getDailyPlan(date?: Date, query: ScheduleQuery = {}): Promise<DailyPlan> {
    const target = date ?? new Date();
    const isoDate = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(
      target.getDate(),
    ).padStart(2, '0')}`;

    try {
      const res = await api.get(`/schedules/day/${isoDate}`, { params: query });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const [meds, logs] = await Promise.all([this.getMedications(), this.getIntakeLogs()]);
      const dayCode = ALL_DAYS[(target.getDay() + 6) % 7];
      return buildDailyPlan(flattenSchedules(meds, { ...query, day: dayCode }), logs, target);
    }
  },

  async updateSchedule(id: string, data: Partial<Schedule>): Promise<Schedule> {
    try {
      const res = await api.put(`/schedules/${id}`, data);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      for (const med of MOCK_MEDICATIONS) {
        const target = med.schedules?.find((s) => s.id === id);
        if (target) {
          Object.assign(target, data);
          med.schedules = [...(med.schedules || [])].sort((a, b) =>
            a.scheduled_time.localeCompare(b.scheduled_time),
          );
          return target;
        }
      }
      throw e;
    }
  },

  async deleteSchedule(id: string): Promise<void> {
    try {
      await api.delete(`/schedules/${id}`);
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      for (const med of MOCK_MEDICATIONS) {
        const idx = med.schedules?.findIndex((s) => s.id === id) ?? -1;
        if (idx !== -1) {
          med.schedules!.splice(idx, 1);
          return;
        }
      }
    }
  },

  // Compartments API (Pill Box 3 Slots)
  async getCompartments(deviceId: string): Promise<Compartment[]> {
    try {
      const res = await api.get(`/devices/${deviceId}/compartments`);
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return MOCK_COMPARTMENTS;
    }
  },

  async updateCompartment(deviceId: string, slotNumber: number, medicationId: string | null): Promise<Compartment> {
    try {
      const res = await api.put(`/devices/${deviceId}/compartments/${slotNumber}`, { medication_id: medicationId });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      // Clear if medicationId is already in another slot in MOCK_COMPARTMENTS
      if (medicationId) {
        MOCK_COMPARTMENTS.forEach((c) => {
          if (c.medication_id === medicationId) {
            c.medication_id = null;
            c.medication = null;
          }
        });
      }
      const slotIndex = MOCK_COMPARTMENTS.findIndex((c) => c.slot_number === slotNumber);
      const med = MOCK_MEDICATIONS.find((m) => m.id === medicationId) || null;

      // Update medication compartment link
      MOCK_MEDICATIONS.forEach((m) => {
        if (m.compartment?.slot_number === slotNumber) {
          m.compartment = null;
        }
      });
      if (med) {
        med.compartment = { id: `cmp-${slotNumber}`, slot_number: slotNumber, device_id: deviceId, medication_id: med.id };
      }

      if (slotIndex !== -1) {
        MOCK_COMPARTMENTS[slotIndex].medication_id = medicationId;
        MOCK_COMPARTMENTS[slotIndex].medication = med;
        if (medicationId) MOCK_COMPARTMENTS[slotIndex].is_active = true;
        if (med && med.compartment) med.compartment.is_active = MOCK_COMPARTMENTS[slotIndex].is_active;
        return MOCK_COMPARTMENTS[slotIndex];
      }
      const newSlot: Compartment = { id: `cmp-${slotNumber}`, slot_number: slotNumber, device_id: deviceId, medication_id: medicationId, medication: med, is_active: Boolean(medicationId) };
      MOCK_COMPARTMENTS.push(newSlot);
      return newSlot;
    }
  },

  async toggleCompartmentActive(deviceId: string, slotNumber: number, isActive: boolean): Promise<Compartment> {
    try {
      const res = await api.put(`/devices/${deviceId}/compartments/${slotNumber}/toggle`, { is_active: isActive });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      const slot = MOCK_COMPARTMENTS.find((c) => c.slot_number === slotNumber);
      if (slot) {
        slot.is_active = isActive;
        if (slot.medication) {
          if (!slot.medication.compartment) {
            slot.medication.compartment = { ...slot };
          } else {
            slot.medication.compartment.is_active = isActive;
          }
        }
        return slot;
      }
      throw e;
    }
  },

  // ---------- คำสั่งถึงฮาร์ดแวร์ ----------

  /**
   * สั่งให้กล่องยาจ่ายยาช่องที่ระบุ
   *
   * ESP32 อยู่หลัง NAT จึง push ตรงไม่ได้ ระบบจึงฝากคำสั่งไว้ที่ server
   * แล้วเครื่องจะมารับตอน sync รอบถัดไป (ปกติภายใน 60 วินาที)
   * สถานะจะเปลี่ยนจาก PENDING -> SENT -> DONE/FAILED เมื่อเครื่องรายงานผลกลับมา
   */
  async dispenseOnDevice(
    deviceId: string,
    slotNumber: number,
    amount?: number,
    scheduleId?: string,
  ): Promise<DeviceCommand> {
    const res = await api.post(`/devices/${deviceId}/dispense`, {
      slot_number: slotNumber,
      ...(amount ? { amount } : {}),
      ...(scheduleId ? { schedule_id: scheduleId } : {}),
    });
    return res.data;
  },

  /** ประวัติคำสั่งล่าสุดและสถานะว่าเครื่องรับไปทำหรือยัง */
  async getDeviceCommands(deviceId: string, limit = 20): Promise<DeviceCommand[]> {
    try {
      const res = await api.get(`/devices/${deviceId}/commands`, { params: { limit } });
      return res.data;
    } catch (e) {
      if (import.meta.env.PROD) throw e;
      return [];
    }
  },
};

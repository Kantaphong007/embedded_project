import axios from 'axios';
import { Device, Medication, IntakeLog, Schedule, Compartment } from '../types';

const API_BASE_URL = 'http://localhost:3000/api';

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
  { id: 'cmp-1', slot_number: 1, device_id: 'dev-1', medication_id: 'med-1', medication: MOCK_MEDICATIONS[0] },
  { id: 'cmp-2', slot_number: 2, device_id: 'dev-1', medication_id: 'med-2', medication: MOCK_MEDICATIONS[1] },
  { id: 'cmp-3', slot_number: 3, device_id: 'dev-1', medication_id: null, medication: null },
];

MOCK_MEDICATIONS[0].compartment = MOCK_COMPARTMENTS[0];
MOCK_MEDICATIONS[1].compartment = MOCK_COMPARTMENTS[1];

export const clientApi = {
  // Auth API
  async login(email: string, password: string) {
    try {
      const res = await api.post('/auth/login', { email, password });
      return res.data;
    } catch (e) {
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
      console.warn('⚡ Using Mock Register Fallback');
      return {
        user: { id: `u-${Date.now()}`, email, name, role: 'PATIENT' },
        access_token: 'mock_jwt_token_2026',
      };
    }
  },

  // Devices API
  async getDevices(): Promise<Device[]> {
    try {
      const res = await api.get('/devices');
      return res.data;
    } catch (e) {
      return [MOCK_DEVICE];
    }
  },

  // Medications API
  async getMedications(): Promise<Medication[]> {
    try {
      const res = await api.get('/medications');
      return res.data;
    } catch (e) {
      return MOCK_MEDICATIONS;
    }
  },

  async createMedication(data: Partial<Medication>): Promise<Medication> {
    try {
      const res = await api.post('/medications', data);
      return res.data;
    } catch (e) {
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
      return MOCK_INTAKE_LOGS;
    }
  },

  async postIntakeLog(logData: { device_id: string; medication_id: string; status: string }): Promise<IntakeLog> {
    try {
      const res = await api.post('/intake-logs', logData);
      return res.data;
    } catch (e) {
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

  async addSchedule(schedule: Schedule): Promise<Schedule> {
    try {
      const res = await api.post('/schedules', schedule);
      return res.data;
    } catch (e) {
      return { id: `sch-${Date.now()}`, ...schedule };
    }
  },

  // Compartments API (Pill Box 3 Slots)
  async getCompartments(deviceId: string): Promise<Compartment[]> {
    try {
      const res = await api.get(`/devices/${deviceId}/compartments`);
      return res.data;
    } catch (e) {
      return MOCK_COMPARTMENTS;
    }
  },

  async updateCompartment(deviceId: string, slotNumber: number, medicationId: string | null): Promise<Compartment> {
    try {
      const res = await api.put(`/devices/${deviceId}/compartments/${slotNumber}`, { medication_id: medicationId });
      return res.data;
    } catch (e) {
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
        return MOCK_COMPARTMENTS[slotIndex];
      }
      const newSlot: Compartment = { id: `cmp-${slotNumber}`, slot_number: slotNumber, device_id: deviceId, medication_id: medicationId, medication: med };
      MOCK_COMPARTMENTS.push(newSlot);
      return newSlot;
    }
  },
};

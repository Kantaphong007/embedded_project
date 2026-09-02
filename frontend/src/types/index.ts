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
  
  do_not_use_after?: string;
  rfid_code?: string;
  source?: 'WEB' | 'ESP32_DEVICE';
  device_id?: string;
  device?: Device;
  compartment?: Compartment | null;
  schedules?: Schedule[];
  created_at?: string;
}

export interface IntakeLog {
  id: string;
  device_id: string;
  medication_id: string;
  status: 'DISPENSED' | 'MISSED' | 'TAKEN_LATE' | 'PENDING';
  timestamp: string;
  medication?: Medication;
  device?: Device;
}

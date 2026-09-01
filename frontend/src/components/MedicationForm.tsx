import React, { useState, useEffect } from 'react';
import { Medication } from '../types';
import { Pill, Clock, AlertCircle, FileText, Calendar } from 'lucide-react';

interface MedicationFormProps {
  initialData?: Medication | null;
  onSubmit: (formData: Partial<Medication>) => Promise<void>;
  onCancel: () => void;
}

type ScheduleMode = 'slots' | 'interval';

interface ScheduleEntry {
  label: string;
  scheduled_time: string;
  days_of_week: string;
}

export const MedicationForm: React.FC<MedicationFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
}) => {
  const [loading, setLoading] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('slots');
  const [customSchedules, setCustomSchedules] = useState<ScheduleEntry[]>([]);
  const [formData, setFormData] = useState<Partial<Medication>>({
    name: '',
    description: '',
    dosage: '',
    amount_per_dose: 1.0,
    frequency_per_day: 3,
    meal_timing: 'AFTER_MEAL',
    take_morning: true,
    take_noon: true,
    take_evening: true,
    take_bedtime: false,
    every_hours: undefined,
    take_immediately_after: false,
    before_meal_30_60_min: false,
    take_until_finished: false,
    drink_plenty_water: true,
    causes_drowsiness: false,
    avoid_milk_antacids: false,
    take_as_needed: false,
    do_not_use_after: '',
    source: 'WEB',
  });

  // --- Constants ---
  const slotKeys = ['take_morning', 'take_noon', 'take_evening', 'take_bedtime'] as const;

  const slotLabels: Record<string, string> = {
    take_morning: 'เช้า',
    take_noon: 'กลางวัน',
    take_evening: 'เย็น',
    take_bedtime: 'ก่อนนอน',
  };

  const getDefaultTime = (slot: string, mealTiming: string) => {
    const isBefore = mealTiming === 'BEFORE_MEAL';
    const map: Record<string, string> = {
      take_morning: isBefore ? '07:30' : '08:00',
      take_noon: isBefore ? '11:30' : '12:00',
      take_evening: isBefore ? '17:30' : '18:00',
      take_bedtime: '21:00',
    };
    return map[slot] || '08:00';
  };

  // --- Helpers ---
  const countSelectedSlots = (data: Partial<Medication>) => {
    return slotKeys.filter((k) => data[k as keyof Medication]).length;
  };

  const maxSlots = formData.frequency_per_day || 1;

  // --- Effects ---

  // When frequency_per_day changes: trim excess checked slots / auto-set interval hours
  useEffect(() => {
    const freq = formData.frequency_per_day || 1;
    if (scheduleMode === 'slots') {
      const selected = slotKeys.filter((k) => formData[k as keyof Medication]);
      if (selected.length > freq) {
        const toUncheck = selected.slice(freq);
        const patch: any = {};
        for (const k of toUncheck) {
          patch[k] = false;
        }
        setFormData((prev) => ({ ...prev, ...patch }));
      }
    } else if (scheduleMode === 'interval') {
      const autoHours = Math.floor(24 / freq);
      setFormData((prev) => ({ ...prev, every_hours: autoHours }));
    }
  }, [formData.frequency_per_day]);

  // Rebuild customSchedules when slot checkboxes change (slot mode)
  useEffect(() => {
    if (scheduleMode !== 'slots') return;
    const newSchedules: ScheduleEntry[] = [];
    for (const key of slotKeys) {
      if (formData[key as keyof Medication]) {
        const existing = customSchedules.find((s) => s.label === slotLabels[key]);
        newSchedules.push({
          label: slotLabels[key],
          scheduled_time: existing ? existing.scheduled_time : getDefaultTime(key, formData.meal_timing || 'AFTER_MEAL'),
          days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN',
        });
      }
    }
    const prev = JSON.stringify(customSchedules.filter((s) => Object.values(slotLabels).includes(s.label)).map((s) => s.label + s.scheduled_time));
    const next = JSON.stringify(newSchedules.map((s) => s.label + s.scheduled_time));
    if (prev !== next) {
      setCustomSchedules(newSchedules);
    }
  }, [formData.take_morning, formData.take_noon, formData.take_evening, formData.take_bedtime, scheduleMode]);

  // Rebuild customSchedules when meal_timing changes (reset to default times)
  useEffect(() => {
    if (scheduleMode !== 'slots') return;
    const newSchedules: ScheduleEntry[] = [];
    for (const key of slotKeys) {
      if (formData[key as keyof Medication]) {
        newSchedules.push({
          label: slotLabels[key],
          scheduled_time: getDefaultTime(key, formData.meal_timing || 'AFTER_MEAL'),
          days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN',
        });
      }
    }
    setCustomSchedules(newSchedules);
  }, [formData.meal_timing]);

  // Rebuild customSchedules when every_hours changes (interval mode)
  useEffect(() => {
    if (scheduleMode !== 'interval') return;
    if (!formData.every_hours || formData.every_hours <= 0) {
      setCustomSchedules([]);
      return;
    }
    const interval = formData.every_hours;
    const entries: ScheduleEntry[] = [];
    const seen = new Set<string>();
    for (let hour = 6; hour < 30; hour += interval) {
      const h = hour % 24;
      const t = `${h.toString().padStart(2, '0')}:00`;
      if (!seen.has(t)) {
        seen.add(t);
        entries.push({
          label: `ครั้งที่ ${entries.length + 1}`,
          scheduled_time: t,
          days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN',
        });
      }
    }
    setCustomSchedules(entries);
  }, [formData.every_hours, scheduleMode]);

  // Load initialData
  useEffect(() => {
    if (initialData) {
      const mode: ScheduleMode = initialData.every_hours ? 'interval' : 'slots';
      setScheduleMode(mode);
      setFormData({
        ...initialData,
        do_not_use_after: initialData.do_not_use_after
          ? new Date(initialData.do_not_use_after).toISOString().split('T')[0]
          : '',
      });
      if (initialData.schedules && initialData.schedules.length > 0) {
        const loaded: ScheduleEntry[] = initialData.schedules.map((s: any, i: number) => ({
          label: mode === 'slots'
            ? (['เช้า', 'กลางวัน', 'เย็น', 'ก่อนนอน'][i] || `ครั้งที่ ${i + 1}`)
            : `ครั้งที่ ${i + 1}`,
          scheduled_time: s.scheduled_time,
          days_of_week: s.days_of_week || 'MON,TUE,WED,THU,FRI,SAT,SUN',
        }));
        setCustomSchedules(loaded);
      }
    }
  }, [initialData]);

  // --- Mode Switching ---

  // Switch to "slots" mode: select first N slots based on frequency_per_day
  const switchToSlots = () => {
    if (scheduleMode === 'slots') return;
    const freq = formData.frequency_per_day || 1;
    setScheduleMode('slots');
    setCustomSchedules([]);
    setFormData((prev) => ({
      ...prev,
      every_hours: undefined,
      take_morning: freq >= 1,
      take_noon: freq >= 2,
      take_evening: freq >= 3,
      take_bedtime: freq >= 4,
    }));
  };

  // Switch to "interval" mode: auto-calculate hours = 24 / frequency
  const switchToInterval = () => {
    if (scheduleMode === 'interval') return;
    const freq = formData.frequency_per_day || 1;
    const autoHours = Math.floor(24 / freq);
    setScheduleMode('interval');
    setFormData((prev) => ({
      ...prev,
      take_morning: false,
      take_noon: false,
      take_evening: false,
      take_bedtime: false,
      every_hours: autoHours,
    }));
  };

  // --- Handlers ---

  const handleChange = (field: keyof Medication, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSlotToggle = (field: keyof Medication, checked: boolean) => {
    if (scheduleMode === 'interval') return;
    if (checked) {
      // Block if already at max allowed by frequency_per_day
      const currentCount = countSelectedSlots(formData);
      if (currentCount >= maxSlots) return;
    }
    setFormData((prev) => ({ ...prev, [field]: checked }));
  };

  const handleScheduleTimeChange = (index: number, newTime: string) => {
    setCustomSchedules((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = { ...updated[index], scheduled_time: newTime };
      }
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return alert('กรุณากรอกชื่อยา');
    if (customSchedules.length === 0) return alert('กรุณาเลือกช่วงเวลาการรับประทานอย่างน้อย 1 ช่วง');
    setLoading(true);
    try {
      const schedules = customSchedules.map((s) => ({
        scheduled_time: s.scheduled_time,
        days_of_week: s.days_of_week,
      }));
      await onSubmit({ ...formData, schedules });
    } finally {
      setLoading(false);
    }
  };

  const isSlotMode = scheduleMode === 'slots';
  const isIntervalMode = scheduleMode === 'interval';
  const slotsAtMax = countSelectedSlots(formData) >= maxSlots;

  // --- Render ---
  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      {/* General Section */}
      <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200 space-y-3">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
          <Pill className="w-3.5 h-3.5 text-slate-600" />
          ข้อมูลชื่อยาและรายละเอียด
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อยา <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="เช่น พาราเซตามอล (Paracetamol)"
              value={formData.name || ''}
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ขนาดตัวยา (Dosage)</label>
            <input
              type="text"
              placeholder="เช่น 500 mg, 10 mL (ระบุหรือไม่ก็ได้)"
              value={formData.dosage || ''}
              onChange={(e) => handleChange('dosage', e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">สรรพคุณ / รายละเอียดเพิ่มเติม</label>
          <input
            type="text"
            placeholder="เช่น ยาบรรเทาปวด ลดไข้"
            value={formData.description || ''}
            onChange={(e) => handleChange('description', e.target.value)}
            className="w-full px-3 py-2 rounded-md bg-white border border-slate-300 text-slate-900 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {/* Prescription Envelope Details */}
      <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200 space-y-3">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-200 pb-2">
          <FileText className="w-3.5 h-3.5 text-slate-600" />
          วิธีการรับประทานยา (ฉลากแพทย์ไทย)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-white p-2.5 rounded-md border border-slate-200 flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700">
              รับประทานครั้งละ <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={formData.amount_per_dose || 1}
                onChange={(e) => handleChange('amount_per_dose', parseFloat(e.target.value))}
                className="w-14 px-2 py-1 rounded bg-slate-100 border border-slate-300 text-slate-900 font-bold text-center text-xs focus:outline-none font-mono"
              />
              <span className="text-xs text-slate-500">เม็ด/แคปซูล</span>
            </div>
          </div>

          <div className="bg-white p-2.5 rounded-md border border-slate-200 flex items-center justify-between">
            <label className="text-xs font-medium text-slate-700">
              วันละ <span className="text-red-500">*</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                max="6"
                required
                value={formData.frequency_per_day || 1}
                onChange={(e) => handleChange('frequency_per_day', parseInt(e.target.value))}
                className="w-14 px-2 py-1 rounded bg-slate-100 border border-slate-300 text-slate-900 font-bold text-center text-xs focus:outline-none font-mono"
              />
              <span className="text-xs text-slate-500">ครั้ง</span>
            </div>
          </div>
        </div>

        {/* Meal timing */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            การรับประทานกับอาหาร <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleChange('meal_timing', 'BEFORE_MEAL')}
              className={`py-1.5 px-3 rounded-md text-xs font-medium border transition-colors ${
                formData.meal_timing === 'BEFORE_MEAL'
                  ? 'bg-slate-900 text-white border-slate-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              ก่อนอาหาร
            </button>
            <button
              type="button"
              onClick={() => handleChange('meal_timing', 'AFTER_MEAL')}
              className={`py-1.5 px-3 rounded-md text-xs font-medium border transition-colors ${
                formData.meal_timing === 'AFTER_MEAL'
                  ? 'bg-slate-900 text-white border-slate-900 font-bold'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              หลังอาหาร
            </button>
          </div>
        </div>

        {/* Time slots — Radio group: Slots vs Interval */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            ช่วงเวลาการรับประทาน <span className="text-red-500">*</span>
            <span className="text-[10px] font-normal text-slate-400 ml-1">(เลือกได้สูงสุด {maxSlots} ช่วง ตามจำนวนครั้ง/วัน)</span>
          </label>

          {/* Option A: ช่วงเวลาหลัก — large container card */}
          <div
            onClick={switchToSlots}
            className={`p-3 rounded-md border-2 cursor-pointer transition-colors space-y-2.5 ${
              isSlotMode ? 'border-slate-900 bg-white' : 'border-slate-200 bg-slate-50 opacity-50'
            }`}
          >
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="radio"
                name="scheduleMode"
                checked={isSlotMode}
                onChange={switchToSlots}
                className="text-slate-900 focus:ring-slate-400"
              />
              <span className={`font-semibold ${isSlotMode ? 'text-slate-900' : 'text-slate-500'}`}>
                เลือกช่วงเวลา (เช้า / กลางวัน / เย็น / ก่อนนอน)
              </span>
            </label>

            <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 ${isIntervalMode ? 'pointer-events-none' : ''}`}>
              {[
                { key: 'take_morning', label: 'เช้า' },
                { key: 'take_noon', label: 'กลางวัน' },
                { key: 'take_evening', label: 'เย็น' },
                { key: 'take_bedtime', label: 'ก่อนนอน' },
              ].map((item) => {
                const isChecked = !!formData[item.key as keyof Medication];
                const isDisabledByMax = isSlotMode && !isChecked && slotsAtMax;
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2 p-2 rounded-md border text-xs transition-colors ${
                      isDisabledByMax
                        ? 'opacity-35 cursor-not-allowed bg-slate-50 text-slate-400 border-slate-200'
                        : isSlotMode && isChecked
                        ? 'cursor-pointer bg-slate-200 text-slate-900 font-bold border-slate-400'
                        : 'cursor-pointer bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => handleSlotToggle(item.key as keyof Medication, e.target.checked)}
                      disabled={isIntervalMode || isDisabledByMax}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Option B: ทุกๆ N ชั่วโมง — large container card */}
          <div
            onClick={switchToInterval}
            className={`p-3 rounded-md border-2 cursor-pointer transition-colors space-y-2.5 ${
              isIntervalMode ? 'border-slate-900 bg-white' : 'border-slate-200 bg-slate-50 opacity-50'
            }`}
          >
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="radio"
                name="scheduleMode"
                checked={isIntervalMode}
                onChange={switchToInterval}
                className="text-slate-900 focus:ring-slate-400"
              />
              <span className={`font-semibold ${isIntervalMode ? 'text-slate-900' : 'text-slate-500'}`}>
                รับประทานทุกๆ ___ ชั่วโมง
              </span>
            </label>

            <div className={`flex items-center gap-2 bg-slate-50 p-2.5 rounded-md border border-slate-200 ${isSlotMode ? 'pointer-events-none' : ''}`}>
              <span className="text-xs text-slate-700 font-medium">ทุกๆ</span>
              <input
                type="number"
                min="1"
                max="24"
                value={formData.every_hours || ''}
                onChange={(e) => handleChange('every_hours', e.target.value ? parseInt(e.target.value) : undefined)}
                disabled={isSlotMode}
                className="w-16 px-2 py-1 rounded bg-white border border-slate-300 text-slate-900 text-center text-xs font-mono font-bold focus:outline-none"
              />
              <span className="text-xs text-slate-700 font-medium">ชั่วโมง</span>
            </div>
          </div>
        </div>

        {/* Schedule preview — dynamic & editable */}
        <div className="bg-white p-3 rounded-md border border-slate-200">
          <div className="flex items-center gap-1.5 mb-2">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
              เวลาเตือน ({customSchedules.length} รายการ) — คลิกแก้ไขเวลาได้
            </span>
          </div>
          {customSchedules.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">ยังไม่ได้เลือกช่วงเวลา กรุณาติ๊กเลือกด้านบน</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {customSchedules.map((s, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-slate-100 rounded-md px-2 py-1.5 border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-medium">{s.label}</span>
                  <input
                    type="time"
                    value={s.scheduled_time}
                    onChange={(e) => handleScheduleTimeChange(i, e.target.value)}
                    className="bg-slate-900 text-white text-[11px] font-mono font-bold px-2 py-0.5 rounded border-0 focus:outline-none focus:ring-1 focus:ring-slate-600 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Warnings & Advice */}
      <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200 space-y-2">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
          <AlertCircle className="w-3.5 h-3.5 text-slate-600" />
          คำแนะนำและข้อควรระวังพิเศษ
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {[
            { key: 'take_immediately_after', label: 'ทานหลังอาหารทันที' },
            { key: 'before_meal_30_60_min', label: 'ก่อนอาหาร 30 - 60 นาที' },
            { key: 'take_until_finished', label: 'ทานติดต่อกันทุกวันจนยาหมด' },
            { key: 'drink_plenty_water', label: 'ดื่มน้ำตามมากๆ' },
            { key: 'causes_drowsiness', label: 'ทานแล้วอาจง่วงซึม หลีกเลี่ยงการขับรถ' },
            { key: 'avoid_milk_antacids', label: 'ห้ามทานร่วมกับนมและยาลดกรด' },
            { key: 'take_as_needed', label: 'ใช้ยานี้เมื่อมีอาการ (PRN)' },
          ].map((item) => (
            <label
              key={item.key}
              className={`flex items-start gap-2 p-2 rounded-md border text-xs cursor-pointer ${
                formData[item.key as keyof Medication]
                  ? 'bg-slate-200 text-slate-900 font-bold border-slate-400'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <input
                type="checkbox"
                checked={!!formData[item.key as keyof Medication]}
                onChange={(e) => handleChange(item.key as keyof Medication, e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-400"
              />
              <span className="leading-tight">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Expiry Date */}
      <div className="bg-slate-50 p-3 rounded-md border border-slate-200 space-y-1">
        <label className="block text-xs font-bold text-slate-700 flex items-center gap-1 uppercase tracking-wider">
          <Calendar className="w-3.5 h-3.5 text-slate-500" />
          วันหมดอายุ
        </label>
        <input
          type="date"
          value={formData.do_not_use_after || ''}
          onChange={(e) => handleChange('do_not_use_after', e.target.value)}
          className="w-full px-3 py-1.5 rounded-md bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none"
        />
      </div>

      {/* Buttons */}
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-md bg-slate-100 text-slate-700 font-medium text-xs hover:bg-slate-200 transition-colors"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors"
        >
          {loading ? 'กำลังบันทึก...' : initialData ? 'บันทึกการแก้ไข' : 'เพิ่มข้อมูลยาใหม่'}
        </button>
      </div>
    </form>
  );
};

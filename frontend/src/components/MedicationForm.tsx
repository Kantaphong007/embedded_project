import React, { useState, useEffect } from 'react';
import { Medication } from '../types';
import { Pill, Clock, AlertCircle, FileText, Calendar, Plus, Trash2 } from 'lucide-react';

interface MedicationFormProps {
  initialData?: Medication | null;
  onSubmit: (formData: Partial<Medication>) => Promise<void>;
  onCancel: () => void;
}

type ScheduleMode = 'preset' | 'custom';

interface ScheduleEntry {
  label: string;
  scheduled_time: string;
  days_of_week: string;
  slotKey?: string;
}

export const MedicationForm: React.FC<MedicationFormProps> = ({
  initialData,
  onSubmit,
  onCancel,
}) => {
  const [loading, setLoading] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('preset');
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [formData, setFormData] = useState<Partial<Medication>>({
    name: '',
    description: '',
    amount_per_dose: 1.0,
    meal_timing: undefined,
    take_morning: true,
    take_noon: true,
    take_evening: true,
    take_bedtime: false,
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

  const slotLabels: Record<string, string> = {
    take_morning: 'เช้า',
    take_noon: 'กลางวัน',
    take_evening: 'เย็น',
    take_bedtime: 'ก่อนนอน',
  };

  const getDefaultTime = (slot: string, mealTiming?: string) => {
    const isBefore = mealTiming === 'BEFORE_MEAL';
    const map: Record<string, string> = {
      take_morning: isBefore ? '07:30' : '08:00',
      take_noon: isBefore ? '11:30' : '12:00',
      take_evening: isBefore ? '17:30' : '18:00',
      take_bedtime: '21:00',
    };
    return map[slot] || '08:00';
  };

  // Synchronize preset checkboxes with schedules
  useEffect(() => {
    if (scheduleMode !== 'preset') return;

    const slotKeys = ['take_morning', 'take_noon', 'take_evening', 'take_bedtime'] as const;
    const newSchedules: ScheduleEntry[] = [];

    for (const key of slotKeys) {
      if (formData[key as keyof Medication]) {
        const existing = schedules.find((s) => s.slotKey === key || s.label === slotLabels[key]);
        newSchedules.push({
          slotKey: key,
          label: slotLabels[key],
          scheduled_time: existing ? existing.scheduled_time : getDefaultTime(key, formData.meal_timing),
          days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN',
        });
      }
    }

    newSchedules.sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));
    setSchedules(newSchedules);
  }, [formData.take_morning, formData.take_noon, formData.take_evening, formData.take_bedtime, formData.meal_timing, scheduleMode]);

  // Load initialData
  useEffect(() => {
    if (initialData) {
      setFormData({
        ...initialData,
        do_not_use_after: initialData.do_not_use_after
          ? new Date(initialData.do_not_use_after).toISOString().split('T')[0]
          : '',
      });

      if (initialData.schedules && initialData.schedules.length > 0) {
        const loaded: ScheduleEntry[] = initialData.schedules
          .map((s: any, i: number) => ({
            label: s.label || `เวลาเตือน #${i + 1}`,
            scheduled_time: s.scheduled_time,
            days_of_week: s.days_of_week || 'MON,TUE,WED,THU,FRI,SAT,SUN',
          }))
          .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));
        setSchedules(loaded);
      }
    }
  }, [initialData]);

  // Mode Handlers
  const switchToPreset = () => {
    setScheduleMode('preset');
    setFormData((prev) => ({
      ...prev,
      take_morning: true,
      take_noon: true,
      take_evening: true,
      take_bedtime: false,
    }));
  };

  const switchToCustom = () => {
    setScheduleMode('custom');
    if (schedules.length === 0) {
      setSchedules([
        { label: 'เวลาเตือน #1', scheduled_time: '08:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
      ]);
    }
  };

  const handleChange = (field: keyof Medication, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSlotToggle = (field: keyof Medication, checked: boolean) => {
    if (scheduleMode !== 'preset') setScheduleMode('preset');
    setFormData((prev) => ({ ...prev, [field]: checked }));
  };

  // Schedule list manipulation (Add / Edit / Remove)
  const handleAddSchedule = () => {
    setSchedules((prev) => [
      ...prev,
      {
        label: `เวลาเตือน #${prev.length + 1}`,
        scheduled_time: '12:00',
        days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN',
      },
    ]);
  };

  const handleRemoveSchedule = (index: number) => {
    const target = schedules[index];
    if (target && target.slotKey && scheduleMode === 'preset') {
      setFormData((prev) => ({ ...prev, [target.slotKey as any]: false }));
    }
    setSchedules((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTimeChange = (index: number, newTime: string) => {
    setSchedules((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = { ...updated[index], scheduled_time: newTime };
      }
      return updated.sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return alert('กรุณากรอกชื่อยา');
    if (schedules.length === 0) return alert('กรุณาเพิ่มเวลาเตือนอย่างน้อย 1 รายการ');

    setLoading(true);
    try {
      const schedulePayload = [...schedules]
        .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time))
        .map((s) => ({
          scheduled_time: s.scheduled_time,
          days_of_week: s.days_of_week,
        }));
      await onSubmit({ ...formData, schedules: schedulePayload });
    } finally {
      setLoading(false);
    }
  };

  const isPresetMode = scheduleMode === 'preset';
  const isCustomMode = scheduleMode === 'custom';

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      {/* General Section */}
      <div className="bg-slate-50 p-3.5 rounded-md border border-slate-200 space-y-3">
        <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
          <Pill className="w-3.5 h-3.5 text-slate-600" />
          ข้อมูลชื่อยาและรายละเอียด
        </h3>
        <div className="grid grid-cols-1 gap-3">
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
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            สรรพคุณ / รายละเอียดเพิ่มเติม <span className="text-[10px] font-normal text-slate-400 ml-1">(Optional)</span>
          </label>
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

        {/* Amount per dose */}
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
              className="w-16 px-2 py-1 rounded bg-slate-100 border border-slate-300 text-slate-900 font-bold text-center text-xs focus:outline-none font-mono"
            />
            <span className="text-xs text-slate-500">เม็ด/แคปซูล</span>
          </div>
        </div>

        {/* Meal timing */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            การรับประทานกับอาหาร <span className="text-[10px] font-normal text-slate-400 ml-1">(Optional)</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleChange('meal_timing', formData.meal_timing === 'BEFORE_MEAL' ? undefined : 'BEFORE_MEAL')}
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
              onClick={() => handleChange('meal_timing', formData.meal_timing === 'AFTER_MEAL' ? undefined : 'AFTER_MEAL')}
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

        {/* Schedule Mode Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            ช่วงเวลาการรับประทาน <span className="text-red-500">*</span>
          </label>

          {/* Option A: เลือกตามมื้อยา */}
          <div
            onClick={switchToPreset}
            className={`p-3 rounded-md border-2 cursor-pointer transition-colors space-y-2.5 ${
              isPresetMode ? 'border-slate-900 bg-white' : 'border-slate-200 bg-slate-50 opacity-50'
            }`}
          >
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="radio"
                name="scheduleMode"
                checked={isPresetMode}
                onChange={switchToPreset}
                className="text-slate-900 focus:ring-slate-400"
              />
              <span className={`font-semibold ${isPresetMode ? 'text-slate-900' : 'text-slate-500'}`}>
                เลือกตามมื้อยามาตรฐาน (เช้า / กลางวัน / เย็น / ก่อนนอน)
              </span>
            </label>

            <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 ${isCustomMode ? 'pointer-events-none' : ''}`}>
              {[
                { key: 'take_morning', label: 'เช้า' },
                { key: 'take_noon', label: 'กลางวัน' },
                { key: 'take_evening', label: 'เย็น' },
                { key: 'take_bedtime', label: 'ก่อนนอน' },
              ].map((item) => {
                const isChecked = !!formData[item.key as keyof Medication];
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2 p-2 rounded-md border text-xs cursor-pointer transition-colors ${
                      isPresetMode && isChecked
                        ? 'bg-slate-200 text-slate-900 font-bold border-slate-400'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => handleSlotToggle(item.key as keyof Medication, e.target.checked)}
                      disabled={isCustomMode}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Option B: กำหนดเวลาเตือนเอง */}
          <div
            onClick={switchToCustom}
            className={`p-3 rounded-md border-2 cursor-pointer transition-colors space-y-2.5 ${
              isCustomMode ? 'border-slate-900 bg-white' : 'border-slate-200 bg-slate-50 opacity-50'
            }`}
          >
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="radio"
                name="scheduleMode"
                checked={isCustomMode}
                onChange={switchToCustom}
                className="text-slate-900 focus:ring-slate-400"
              />
              <span className={`font-semibold ${isCustomMode ? 'text-slate-900' : 'text-slate-500'}`}>
                กำหนดเวลาเตือนเองแบบอิสระ (เพิ่ม / ลบ เวลาเตือนได้ตามต้องการ)
              </span>
            </label>
          </div>
        </div>

        {/* Schedule List Component — Editable with Add and Delete buttons */}
        <div className="bg-white p-3.5 rounded-md border border-slate-200 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-600" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                ตารางเวลาเตือนรับประทานยา ({schedules.length} ครั้ง/วัน)
              </span>
            </div>

            {isCustomMode && (
              <button
                type="button"
                onClick={handleAddSchedule}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3 h-3" />
                เพิ่มเวลาเตือน
              </button>
            )}
          </div>

          {schedules.length === 0 ? (
            <div className="py-4 text-center text-slate-400 italic text-xs">
              ยังไม่มีเวลาเตือนในระบบ กรุณาติ๊กเลือกมื้อยาด้านบน หรือเลือกโหมดกำหนดเวลาเตือนเอง
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {schedules.map((s, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-2.5 rounded-md bg-slate-50 border border-slate-200 hover:border-slate-300 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200 font-sans">
                      {s.label}
                    </span>
                    <input
                      type="time"
                      value={s.scheduled_time}
                      onChange={(e) => handleTimeChange(index, e.target.value)}
                      className="bg-slate-900 text-white text-xs font-mono font-bold px-2 py-1 rounded border-0 focus:outline-none focus:ring-1 focus:ring-slate-700 cursor-pointer"
                    />
                  </div>

                  {isCustomMode && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSchedule(index)}
                      title="ลบเวลาเตือนนี้"
                      className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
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
          คำแนะนำและข้อควรระวังพิเศษ <span className="text-[10px] font-normal text-slate-400 font-sans normal-case ml-1">(Optional)</span>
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
          วันหมดอายุ <span className="text-[10px] font-normal text-slate-400 font-sans normal-case ml-1">(Optional)</span>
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

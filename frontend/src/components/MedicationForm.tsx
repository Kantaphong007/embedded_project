import React, { useState, useEffect } from 'react';
import { PILL_SIZE_OPTIONS, isPillSizeOption } from '../utils/pillSize';
import { Medication, Schedule } from '../types';
import { formatThaiTime } from '../utils/formatTime';
import { Pill, Clock, AlertCircle, FileText, Calendar, Plus, Trash2, AlertTriangle, Check, RefreshCw, Camera, Upload } from 'lucide-react';

interface MedicationFormProps {
  initialData?: Medication | null;
  onSubmit: (data: Partial<Medication>) => Promise<void>;
  onCancel: () => void;
}

type ScheduleMode = 'preset' | 'custom';

interface ScheduleEntry {
  id?: string;
  slotKey?: string;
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
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('preset');
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [formData, setFormData] = useState<Partial<Medication>>({
    name: '',
    pill_size_mm: null,
    description: '',
    amount_per_dose: 1,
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

  // Sync preset slots into schedule array when checkboxes change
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

  const PRESET_INSTRUCTIONS = [
    'กินหลังอาหารทันที',
    'กินยาต่อเนื่องจนหมด',
    'กินยานี้แล้วอาจง่วงซึม',
    'กินเฉพาะเวลาที่มีอาการ',
    'ห้ามกินพร้อมนม/ ยาลดกรด',
    'ดื่มน้ำตามมาก ๆ',
  ];

  interface CustomOtherItem {
    id: string;
    text: string;
    active: boolean;
  }

  const [customOtherItems, setCustomOtherItems] = useState<CustomOtherItem[]>([
    { id: 'other-1', text: '', active: false },
  ]);

  // Load initialData
  useEffect(() => {
    if (initialData) {
      let initialInstructions: string[] = initialData.instructions
        ? [...initialData.instructions]
        : [];

      // Convert legacy flags if instructions array was empty
      if (initialInstructions.length === 0) {
        if (initialData.take_immediately_after) initialInstructions.push('กินหลังอาหารทันที');
        if (initialData.take_until_finished) initialInstructions.push('กินยาต่อเนื่องจนหมด');
        if (initialData.causes_drowsiness) initialInstructions.push('กินยานี้แล้วอาจง่วงซึม');
        if (initialData.take_as_needed) initialInstructions.push('กินเฉพาะเวลาที่มีอาการ');
        if (initialData.avoid_milk_antacids) initialInstructions.push('ห้ามกินพร้อมนม/ ยาลดกรด');
        if (initialData.drink_plenty_water) initialInstructions.push('ดื่มน้ำตามมาก ๆ');
        if (initialData.other_instructions) initialInstructions.push(initialData.other_instructions);
      }

      // Separate preset instructions vs custom "other" instructions
      const customTexts = initialInstructions.filter((item) => !PRESET_INSTRUCTIONS.includes(item));
      if (customTexts.length > 0) {
        setCustomOtherItems(
          customTexts.map((txt, idx) => ({ id: `other-${idx + 1}`, text: txt, active: true }))
        );
      } else {
        setCustomOtherItems([{ id: 'other-1', text: '', active: false }]);
      }

      setFormData({
        ...initialData,
        instructions: initialInstructions,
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
        { label: 'เวลาเตือน #2', scheduled_time: '12:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
        { label: 'เวลาเตือน #3', scheduled_time: '18:00', days_of_week: 'MON,TUE,WED,THU,FRI,SAT,SUN' },
      ]);
    }
  };

  const handleChange = (field: keyof Medication, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('ขนาดไฟล์รูปภาพต้องไม่เกิน 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        handleChange('image_url', event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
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

  const handleLabelChange = (index: number, newLabel: string) => {
    setSchedules((prev) => {
      const updated = [...prev];
      if (updated[index]) {
        updated[index] = { ...updated[index], label: newLabel };
      }
      return updated;
    });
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

  const updateCombinedInstructions = (
    presetItems: string[],
    otherItems: CustomOtherItem[]
  ) => {
    const activeOthers = otherItems
      .filter((item) => item.active && item.text.trim())
      .map((item) => item.text.trim());

    const combined = [...presetItems, ...activeOthers];

    setFormData((prev) => ({
      ...prev,
      instructions: combined,
      take_immediately_after: combined.includes('กินหลังอาหารทันที'),
      take_until_finished: combined.includes('กินยาต่อเนื่องจนหมด'),
      causes_drowsiness: combined.includes('กินยานี้แล้วอาจง่วงซึม'),
      take_as_needed: combined.includes('กินเฉพาะเวลาที่มีอาการ'),
      avoid_milk_antacids: combined.includes('ห้ามกินพร้อมนม/ ยาลดกรด'),
      drink_plenty_water: combined.includes('ดื่มน้ำตามมาก ๆ'),
    }));
  };

  const handleTogglePresetInstruction = (text: string) => {
    const currentPresets = (formData.instructions || []).filter((i) => PRESET_INSTRUCTIONS.includes(i));
    const exists = currentPresets.includes(text);
    const updatedPresets = exists
      ? currentPresets.filter((item) => item !== text)
      : [...currentPresets, text];

    updateCombinedInstructions(updatedPresets, customOtherItems);
  };

  const handleToggleOtherActive = (id: string, forceActive?: boolean) => {
    const updatedOthers = customOtherItems.map((item) => {
      if (item.id === id) {
        return { ...item, active: forceActive !== undefined ? forceActive : !item.active };
      }
      return item;
    });
    setCustomOtherItems(updatedOthers);
    const currentPresets = (formData.instructions || []).filter((i) => PRESET_INSTRUCTIONS.includes(i));
    updateCombinedInstructions(currentPresets, updatedOthers);
  };

  const handleOtherTextChange = (id: string, newText: string) => {
    const updatedOthers = customOtherItems.map((item) => {
      if (item.id === id) {
        return { ...item, text: newText, active: newText.trim().length > 0 ? true : item.active };
      }
      return item;
    });
    setCustomOtherItems(updatedOthers);
    const currentPresets = (formData.instructions || []).filter((i) => PRESET_INSTRUCTIONS.includes(i));
    updateCombinedInstructions(currentPresets, updatedOthers);
  };

  const handleAddOtherItem = () => {
    const newItem: CustomOtherItem = {
      id: `other-${Date.now()}`,
      text: '',
      active: true,
    };
    const updatedOthers = [...customOtherItems, newItem];
    setCustomOtherItems(updatedOthers);
  };

  const handleRemoveOtherItem = (id: string) => {
    const updatedOthers = customOtherItems.filter((item) => item.id !== id);
    const finalOthers = updatedOthers.length > 0 ? updatedOthers : [{ id: `other-${Date.now()}`, text: '', active: false }];
    setCustomOtherItems(finalOthers);
    const currentPresets = (formData.instructions || []).filter((i) => PRESET_INSTRUCTIONS.includes(i));
    updateCombinedInstructions(currentPresets, finalOthers);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return alert('กรุณากรอกชื่อยา');
    if (formData.pill_size_mm != null && !isPillSizeOption(formData.pill_size_mm)) {
      return alert('กรุณาเลือกประเภทเม็ดยาจากรายการ หรือเลือกไม่ระบุ');
    }
    if (!Number.isInteger(formData.amount_per_dose) || formData.amount_per_dose < 1) {
      return alert('กรุณาระบุจำนวนเม็ดเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป');
    }
    if (schedules.length === 0) return alert('กรุณาเพิ่มเวลาเตือนอย่างน้อย 1 รายการ');

    // Form Validation for active "อื่นๆ" options that are empty
    const emptyOtherIndex = customOtherItems.findIndex((item) => item.active && !item.text.trim());
    if (emptyOtherIndex !== -1) {
      alert(`กรุณาระบุข้อความคำแนะนำในช่อง "อื่นๆ" (รายการที่ ${emptyOtherIndex + 1})`);
      return;
    }

    setLoading(true);
    try {
      const schedulePayload = [...schedules]
        .sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time))
        .map((s) => ({
          label: s.label,
          scheduled_time: s.scheduled_time,
          days_of_week: s.days_of_week,
        }));
      await onSubmit({ ...formData, pill_size_mm: formData.pill_size_mm ?? null, schedules: schedulePayload });
    } finally {
      setLoading(false);
    }
  };

  const isPresetMode = scheduleMode === 'preset';
  const isCustomMode = scheduleMode === 'custom';

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-xs">
      {/* General Section */}
      <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-3.5">
        <h3 className="text-xs font-bold text-[#142116] flex items-center gap-2 tracking-tight">
          <Pill className="w-4 h-4 text-[#567d63]" />
          ข้อมูลชื่อยาและรายละเอียด
        </h3>

        {/* Medication Image Upload Field */}
        <div>
          <label className="block text-xs font-bold text-[#142116] mb-1.5 flex items-center justify-between">
            <span>รูปถ่ายรายการยา / บรรจุภัณฑ์</span>
            <span className="text-[10px] font-semibold text-[#718272]">(Optional)</span>
          </label>

          {formData.image_url ? (
            <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-[#d3ded1]">
              <div className="relative group shrink-0">
                <img
                  src={formData.image_url}
                  alt="Medication Preview"
                  className="w-16 h-16 rounded-xl object-cover border border-[#e1ebe0] shadow-2xs"
                />
              </div>
              <div className="flex-1 space-y-1">
                <div className="font-bold text-[#142116] text-xs">รูปภาพอัปโหลดแล้ว</div>
                <div className="flex items-center gap-2 pt-0.5">
                  <label className="btn-secondary !py-1 !px-3 !text-[11px] cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3 h-3 text-[#567d63]" />
                    <span>เปลี่ยนรูป</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleChange('image_url', undefined)}
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline px-1"
                  >
                    ลบรูปภาพ
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <label className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border border-dashed border-[#a8c2a5] hover:border-[#567d63] hover:bg-[#f8faf7] cursor-pointer transition-all group">
              <div className="w-10 h-10 rounded-xl bg-[#f2f6f1] group-hover:bg-[#e2f0e3] flex items-center justify-center text-[#567d63] shrink-0 transition-colors">
                <Camera className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="font-bold text-[#142116] text-xs flex items-center gap-1.5">
                  <span>คลิกเพื่ออัปโหลดรูปถ่ายเม็ดยา หรือซองยา</span>
                </div>
                <div className="text-[11px] text-[#718272] mt-0.5">
                  รองรับไฟล์รูปภาพ JPG, PNG, WEBP (ขนาดไม่เกิน 5MB)
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="medication-name" className="block text-xs font-bold text-[#142116] mb-1.5">
              ชื่อยา (ภาษาอังกฤษเท่านั้น) <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              id="medication-name"
              placeholder="เช่น Paracetamol"
              value={formData.name || ''}
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="medication-pill-size" className="block text-xs font-bold text-[#142116] mb-1.5">
              รูปทรงและขนาดเม็ดยา <span className="text-[10px] font-semibold text-[#718272] ml-1">(Optional)</span>
            </label>
            <select
              id="medication-pill-size"
              aria-describedby="pill-size-help"
              value={formData.pill_size_mm ?? ''}
              onChange={(e) => handleChange('pill_size_mm', e.target.value === '' ? null : Number(e.target.value))}
              className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
            >
              <option value="">ไม่ระบุ</option>
              {formData.pill_size_mm != null && !isPillSizeOption(formData.pill_size_mm) && (
                <option value={formData.pill_size_mm} disabled hidden>ค่าเดิม {formData.pill_size_mm} mm — กรุณาเลือกใหม่</option>
              )}
              {PILL_SIZE_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <p id="pill-size-help" className="mt-1.5 text-[10px] text-[#586759]">เลือกตามรูปทรงและด้านที่กว้างหรือยาวที่สุดของเม็ดยา</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#142116] mb-1.5">
              สรรพคุณ / รายละเอียดเพิ่มเติม <span className="text-[10px] font-semibold text-[#718272] ml-1">(Optional)</span>
            </label>
            <input
              type="text"
              placeholder="เช่น ยาบรรเทาปวด ลดไข้"
              value={formData.description || ''}
              onChange={(e) => handleChange('description', e.target.value)}
              className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#142116] mb-1.5 flex items-center justify-between">
              <span>วันหมดอายุ / ห้ามใช้ยาหลังจากวันที่</span>
              <span className="text-[10px] font-semibold text-[#718272]">(Optional)</span>
            </label>
            <input
              type="date"
              value={formData.do_not_use_after || ''}
              onChange={(e) => handleChange('do_not_use_after', e.target.value)}
              className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Prescription Details */}
      <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-4">
        <h3 className="text-xs font-bold text-[#142116] flex items-center gap-2 tracking-tight border-b border-[#e1ebe0] pb-2.5">
          <FileText className="w-4 h-4 text-[#567d63]" />
          วิธีการรับประทานยา
        </h3>

        {/* Amount per dose */}
        <div className="bg-white p-3.5 rounded-2xl border border-[#d3ded1] flex items-center justify-between">
          <label className="text-xs font-bold text-[#142116]">
            รับประทานครั้งละ (จำนวนเต็ม) <span className="text-rose-600">*</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              step="1"
              min="1"
              required
              value={formData.amount_per_dose ?? ''}
              onChange={(e) => handleChange('amount_per_dose', e.target.value === '' ? undefined : e.target.valueAsNumber)}
              className="w-20 px-3 py-1.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] font-bold text-center text-xs focus:outline-none font-mono"
            />
            <span className="text-xs font-bold text-[#586759]">เม็ด/แคปซูล</span>
          </div>
        </div>

        {/* Meal timing */}
        <div>
          <label className="block text-xs font-bold text-[#142116] mb-1.5">
            การรับประทานกับอาหาร <span className="text-[10px] font-semibold text-[#718272] ml-1">(Optional)</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleChange('meal_timing', formData.meal_timing === 'BEFORE_MEAL' ? undefined : 'BEFORE_MEAL')}
              className={`py-2 px-4 rounded-full text-xs font-bold transition-all ${
                formData.meal_timing === 'BEFORE_MEAL'
                  ? 'bg-[#172218] text-white'
                  : 'bg-white text-[#48564a] border border-[#d3ded1] hover:bg-[#eaf1e9]'
              }`}
            >
              ก่อนอาหาร
            </button>
            <button
              type="button"
              onClick={() => handleChange('meal_timing', formData.meal_timing === 'AFTER_MEAL' ? undefined : 'AFTER_MEAL')}
              className={`py-2 px-4 rounded-full text-xs font-bold transition-all ${
                formData.meal_timing === 'AFTER_MEAL'
                  ? 'bg-[#172218] text-white'
                  : 'bg-white text-[#48564a] border border-[#d3ded1] hover:bg-[#eaf1e9]'
              }`}
            >
              หลังอาหาร
            </button>
          </div>
        </div>

        {/* Schedule Mode Pill Switcher - Reference Image Toggle Pill Style */}
        <div className="space-y-3 pt-2">
          <label className="block text-xs font-bold text-[#142116]">
            ช่วงเวลาการรับประทาน <span className="text-rose-600">*</span>
          </label>

          {/* Reference Image Style Green Pill Switcher */}
          <div className="bg-[#e2f0e3] p-1 rounded-full border border-[#cbe0c9] flex items-center">
            <button
              type="button"
              onClick={switchToPreset}
              className={`flex-1 py-2 px-3 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                isPresetMode
                  ? 'bg-[#567d63] text-white border border-[#486a54]'
                  : 'text-[#2e6840] hover:text-[#1c4d2d] hover:bg-[#d5e7d6]'
              }`}
            >
              <span>มื้อยามาตรฐาน (เช้า/กลางวัน/เย็น/ก่อนนอน)</span>
            </button>

            <button
              type="button"
              onClick={switchToCustom}
              className={`flex-1 py-2 px-3 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                isCustomMode
                  ? 'bg-[#567d63] text-white border border-[#486a54]'
                  : 'text-[#2e6840] hover:text-[#1c4d2d] hover:bg-[#d5e7d6]'
              }`}
            >
              <span>กำหนดเวลาเตือนเองแบบอิสระ</span>
            </button>
          </div>

          {/* Option A: Preset Mode Checkboxes */}
          {isPresetMode && (
            <div className="bg-white p-4 rounded-2xl border border-[#d3ded1] space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: 'take_morning', label: 'เช้า' },
                  { key: 'take_noon', label: 'กลางวัน' },
                  { key: 'take_evening', label: 'เย็น' },
                  { key: 'take_bedtime', label: 'ก่อนนอน' },
                ].map((item) => {
                  const isChecked = !!formData[item.key as keyof Medication];
                  return (
                    <div
                      key={item.key}
                      onClick={() => handleSlotToggle(item.key as keyof Medication, !isChecked)}
                      className={`flex items-center gap-2 p-2.5 rounded-full border text-xs cursor-pointer transition-all font-bold select-none ${
                        isChecked
                          ? 'bg-[#172218] text-white border-[#172218]'
                          : 'bg-[#f2f6f1] text-[#48564a] border-[#d3ded1] hover:bg-[#eaf1e9]'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                          isChecked ? 'bg-[#567d63] text-white border border-white/30' : 'border border-[#a2b59f] bg-white'
                        }`}
                      >
                        {isChecked && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                      </div>
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Schedule List Component */}
        <div className="bg-white p-4 rounded-2xl border border-[#d3ded1] space-y-3">
          <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-2.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#567d63]" />
              <span className="text-xs font-bold text-[#142116] tracking-tight">
                ตารางเวลาเตือนรับประทานยา ({schedules.length} ครั้ง/วัน)
              </span>
            </div>

            {isCustomMode && (
              <button
                type="button"
                onClick={handleAddSchedule}
                className="btn-primary !py-1.5 !px-3.5 !text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                เพิ่มเวลาเตือน
              </button>
            )}
          </div>

          {schedules.length === 0 ? (
            <div className="py-4 text-center text-[#728273] italic text-xs">
              ยังไม่มีเวลาเตือนในระบบ กรุณาติ๊กเลือกมื้อยาด้านบน หรือเลือกโหมดกำหนดเวลาเตือนเอง
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {schedules.map((s, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {isCustomMode ? (
                      <input
                        type="text"
                        value={s.label || ''}
                        onChange={(e) => handleLabelChange(index, e.target.value)}
                        placeholder="ชื่อมื้อ..."
                        className="w-28 text-xs font-bold text-[#142116] bg-white px-3 py-1.5 rounded-full border border-[#d3ded1] focus:border-[#567d63] focus:outline-none"
                      />
                    ) : (
                      <div className="w-28 text-xs font-bold text-[#142116] bg-white px-3 py-1.5 rounded-full border border-[#d3ded1] flex items-center justify-center text-center select-none">
                        {s.label}
                      </div>
                    )}

                    <div className="relative inline-flex items-center">
                      <div className="bg-[#172218] hover:bg-[#0d150e] text-white text-xs font-mono font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-colors cursor-pointer select-none">
                        <span>{formatThaiTime(s.scheduled_time)}</span>
                        <Clock className="w-3.5 h-3.5 text-white" />
                      </div>
                      <input
                        type="time"
                        value={s.scheduled_time}
                        onChange={(e) => handleTimeChange(index, e.target.value)}
                        onClick={(e) => {
                          try {
                            (e.target as any).showPicker?.();
                          } catch (err) {}
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </div>
                  </div>

                  {isCustomMode && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSchedule(index)}
                      title="ลบเวลาเตือนนี้"
                      className="btn-circle !w-8 !h-8 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Special Instruction Section (คำแนะนำเพิ่มเติมบนฉลากยา - string[]) */}
      <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-4">
        <h3 className="text-xs font-bold text-[#142116] flex items-center justify-between tracking-tight border-b border-[#e1ebe0] pb-2.5">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#567d63]" />
            <span>คำแนะนำเพิ่มเติม</span>
            <span className="text-[10px] font-semibold text-[#718272]">(Optional)</span>
          </div>
        </h3>

        <div className="bg-white p-4 rounded-2xl border border-[#d3ded1] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Standard Preset Checkbox Cards */}
            {PRESET_INSTRUCTIONS.map((text) => {
              const isChecked = (formData.instructions || []).includes(text);
              return (
                <div
                  key={text}
                  onClick={() => handleTogglePresetInstruction(text)}
                  className={`flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all select-none ${
                    isChecked
                      ? 'bg-[#172218] text-white border-[#172218] shadow-2xs'
                      : 'bg-[#f8faf7] text-[#142116] border-[#d3ded1] hover:bg-[#eaf1e9]'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all ${
                      isChecked
                        ? 'bg-[#567d63] text-white border border-white/40'
                        : 'border-2 border-[#8ba389] bg-white'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </div>
                  <div className="font-bold text-xs leading-snug">{text}</div>
                </div>
              );
            })}

            {/* Custom "อื่นๆ" Checkbox Cards */}
            {customOtherItems.map((item) => {
              const isChecked = item.active;
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-all ${
                    isChecked
                      ? 'bg-[#172218] text-white border-[#172218] shadow-2xs'
                      : 'bg-[#f8faf7] text-[#142116] border-[#d3ded1]'
                  }`}
                >
                  <div
                    onClick={() => handleToggleOtherActive(item.id)}
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                      isChecked
                        ? 'bg-[#567d63] text-white border border-white/40'
                        : 'border-2 border-[#8ba389] bg-white'
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </div>

                  <div className="flex-1 flex items-center gap-1.5 min-w-0">
                    <span className={`text-xs font-bold shrink-0 ${isChecked ? 'text-white' : 'text-[#142116]'}`}>
                      อื่นๆ:
                    </span>
                    <input
                      type="text"
                      required={isChecked}
                      placeholder="ระบุคำแนะนำ..."
                      value={item.text}
                      onChange={(e) => handleOtherTextChange(item.id, e.target.value)}
                      onFocus={() => {
                        if (!item.active) handleToggleOtherActive(item.id, true);
                      }}
                      className="w-full px-3.5 py-1.5 rounded-full text-xs font-bold bg-white text-[#142116] placeholder-[#728273] border border-[#d3ded1] focus:border-[#567d63] focus:outline-none shadow-2xs transition-all"
                    />
                  </div>

                  {customOtherItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOtherItem(item.id)}
                      className={`p-1 rounded-full transition-colors ${
                        isChecked ? 'hover:bg-white/20 text-white/70 hover:text-white' : 'hover:bg-rose-100 text-[#728273] hover:text-rose-600'
                      }`}
                      title="ลบตัวเลือกอื่นๆ นี้"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Button to add more "อื่นๆ" checkbox cards */}
          <div className="pt-2 border-t border-[#e1ebe0] flex items-center justify-between">
            <span className="text-[11px] text-[#586759]">ต้องการเพิ่มตัวเลือกคำแนะนำอื่นๆ หรือไม่?</span>
            <button
              type="button"
              onClick={handleAddOtherItem}
              className="btn-secondary !py-1.5 !px-3 text-xs flex items-center gap-1.5 hover:bg-[#d5e2d3]"
            >
              <Plus className="w-3.5 h-3.5 text-[#142116]" />
              <span>เพิ่มตัวเลือกอื่นๆ</span>
            </button>
          </div>
        </div>
      </div>

      {/* Form Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="btn-secondary !py-2.5 !px-6"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary !py-2.5 !px-6 flex items-center gap-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
              <span>กำลังบันทึกข้อมูล...</span>
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              <span>บันทึกข้อมูลยา</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};

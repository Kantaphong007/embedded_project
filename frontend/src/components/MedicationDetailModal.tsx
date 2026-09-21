import { pillSizeLabel } from '../utils/pillSize';
import React, { useState, useEffect } from 'react';
import { Medication } from '../types';
import { Modal } from './Modal';
import { MedicationForm } from './MedicationForm';
import { clientApi } from '../api/client';
import { formatThaiTime } from '../utils/formatTime';
import { 
  Pill, 
  Clock, 
  AlertTriangle,
  AlertCircle,
  Box, 
  Sun, 
  Sunset, 
  Moon, 
  Coffee, 
  Droplet, 
  Edit3, 
  FileText,
  ShieldAlert,
  Info,
  CheckCircle2,
  Check,
  Calendar
} from 'lucide-react';

interface MedicationDetailModalProps {
  medication: Medication | null;
  isOpen: boolean;
  onClose: () => void;
  onRefresh?: () => void;
  onEdit?: (medication: Medication) => void;
}

export const MedicationDetailModal: React.FC<MedicationDetailModalProps> = ({
  medication,
  isOpen,
  onClose,
  onRefresh,
  onEdit,
}) => {
  const [isEditing, setIsEditing] = useState(false);

  // Reset isEditing mode when modal opens or medication changes
  useEffect(() => {
    setIsEditing(false);
  }, [medication?.id, isOpen]);

  if (!medication) return null;

  const handleSaveEditedMedication = async (formData: Partial<Medication>) => {
    try {
      await clientApi.updateMedication(medication.id, formData);
      if (onRefresh) {
        onRefresh();
      }
      setIsEditing(false);
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการอัปเดตข้อมูลยา');
    }
  };

  const slotNumber = medication.compartment?.slot_number;

  // 4 Daily meal periods
  const mealPeriods = [
    { key: 'take_morning', label: 'เช้า', active: !!medication.take_morning },
    { key: 'take_noon', label: 'กลางวัน', active: !!medication.take_noon },
    { key: 'take_evening', label: 'เย็น', active: !!medication.take_evening },
    { key: 'take_bedtime', label: 'ก่อนนอน', active: !!medication.take_bedtime },
  ];

  // Prescription advice flags / instructions string array
  const adviceItems: string[] = [];

  const instructionsList = (medication.instructions && medication.instructions.length > 0)
    ? medication.instructions
    : [];

  if (instructionsList.length > 0) {
    instructionsList.forEach((text) => adviceItems.push(text));
  } else {
    // Fallback for legacy data
    if (medication.take_immediately_after) adviceItems.push('กินหลังอาหารทันที');
    if (medication.take_until_finished) adviceItems.push('กินยาต่อเนื่องจนหมด');
    if (medication.causes_drowsiness) adviceItems.push('กินยานี้แล้วอาจง่วงซึม');
    if (medication.take_as_needed) adviceItems.push('กินเฉพาะเวลาที่มีอาการ');
    if (medication.avoid_milk_antacids) adviceItems.push('ห้ามกินพร้อมนม/ ยาลดกรด');
    if (medication.drink_plenty_water) adviceItems.push('ดื่มน้ำตามมาก ๆ');
    if (medication.other_instructions) adviceItems.push(`อื่นๆ: ${medication.other_instructions}`);
  }

  const modalTitle = isEditing
    ? `แก้ไขข้อมูลยา: ${medication.name}`
    : `รายละเอียดข้อมูลยา: ${medication.name}`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={modalTitle}>
      {isEditing ? (
        /* Edit Mode: Interactive MedicationForm */
        <MedicationForm
          initialData={medication}
          onSubmit={handleSaveEditedMedication}
          onCancel={() => setIsEditing(false)}
        />
      ) : (
        /* View Mode: Read-Only layout matching MedicationForm structure */
        <div className="space-y-5 text-xs">
          {/* Section 1: General Info (Form Structure) */}
          <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-2.5">
              <h3 className="text-xs font-bold text-[#142116] flex items-center gap-2 tracking-tight">
                <Pill className="w-4 h-4 text-[#567d63]" />
                ข้อมูลชื่อยาและรายละเอียด
              </h3>
            </div>

            {/* Medication Image Header Card */}
            {medication.image_url && (
              <div className="flex items-center gap-4 bg-white p-3.5 rounded-2xl border border-[#d3ded1]">
                <img
                  src={medication.image_url}
                  alt={medication.name}
                  className="w-20 h-20 rounded-xl object-cover border border-[#e1ebe0] shadow-2xs shrink-0"
                />
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-[#567d63] bg-[#e1eee0] px-2.5 py-0.5 rounded-full border border-[#c6dfc3]">
                    รูปบรรจุภัณฑ์ยา
                  </span>
                  <h4 className="font-bold text-sm text-[#142116]">{medication.name}</h4>
                  {medication.description && (
                    <p className="text-xs text-[#586759] line-clamp-1">{medication.description}</p>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#142116] mb-1.5">
                  ชื่อยา
                </label>
                <div className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold flex items-center justify-between">
                  <span>{medication.name}{medication.pill_size_mm != null && <span className="ml-2 font-normal text-[#586759]">{pillSizeLabel(medication.pill_size_mm)}</span>}</span>
                  {slotNumber ? (
                    <span className="bg-[#567d63] text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs">
                      ช่องที่ #{slotNumber} (กำลังใช้งาน)
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-[#728273] bg-[#f0f4ef] px-2.5 py-0.5 rounded-full border border-[#dce5db]">
                      อยู่ในคลัง
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#142116] mb-1.5">
                  สรรพคุณ / รายละเอียดเพิ่มเติม
                </label>
                <div className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-semibold min-h-[38px] flex items-center">
                  {medication.description || <span className="text-[#728273] italic">-</span>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#142116] mb-1.5">
                  วันหมดอายุ / ห้ามใช้ยาหลังจากวันที่
                </label>
                <div className="w-full px-4 py-2.5 rounded-full bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold flex items-center justify-between">
                  <span>
                    {medication.do_not_use_after
                      ? new Date(medication.do_not_use_after).toLocaleDateString('th-TH')
                      : 'ไม่ได้ระบุ'}
                  </span>
                  <Calendar className="w-3.5 h-3.5 text-[#567d63]" />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Prescription Details (Form Structure) */}
          <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-4">
            <h3 className="text-xs font-bold text-[#142116] flex items-center gap-2 tracking-tight border-b border-[#e1ebe0] pb-2.5">
              <FileText className="w-4 h-4 text-[#567d63]" />
              วิธีการรับประทานยา
            </h3>

            {/* Amount per dose */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#d3ded1] flex items-center justify-between">
              <label className="text-xs font-bold text-[#142116]">
                รับประทานครั้งละ
              </label>
              <div className="flex items-center gap-2">
                <span className="w-20 px-3 py-1.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] font-bold text-center text-xs font-mono">
                  {medication.amount_per_dose || 1}
                </span>
                <span className="text-xs font-bold text-[#586759]">เม็ด/แคปซูล</span>
              </div>
            </div>

            {/* Meal timing */}
            <div>
              <label className="block text-xs font-bold text-[#142116] mb-1.5">
                การรับประทานกับอาหาร
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div
                  className={`py-2 px-4 rounded-full text-xs font-bold text-center transition-all ${
                    medication.meal_timing === 'BEFORE_MEAL'
                      ? 'bg-[#172218] text-white shadow-xs'
                      : 'bg-white text-[#728273] border border-[#d3ded1] opacity-50'
                  }`}
                >
                  ก่อนอาหาร
                </div>
                <div
                  className={`py-2 px-4 rounded-full text-xs font-bold text-center transition-all ${
                    medication.meal_timing === 'AFTER_MEAL'
                      ? 'bg-[#172218] text-white shadow-xs'
                      : 'bg-white text-[#728273] border border-[#d3ded1] opacity-50'
                  }`}
                >
                  หลังอาหาร
                </div>
              </div>
            </div>

            {/* Daily Meal Periods */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#142116]">
                ช่วงเวลาการรับประทานประจำวัน
              </label>
              <div className="bg-white p-4 rounded-2xl border border-[#d3ded1]">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {mealPeriods.map((item) => (
                    <div
                      key={item.key}
                      className={`flex items-center gap-2 p-2.5 rounded-full border text-xs font-bold select-none ${
                        item.active
                          ? 'bg-[#172218] text-white border-[#172218]'
                          : 'bg-[#f2f6f1] text-[#728273] border-[#d3ded1] opacity-50'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                          item.active ? 'bg-[#567d63] text-white' : 'border border-[#a2b59f] bg-white'
                        }`}
                      >
                        {item.active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                      </div>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Schedule List */}
            <div className="bg-white p-4 rounded-2xl border border-[#d3ded1] space-y-3">
              <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-2.5">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#567d63]" />
                  <span className="text-xs font-bold text-[#142116] tracking-tight">
                    ตารางเวลาเตือนรับประทานยา ({medication.schedules?.length || 0} ครั้ง/วัน)
                  </span>
                </div>
              </div>

              {!medication.schedules || medication.schedules.length === 0 ? (
                <div className="py-3 text-center text-[#728273] italic text-xs">
                  ยังไม่ได้กำหนดเวลาเตือนรับประทานยา
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {medication.schedules.map((s, index) => (
                    <div
                      key={s.id || index}
                      className="flex items-center justify-between p-3 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0]"
                    >
                      <div className="w-28 text-xs font-bold text-[#142116] bg-white px-3 py-1.5 rounded-full border border-[#d3ded1] flex items-center justify-center text-center select-none">
                        {s.label || `เวลา #${index + 1}`}
                      </div>

                      <div className="bg-[#172218] text-white text-xs font-mono font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5 select-none">
                        <span>{formatThaiTime(s.scheduled_time)}</span>
                        <Clock className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Special Instruction */}
          {adviceItems.length > 0 && (
            <div className="bg-[#f2f6f1] p-5 rounded-[22px] border border-[#e1ebe0] space-y-3">
              <h3 className="text-xs font-bold text-[#142116] flex items-center justify-between tracking-tight border-b border-[#e1ebe0] pb-2.5">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#567d63]" />
                  <span>คำแนะนำเพิ่มเติม</span>
                </div>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {adviceItems.map((itemText, i) => (
                  <div
                    key={i}
                    className="px-4 py-2.5 rounded-2xl bg-white border border-[#d3ded1] text-[#142116] text-xs font-bold shadow-2xs"
                  >
                    {itemText}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Form Action Buttons (View Mode) */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (onEdit) onEdit(medication);
                setIsEditing(true);
              }}
              className="btn-primary !py-2.5 !px-6 flex items-center gap-2"
            >
              <Edit3 className="w-4 h-4" />
              <span>แก้ไขข้อมูลยา</span>
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

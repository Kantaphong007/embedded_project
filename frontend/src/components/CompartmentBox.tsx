import React, { useState } from 'react';
import { Compartment, Medication } from '../types';
import { clientApi } from '../api/client';
import { Box, CheckCircle2, Clock, PlusCircle, Trash2, AlertCircle, Layers, RefreshCw } from 'lucide-react';

interface CompartmentBoxProps {
  deviceId: string;
  compartments: Compartment[];
  medications: Medication[];
  loading?: boolean;
  onRefresh: () => void;
}

export const CompartmentBox: React.FC<CompartmentBoxProps> = ({
  deviceId,
  compartments,
  medications,
  loading = false,
  onRefresh,
}) => {
  const [updatingSlot, setUpdatingSlot] = useState<number | null>(null);
  const [selectedMedForSlot, setSelectedMedForSlot] = useState<Record<number, string>>({});

  const ACTIVE_DISPENSER_IMAGE = '/images/Gemini_Generated_Image_eqll8eeqll8eeqll (1).jpg';
  const VACANT_DISPENSER_IMAGE = '/images/pocket (1).png';

  // Ensure slots 1, 2, 3 exist
  const slots = [1, 2, 3].map((slotNum) => {
    return (
      compartments.find((c) => c.slot_number === slotNum) || {
        id: `cmp-${slotNum}`,
        slot_number: slotNum,
        device_id: deviceId,
        medication_id: null,
        medication: null,
      }
    );
  });

  // Get medications currently assigned to any slot
  const assignedMedIds = new Set(
    slots.map((s) => s.medication_id).filter((id): id is string => Boolean(id))
  );

  // Unassigned medications available to put into a slot
  const availableMedications = medications.filter((m) => !assignedMedIds.has(m.id));

  // Count unassigned medications in registry
  const unassignedRegistryCount = medications.length - assignedMedIds.size;

  const handleAssignMedication = async (slotNumber: number, medId: string | null) => {
    setUpdatingSlot(slotNumber);
    try {
      await clientApi.updateCompartment(deviceId, slotNumber, medId);
      setSelectedMedForSlot((prev) => ({ ...prev, [slotNumber]: '' }));
      onRefresh();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการปรับเปลี่ยนช่องใส่ยา');
    } finally {
      setUpdatingSlot(null);
    }
  };

  return (
    <div className="swiss-panel p-5 rounded-md space-y-4 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 tracking-tight">
            <Box className="w-4.5 h-4.5 text-slate-800" />
            การจัดวางยาในช่องกล่องยา 3D Hardware (3 Dispenser Modules)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ยาที่บรรจุลงในโมดูลจ่ายยา (สูงสุด 3 ช่อง) เท่านั้นที่จะถือว่า <strong>Active</strong> และเปิดใช้งานระบบแจ้งเตือนอัตโนมัติ
          </p>
        </div>

        {loading ? (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono font-semibold">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-800" />
            <span>LOADING MODULES...</span>
          </div>
        ) : unassignedRegistryCount > 0 ? (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium self-start">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>มียาในคลัง {unassignedRegistryCount} รายการที่ยังไม่ได้ใส่กล่อง</span>
          </div>
        ) : null}
      </div>

      {/* 3 Compartment Hardware Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {loading ? (
          // Skeleton Loading UI for 3 slots
          [1, 2, 3].map((num) => (
            <div
              key={num}
              className="p-4 rounded-lg border-2 border-slate-200 bg-slate-50 space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="w-24 h-4 bg-slate-200 rounded"></div>
                <div className="w-16 h-4 bg-slate-200 rounded"></div>
              </div>
              <div className="h-32 bg-slate-200 rounded-md flex items-center justify-center">
                <RefreshCw className="w-6 h-6 text-slate-400 animate-spin" />
              </div>
              <div className="space-y-2">
                <div className="w-3/4 h-4 bg-slate-200 rounded"></div>
                <div className="w-1/2 h-3 bg-slate-200 rounded"></div>
              </div>
            </div>
          ))
        ) : (
          slots.map((slot) => {
            const med = slot.medication || medications.find((m) => m.id === slot.medication_id);
            const isUpdating = updatingSlot === slot.slot_number;
            const pendingSelectId = selectedMedForSlot[slot.slot_number] || '';

            return (
              <div
                key={slot.slot_number}
                className={`p-4 rounded-lg border-2 transition-all flex flex-col justify-between space-y-3 relative overflow-hidden ${
                  med
                    ? 'bg-white border-slate-900'
                    : 'bg-slate-50/70 border-slate-200 border-dashed hover:border-slate-300'
                }`}
              >
                {/* Individual Slot Updating Glassmorphism Overlay */}
                {isUpdating && (
                  <div className="absolute inset-0 bg-white/85 backdrop-blur-2xs flex flex-col items-center justify-center gap-2 z-30 transition-all">
                    <RefreshCw className="w-6 h-6 text-slate-900 animate-spin" />
                    <span className="text-xs font-bold text-slate-800 font-sans">
                      กำลังปรับเปลี่ยนโมดูล #{slot.slot_number}...
                    </span>
                  </div>
                )}

                {/* Slot Top Header */}
                <div className="flex items-center justify-between z-10">
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-bold flex items-center gap-1">
                    <Layers className="w-3 h-3" />
                    DISPENSER MODULE #{slot.slot_number}
                  </span>

                  {med ? (
                    <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Active ในกล่อง
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                      ว่าง (Vacant)
                    </span>
                  )}
                </div>

                {/* 3D Hardware Device Render View — Active vs Vacant Hardware Models */}
                <div className="relative py-2 flex items-center justify-center">
                  <div className="relative flex items-center justify-center">
                    <img
                      src={med ? ACTIVE_DISPENSER_IMAGE : VACANT_DISPENSER_IMAGE}
                      alt={`Dispenser Module #${slot.slot_number}`}
                      style={med ? { clipPath: 'inset(4px 0 0 0)' } : undefined}
                      className={`h-36 object-contain transition-all hover:scale-105 ${
                        med ? '' : 'opacity-40 grayscale'
                      }`}
                    />
                    {med && (
                      <span className="absolute bottom-0 right-0 bg-emerald-600 text-white text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-full">
                        LOADED
                      </span>
                    )}
                  </div>
                </div>

                {/* Slot Details Section */}
                {med ? (
                  <div className="space-y-2 z-10 bg-slate-50 p-2.5 rounded-md border border-slate-200">
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <span>{med.name}</span>
                      </h4>
                      {med.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{med.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium">
                        ครั้งละ {med.amount_per_dose || 1} เม็ด
                      </span>
                      {med.meal_timing && (
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium">
                          {med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                        </span>
                      )}
                    </div>

                    {med.schedules && med.schedules.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] text-slate-700 bg-white p-1.5 rounded border border-slate-200">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-mono font-bold">
                          {med.schedules.map((s) => s.scheduled_time).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-1 text-center space-y-2.5 z-10">
                    <p className="text-[11px] text-slate-400 italic">
                      โมดูลที่ {slot.slot_number} ยังไม่มีตัวยาบรรจุ
                    </p>

                    <div className="space-y-1.5">
                      <select
                        value={pendingSelectId}
                        onChange={(e) =>
                          setSelectedMedForSlot((prev) => ({
                            ...prev,
                            [slot.slot_number]: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900 font-medium"
                      >
                        <option value="">-- เลือกยาจากคลังใส่ช่องนี้ --</option>
                        {availableMedications.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>

                      {pendingSelectId && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleAssignMedication(slot.slot_number, pendingSelectId)}
                          className="w-full py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1 shadow-2xs"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          บรรจุลงในโมดูล #{slot.slot_number}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Slot Action: Remove from box */}
                {med && (
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => handleAssignMedication(slot.slot_number, null)}
                    className="w-full py-1.5 rounded bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 font-semibold text-[11px] transition-colors flex items-center justify-center gap-1 border border-slate-200 z-10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {isUpdating ? 'กำลังอัปเดต...' : 'ถอดออกจากโมดูล'}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

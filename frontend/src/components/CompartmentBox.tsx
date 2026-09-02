import React, { useState } from 'react';
import { CustomSelect } from './CustomSelect';
import { ConfirmDialog } from './ConfirmDialog';
import { Compartment, Medication } from '../types';
import { clientApi } from '../api/client';
import { formatThaiTime } from '../utils/formatTime';
import { Box, CheckCircle2, Clock, PlusCircle, Trash2, AlertCircle, Layers, RefreshCw, ChevronRight } from 'lucide-react';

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
  const [confirmUnassignSlot, setConfirmUnassignSlot] = useState<{ slotNumber: number; medName: string } | null>(null);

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
    <div className="sage-panel p-6 space-y-5 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e1ebe0] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="sage-badge flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-[#567d63]" />
              3 Dispenser Modules
            </span>
          </div>
          <h2 className="text-base font-bold text-[#142116] tracking-tight mt-1">
            การจัดวางยาในช่องกล่องยา (Smart Dispenser Box)
          </h2>
          <p className="text-xs text-[#586759] mt-0.5">
            ยาที่บรรจุลงในช่องกล่องยา (สูงสุด 3 ชนิด) เท่านั้นที่จะถือว่า <strong className="text-[#1f5c35]">Active</strong> และเปิดระบบแจ้งเตือน
          </p>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-[#586759] font-bold">
            <RefreshCw className="w-4 h-4 animate-spin text-[#567d63]" />
            <span>LOADING MODULES...</span>
          </div>
        ) : unassignedRegistryCount > 0 ? (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fff6e5] border border-[#f7e0b5] text-[#8a5d14] text-xs font-bold self-start">
            <AlertCircle className="w-4 h-4 text-[#d97706] shrink-0" />
            <span>มียาในคลัง {unassignedRegistryCount} รายการที่ยังไม่ได้ใส่กล่อง</span>
          </div>
        ) : null}
      </div>

      {/* 3 Compartment Hardware Slots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {loading ? (
          [1, 2, 3].map((num) => (
            <div
              key={num}
              className="p-5 rounded-[24px] border border-[#e1ebe0] bg-[#f8faf7] space-y-4 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="w-28 h-5 bg-[#e2ebe0] rounded-full"></div>
                <div className="w-20 h-5 bg-[#e2ebe0] rounded-full"></div>
              </div>
              <div className="h-36 bg-[#e2ebe0] rounded-2xl flex items-center justify-center">
                <RefreshCw className="w-6 h-6 text-[#728273] animate-spin" />
              </div>
              <div className="space-y-2">
                <div className="w-3/4 h-4 bg-[#e2ebe0] rounded-full"></div>
                <div className="w-1/2 h-3 bg-[#e2ebe0] rounded-full"></div>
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
                className={`sage-card p-5 flex flex-col justify-between space-y-4 relative transition-all ${
                  med ? 'border-[#b4c7b0]' : 'border-[#dbe3d9] bg-[#fafcf9]'
                }`}
              >
                {/* Individual Slot Updating Glassmorphism Overlay */}
                {isUpdating && (
                  <div className="absolute inset-0 bg-white/90 backdrop-blur-xs flex flex-col items-center justify-center gap-2 z-30 transition-all rounded-[24px]">
                    <RefreshCw className="w-6 h-6 text-[#567d63] animate-spin" />
                    <span className="text-xs font-bold text-[#142116]">
                      กำลังปรับเปลี่ยนโมดูล #{slot.slot_number}...
                    </span>
                  </div>
                )}

                {/* Slot Top Header */}
                <div className="flex items-center justify-between z-10">
                  <span className="btn-dark !py-1 !px-3 !text-[11px] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#567d63]" />
                    MODULE #{slot.slot_number}
                  </span>

                  {med ? (
                    <span className="sage-badge flex items-center gap-1 text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#567d63]" />
                      กำลังใช้งาน
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#728273] bg-[#f0f4ef] px-3 py-1 rounded-full border border-[#dce5db]">
                      ว่าง
                    </span>
                  )}
                </div>

                {/* 3D Hardware Device Render View */}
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
                      <span className="absolute bottom-0 right-0 bg-[#567d63] text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#486a54]">
                        LOADED
                      </span>
                    )}
                  </div>
                </div>

                {/* Slot Details Section */}
                {med ? (
                  <div className="space-y-2.5 z-10 bg-[#f2f6f1] p-3.5 rounded-2xl border border-[#e1ebe0]">
                    <div>
                      <h4 className="font-bold text-[#142116] text-xs flex items-center gap-1.5">
                        <span>{med.name}</span>
                      </h4>
                      {med.description && (
                        <p className="text-[11px] text-[#586759] line-clamp-1 mt-0.5">{med.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#d8e2d7] text-[#142116] font-bold">
                        ครั้งละ {med.amount_per_dose || 1} เม็ด
                      </span>
                      {med.meal_timing && (
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#d8e2d7] text-[#142116] font-bold">
                          {med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                        </span>
                      )}
                    </div>

                    {med.schedules && med.schedules.length > 0 && (
                      <div className="flex items-center gap-1.5 text-[11px] text-[#142116] bg-white p-2 rounded-xl border border-[#d8e2d7]">
                        <Clock className="w-3.5 h-3.5 text-[#567d63] shrink-0" />
                        <span className="font-mono font-bold">
                          {med.schedules.map((s) => formatThaiTime(s.scheduled_time)).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-2 text-center space-y-3 z-10">
                    <p className="text-xs text-[#728273] font-medium italic">
                      ยังไม่มีรายการยาบรรจุในโมดูลที่ {slot.slot_number}
                    </p>

                    <div className="space-y-2">
                      <CustomSelect
                        value={pendingSelectId}
                        onChange={(val) =>
                          setSelectedMedForSlot((prev) => ({
                            ...prev,
                            [slot.slot_number]: val,
                          }))
                        }
                        placeholder="-- เลือกยาจากคลังใส่ช่องนี้ --"
                        options={availableMedications.map((m) => ({
                          value: m.id,
                          label: m.name,
                          sublabel: m.description || undefined,
                        }))}
                      />

                      {pendingSelectId && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => handleAssignMedication(slot.slot_number, pendingSelectId)}
                          className="btn-primary !py-2.5 !px-4 !text-xs w-full flex items-center justify-center gap-1.5"
                        >
                          <PlusCircle className="w-4 h-4" />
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
                    onClick={() => setConfirmUnassignSlot({ slotNumber: slot.slot_number, medName: med.name })}
                    className="btn-secondary !py-2 !px-4 !text-xs w-full flex items-center justify-center gap-1.5 border border-[#cce0cb] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors z-10"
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

      {/* Unassign Medication Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!confirmUnassignSlot}
        title="ยืนยันการถอดยาออกจากโมดูล"
        description={`คุณต้องการถอด "${confirmUnassignSlot?.medName}" ออกจากโมดูล #${confirmUnassignSlot?.slotNumber} ใช่หรือไม่?`}
        confirmText="ยืนยันถอดยา"
        cancelText="ยกเลิก"
        variant="warning"
        loading={updatingSlot !== null}
        onConfirm={async () => {
          if (confirmUnassignSlot) {
            await handleAssignMedication(confirmUnassignSlot.slotNumber, null);
            setConfirmUnassignSlot(null);
          }
        }}
        onCancel={() => setConfirmUnassignSlot(null)}
      />
    </div>
  );
};

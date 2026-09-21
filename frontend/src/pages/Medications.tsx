import { pillSizeLabel } from '../utils/pillSize';
import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Medication } from '../types';
import { formatThaiTime } from '../utils/formatTime';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MedicationForm } from '../components/MedicationForm';
import { MedicationDetailModal } from '../components/MedicationDetailModal';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { 
  Pill, 
  Plus, 
  Edit3, 
  Trash2, 
  Clock, 
  Search, 
  SearchX,
  Inbox,
  AlertTriangle,
  CheckCircle2,
  Info
} from 'lucide-react';

export const Medications: React.FC = () => {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [confirmDeleteMed, setConfirmDeleteMed] = useState<{ id: string; name: string } | null>(null);
  const [viewingMed, setViewingMed] = useState<Medication | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchMeds = async () => {
    setLoading(true);
    try {
      const data = await clientApi.getMedications();
      setMedications(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeds();
  }, []);

  const handleOpenAddModal = () => {
    setEditingMed(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (med: Medication) => {
    setEditingMed(med);
    setIsModalOpen(true);
  };

  const handleSaveMed = async (formData: Partial<Medication>) => {
    try {
      if (editingMed) {
        await clientApi.updateMedication(editingMed.id, formData);
      } else {
        await clientApi.createMedication(formData);
      }
      setIsModalOpen(false);
      fetchMeds();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการบันทึกข้อมูลยา');
    }
  };

  const handleDeleteMed = async (id: string) => {
    setIsDeleting(true);
    try {
      await clientApi.deleteMedication(id);
      setConfirmDeleteMed(null);
      fetchMeds();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการลบยา');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredMeds = medications.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      (m.description && m.description.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#d5ded3]">
        <div>
          <h1 className="text-2xl font-bold text-[#142116] tracking-tight">
            คลังทะเบียนข้อมูลยา (Medication Registry)
          </h1>
          <p className="text-xs text-[#586759] mt-0.5">
            จัดการรายการยา ฉลากยา และการตั้งเวลารับประทานยาสำหรับอุปกรณ์ Smart Pill Box
          </p>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="btn-primary flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่มรายการยาใหม่</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="sage-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#728273] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ค้นหาชื่อยา หรือสรรพคุณ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] text-xs font-bold focus:outline-none focus:border-[#567d63]"
          />
        </div>
        <div className="text-xs font-bold text-[#586759] self-end sm:self-center font-mono">
          รวมทั้งหมด: {filteredMeds.length} รายการ
        </div>
      </div>

      {/* Registry Table */}
      {loading ? (
        <LoadingSkeleton type="table" count={4} />
      ) : filteredMeds.length === 0 ? (
        <EmptyState
          title={search ? 'ไม่พบรายการยาที่ค้นหา' : 'ยังไม่มีรายการยาในคลัง'}
          description={search ? 'ลองค้นหาด้วยคำค้นอื่น' : 'กดปุ่ม "เพิ่มรายการยาใหม่" ด้านบนเพื่อเริ่มลงทะเบียนยา'}
          icon={search ? SearchX : Inbox}
        />
      ) : (
        <div className="sage-panel p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#f2f6f1] border-b border-[#e1ebe0] text-[#586759] font-bold tracking-tight">
                  <th className="py-3.5 px-5">ชื่อรายการยา</th>
                  <th className="py-3.5 px-5">สถานะ</th>
                  <th className="py-3.5 px-5">ขนาดและเวลารับประทาน</th>
                  <th className="py-3.5 px-5">คำแนะนำบนฉลากยา</th>
                  <th className="py-3.5 px-5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5eae3]">
                {filteredMeds.map((med) => (
                  <tr key={med.id} className="hover:bg-[#f8faf7] transition-colors">
                    {/* Name */}
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        {med.image_url ? (
                          <img
                            src={med.image_url}
                            alt={med.name}
                            onClick={() => setViewingMed(med)}
                            className="w-10 h-10 rounded-xl object-cover border border-[#d3ded1] cursor-pointer hover:opacity-90 transition-opacity shrink-0 shadow-2xs"
                          />
                        ) : (
                          <div
                            onClick={() => setViewingMed(med)}
                            className="w-10 h-10 rounded-xl bg-[#e2f0e3] border border-[#c6dfc3] flex items-center justify-center text-[#567d63] cursor-pointer shrink-0"
                          >
                            <Pill className="w-5 h-5" />
                          </div>
                        )}
                        <div>
                          <div
                            onClick={() => setViewingMed(med)}
                            className="font-bold text-[#142116] text-xs hover:text-[#567d63] cursor-pointer transition-colors"
                            title="คลิกเพื่อดูรายละเอียด"
                          >
                            {med.name}
                            {med.pill_size_mm != null && <span className="ml-2 font-normal text-[#586759]">{pillSizeLabel(med.pill_size_mm)}</span>}
                          </div>
                          {med.description && (
                            <div className="text-[11px] text-[#586759] mt-0.5">{med.description}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-4 px-5">
                      {med.compartment ? (
                        med.compartment.is_active !== false ? (
                          <span className="sage-badge flex items-center gap-1.5 text-[10px] whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#567d63]"></span>
                            <span>ช่องที่ #{med.compartment.slot_number} (กำลังใช้งาน)</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-[#64748b] bg-[#f1f5f9] border border-[#cbd5e1] px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#94a3b8]"></span>
                            <span>ช่องที่ #{med.compartment.slot_number} (ปิดการจ่ายยา)</span>
                          </span>
                        )
                      ) : (
                        <span className="text-[10px] font-bold text-[#728273] bg-[#f0f4ef] px-2.5 py-1 rounded-full border border-[#dce5db] inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#728273]"></span>
                          <span>อยู่ในคลัง</span>
                        </span>
                      )}
                    </td>

                    {/* Amount & Intake */}
                    <td className="py-4 px-5 space-y-1">
                      <div className="font-bold text-[#142116]">
                        ครั้งละ {med.amount_per_dose || 1} เม็ด
                      </div>
                      {med.meal_timing && (
                        <div className="text-[#586759] text-[11px] font-semibold">
                          ({med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'})
                        </div>
                      )}
                      {med.schedules && med.schedules.length > 0 && (
                        <div className="text-[#567d63] font-mono text-[11px] font-bold">
                          {med.schedules.map((s) => formatThaiTime(s.scheduled_time)).join(', ')}
                        </div>
                      )}
                    </td>

                    {/* Label Advice */}
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap gap-1.5 max-w-xs">
                        {med.take_immediately_after && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#f2f6f1] text-[#142116] border border-[#d3ded1] text-[10px] font-bold">
                            ทานหลังอาหารทันที
                          </span>
                        )}
                        {med.take_until_finished && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#f2f6f1] text-[#142116] border border-[#d3ded1] text-[10px] font-bold">
                            ทานจนหมด
                          </span>
                        )}
                        {med.causes_drowsiness && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#92400e] border border-[#fef3c7] text-[10px] font-bold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-[#d97706]" />
                            อาจง่วงซึม
                          </span>
                        )}
                        {med.do_not_use_after && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fffbeb] text-[#92400e] border border-[#fef3c7] text-[10px] font-bold">
                            หมดอายุ: {new Date(med.do_not_use_after).toLocaleDateString('th-TH')}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-4 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewingMed(med)}
                          className="btn-circle !w-8 !h-8 hover:bg-[#e2f0e3] hover:border-[#b4c7b0]"
                          title="ดูรายละเอียดฉลากยา"
                        >
                          <Info className="w-3.5 h-3.5 text-[#567d63]" />
                        </button>
                        <button
                          onClick={() => handleOpenEditModal(med)}
                          className="btn-circle !w-8 !h-8"
                          title="แก้ไข"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#142116]" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteMed({ id: med.id, name: med.name })}
                          className="btn-circle !w-8 !h-8 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                          title="ลบ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Form Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingMed ? 'แก้ไขข้อมูลรายการยา' : 'เพิ่มรายการยาใหม่'}
      >
        <MedicationForm
          initialData={editingMed}
          onSubmit={handleSaveMed}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>

      {/* Medication Detail Inspector Modal */}
      <MedicationDetailModal
        medication={viewingMed}
        isOpen={!!viewingMed}
        onClose={() => setViewingMed(null)}
        onRefresh={fetchMeds}
        onEdit={handleOpenEditModal}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!confirmDeleteMed}
        title="ยืนยันการลบรายการยา"
        description={`คุณต้องการลบ "${confirmDeleteMed?.name}" ออกจากคลังใช่หรือไม่? ข้อมูลประวัติและการตั้งค่าที่เกี่ยวข้องจะถูกลบออกจากระบบ`}
        confirmText="ยืนยันลบยา"
        cancelText="ยกเลิก"
        variant="danger"
        loading={isDeleting}
        onConfirm={() => {
          if (confirmDeleteMed) {
            handleDeleteMed(confirmDeleteMed.id);
          }
        }}
        onCancel={() => setConfirmDeleteMed(null)}
      />
    </div>
  );
};

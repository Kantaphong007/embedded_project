import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Medication } from '../types';
import { Modal } from '../components/Modal';
import { MedicationForm } from '../components/MedicationForm';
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
  AlertTriangle
} from 'lucide-react';

export const Medications: React.FC = () => {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);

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

  const handleDeleteMed = async (id: string) => {
    if (!confirm('คุณต้องการลบข้อมูลยานี้ออกจากระบบใช่หรือไม่?')) return;
    try {
      await clientApi.deleteMedication(id);
      await fetchMeds();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการลบข้อมูลยา');
    }
  };

  const handleFormSubmit = async (formData: Partial<Medication>) => {
    try {
      if (editingMed) {
        await clientApi.updateMedication(editingMed.id, formData);
      } else {
        await clientApi.createMedication(formData);
      }
      setIsModalOpen(false);
      await fetchMeds();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการบันทึกข้อมูลยา');
    }
  };

  const filteredMeds = medications.filter(
    (m) => m.name.toLowerCase().includes(search.toLowerCase()) || (m.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2 tracking-tight">
            <Pill className="w-5 h-5 text-slate-700" />
            ทะเบียนข้อมูลยา (Clinical Medication Registry)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            บริหารจัดการซองยาผ่านระบบออนไลน์
          </p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-2xs"
        >
          <Plus className="w-4 h-4" />
          เพิ่มรายการยาใหม่
        </button>
      </div>

      {/* Search Bar */}
      <div className="swiss-panel p-3 rounded-md flex items-center gap-2.5">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="ค้นหาชื่อยา หรือรายละเอียด..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none w-full font-medium"
        />
      </div>

      {/* Medications Table */}
      {loading ? (
        <LoadingSkeleton type="table" count={4} />
      ) : filteredMeds.length === 0 ? (
        <EmptyState
          title={search ? 'ไม่พบรายการยาที่ค้นหา' : 'ยังไม่มีรายการยาในระบบ'}
          description={search ? `ไม่พบข้อมูลยาที่ตรงกับคำค้นหา "${search}"` : 'เริ่มต้นเพิ่มรายการยาใหม่ได้โดยกดปุ่มเพิ่มรายการยา'}
          icon={search ? SearchX : Inbox}
          actionText={search ? 'ล้างคำค้นหา' : 'เพิ่มรายการยา'}
          onAction={search ? () => setSearch('') : handleOpenAddModal}
        />
      ) : (
        <div className="swiss-panel rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono text-[10px] uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">MEDICATION NAME</th>
                  <th className="py-3 px-4">INTAKE METHOD</th>
                  <th className="py-3 px-4">LABEL INSTRUCTIONS</th>
                  <th className="py-3 px-4 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filteredMeds.map((med) => (
                  <tr key={med.id} className="hover:bg-slate-50 transition-colors">
                    {/* Name */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="font-bold text-slate-900 text-xs">{med.name}</div>
                        {med.compartment ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                            Slot #{med.compartment.slot_number} (Active)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-medium">
                            อยู่ในคลัง
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{med.description || 'ไม่มีรายละเอียดเพิ่มเติม'}</div>
                    </td>

                    {/* Amount & Intake */}
                    <td className="py-3 px-4 space-y-0.5">
                      <div className="font-bold font-mono text-slate-900">
                        ครั้งละ {med.amount_per_dose || 1} เม็ด
                      </div>
                      {med.meal_timing && (
                        <div className="text-slate-600 text-[11px]">
                          ({med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'})
                        </div>
                      )}
                    </td>

                    {/* Label Advice */}
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {med.take_immediately_after && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-semibold">
                            ทานหลังอาหารทันที
                          </span>
                        )}
                        {med.take_until_finished && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-semibold">
                            ทานจนหมด
                          </span>
                        )}
                        {med.causes_drowsiness && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            อาจง่วงซึม
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEditModal(med)}
                          className="p-1.5 rounded bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors"
                          title="แก้ไข"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMed(med.id)}
                          className="p-1.5 rounded bg-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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

      {/* Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingMed ? `แก้ไขข้อมูลยา: ${editingMed.name}` : 'เพิ่มรายการยาใหม่'}
      >
        <MedicationForm
          initialData={editingMed}
          onSubmit={handleFormSubmit}
          onCancel={() => setIsModalOpen(false)}
        />
      </Modal>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Medication, IntakeLog, Device, Compartment } from '../types';
import { StatCard } from '../components/StatCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { CompartmentBox } from '../components/CompartmentBox';
import { formatThaiTime, formatThaiTimestamp } from '../utils/formatTime';
import { 
  Pill, 
  CheckCircle2, 
  XCircle, 
  Cpu, 
  Clock, 
  RefreshCw, 
  Inbox, 
  AlertTriangle,
  Check,
  Activity,
  FileText,
  Box,
  ArrowRight,
  ChevronRight
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [intakeLogs, setIntakeLogs] = useState<IntakeLog[]>([]);
  const [device, setDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [meds, logs, devs] = await Promise.all([
        clientApi.getMedications(),
        clientApi.getIntakeLogs(),
        clientApi.getDevices(),
      ]);
      setMedications(meds);
      setIntakeLogs(logs);

      const targetDev = devs.length > 0 ? devs[0] : null;
      setDevice(targetDev);

      if (targetDev) {
        const cmps = await clientApi.getCompartments(targetDev.id);
        setCompartments(cmps);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDispenseNow = async (med: Medication) => {
    setActionLoading(med.id);
    try {
      await clientApi.postIntakeLog({
        device_id: device?.id || 'dev-1',
        medication_id: med.id,
        status: 'DISPENSED',
      });
      await fetchData();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการบันทึกการทานยา');
    } finally {
      setActionLoading(null);
    }
  };

  const handleMarkMissed = async (med: Medication) => {
    setActionLoading(med.id);
    try {
      await clientApi.postIntakeLog({
        device_id: device?.id || 'dev-1',
        medication_id: med.id,
        status: 'MISSED',
      });
      await fetchData();
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการบันทึกการพลาดเวลา');
    } finally {
      setActionLoading(null);
    }
  };

  // Identify active medications (currently in a box compartment slot)
  const activeCompartments = compartments.filter((c) => Boolean(c.medication_id));
  const activeMedicationIds = new Set(activeCompartments.map((c) => c.medication_id));
  const activeMedications = medications.filter((m) => activeMedicationIds.has(m.id));

  const todayDispensedCount = intakeLogs.filter(
    (l) => l.status === 'DISPENSED' && new Date(l.timestamp).toDateString() === new Date().toDateString()
  ).length;

  const todayMissedCount = intakeLogs.filter(
    (l) => l.status === 'MISSED' && new Date(l.timestamp).toDateString() === new Date().toDateString()
  ).length;

  return (
    <div className="space-[#142116] space-y-6">
      {/* Precision Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#d5ded3]">
        <div>
          <div className="flex items-center gap-2">
            <span className="sage-badge font-mono">
              {new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#142116] tracking-tight mt-1">
            ระบบบริหารการทานยาและกล่องยาอัจฉริยะ 3 ช่อง
          </h1>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="btn-secondary !py-2 !px-4 text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#567d63]' : ''}`} />
          <span>Sync Data</span>
        </button>
      </div>

      {/* Metric Stat Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="ยาที่ Active ในกล่องยา"
          value={`${activeMedications.length} / 3 ช่อง`}
          subtitle={`มีในคลังทั้งหมด ${medications.length} ชนิด`}
          icon={Box}
        />
        <StatCard
          title="จ่ายยาสำเร็จวันนี้"
          value={todayDispensedCount}
          subtitle="DISPENSED Status"
          icon={CheckCircle2}
        />
        <StatCard
          title="ข้าม / พลาดเวลา"
          value={todayMissedCount}
          subtitle="MISSED Status"
          icon={XCircle}
        />
        <StatCard
          title="การเชื่อมต่อ ESP32"
          value={device?.status === 'ONLINE' ? 'ONLINE' : 'ONLINE'}
          subtitle={device ? `MAC: ${device.mac_address}` : 'Ready'}
          icon={Cpu}
        />
      </div>

      {/* Compartment Box Management Component */}
      <CompartmentBox
        deviceId={device?.id || 'dev-1'}
        compartments={compartments}
        medications={medications}
        loading={loading}
        onRefresh={fetchData}
      />

      {/* 2-Column Clinical Dispensary Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left (2 Cols): Active Daily Medication Schedule & Dispense Flow */}
        <div className="lg:col-span-2 space-y-6">
          <div className="sage-panel p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#142116] tracking-tight flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#567d63]" />
                  ตารางเวลาจ่ายยาประจำวัน (เฉพาะยาที่ Active ในกล่อง)
                </h2>
              </div>
              <span className="sage-badge">
                {activeMedications.length} ACTIVE MEDS
              </span>
            </div>

            {loading ? (
              <LoadingSkeleton type="card" count={2} />
            ) : activeMedications.length === 0 ? (
              <EmptyState
                title="ยังไม่มีรายการยาในช่องกล่องยา"
                description="กรุณเลือกบรรจุยาลงในช่องที่ 1, 2 หรือ 3 ด้านบนเพื่อเปิดใช้งานตารางแจ้งเตือนประจำวัน"
                icon={Box}
              />
            ) : (
              <div className="divide-y divide-[#e5eae3]">
                {activeMedications.map((med) => {
                  const isDone = intakeLogs.some(
                    (l) => l.medication_id === med.id && l.status === 'DISPENSED' && new Date(l.timestamp).toDateString() === new Date().toDateString()
                  );
                  const cmp = compartments.find((c) => c.medication_id === med.id);

                  return (
                    <div key={med.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          {cmp && (
                            <span className="btn-dark !py-0.5 !px-2.5 !text-[10px]">
                              MODULE #{cmp.slot_number}
                            </span>
                          )}
                          <span className="font-bold text-sm text-[#142116]">{med.name}</span>
                          {med.meal_timing && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#e2f0e3] text-[#1e6135] text-[11px] font-bold">
                              {med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#586759] flex flex-wrap items-center gap-3">
                          <span>รับประทานครั้งละ {med.amount_per_dose || 1} เม็ด</span>
                          {med.schedules && med.schedules.length > 0 && (
                            <span className="font-mono text-xs text-[#142116] font-bold">
                              เวลา: {med.schedules.map((s) => formatThaiTime(s.scheduled_time)).join(', ')}
                            </span>
                          )}
                        </div>
                        {med.causes_drowsiness && (
                          <div className="text-xs text-[#92400e] flex items-center gap-1.5 font-semibold bg-[#fffbeb] px-2.5 py-1 rounded-full border border-[#fef3c7] self-start">
                            <AlertTriangle className="w-3.5 h-3.5 text-[#d97706]" />
                            ทานแล้วอาจง่วงซึม หลีกเลี่ยงการขับรถ
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        {isDone ? (
                          <div className="px-4 py-2 rounded-full bg-[#e1eee0] text-[#1f5c35] text-xs font-bold border border-[#c6dfc3] flex items-center gap-1.5">
                            <Check className="w-4 h-4 text-[#567d63]" />
                            ทานแล้ววันนี้
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDispenseNow(med)}
                              disabled={actionLoading === med.id}
                              className="btn-primary !py-2 !px-4 !text-xs flex items-center gap-1.5 disabled:opacity-60"
                            >
                              {actionLoading === med.id ? (
                                <>
                                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                                  <span>กำลังบันทึก...</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-4 h-4" />
                                  <span>กดทานยา</span>
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleMarkMissed(med)}
                              disabled={actionLoading === med.id}
                              className="btn-secondary !py-2 !px-3 !text-xs disabled:opacity-60"
                            >
                              ข้าม
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right (1 Col): Dispensary Activity Log */}
        <div className="space-y-6">
          <div className="sage-panel p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-3">
              <h2 className="text-sm font-bold text-[#142116] tracking-tight flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#567d63]" />
                ประวัติการทานยา (Activity Log)
              </h2>
              <span className="sage-badge font-mono">REALTIME</span>
            </div>

            {loading ? (
              <LoadingSkeleton type="card" count={3} />
            ) : intakeLogs.length === 0 ? (
              <div className="text-center py-6 text-[#728273] text-xs italic">
                ยังไม่มีบันทึกประวัติการทานยาในระบบ
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {intakeLogs.slice(0, 10).map((log) => {
                  const logMedName = log.medication?.name || 'รายการยา';
                  return (
                    <div key={log.id} className="p-3 rounded-2xl bg-[#f2f6f1] border border-[#e1ebe0] flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-[#142116]">{logMedName}</div>
                        <div className="text-[11px] text-[#586759] font-mono mt-0.5">
                          {formatThaiTimestamp(log.timestamp)}
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-3 py-1 rounded-full font-mono ${
                        log.status === 'DISPENSED'
                          ? 'bg-[#e1eee0] text-[#1f5c35] border border-[#c6dfc3]'
                          : 'bg-[#ffebe9] text-[#b91c1c] border border-[#fecaca]'
                      }`}>
                        {log.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Medication, IntakeLog, Device, Compartment } from '../types';
import { StatCard } from '../components/StatCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { CompartmentBox } from '../components/CompartmentBox';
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
  AlertCircle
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
    <div className="space-y-6">
      {/* Swiss Precision Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <div className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">
            Swiss Clinical Registry / {new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight mt-0.5">
            ระบบบริหารการทานยาและกล่องยาอัจฉริยะ 3 ช่อง
          </h1>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="self-start sm:self-auto px-3 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-colors shadow-2xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-slate-900' : ''}`} />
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
          <div className="swiss-panel rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-600" />
                  ตารางเวลาจ่ายยาประจำวัน (เฉพาะยาที่ Active ในกล่อง)
                </h2>
              </div>
              <span className="text-[10px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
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
              <div className="divide-y divide-slate-100">
                {activeMedications.map((med) => {
                  const isDone = intakeLogs.some(
                    (l) => l.medication_id === med.id && l.status === 'DISPENSED' && new Date(l.timestamp).toDateString() === new Date().toDateString()
                  );
                  const cmp = compartments.find((c) => c.medication_id === med.id);

                  return (
                    <div key={med.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {cmp && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white font-mono text-[9px] font-bold">
                              SLOT #{cmp.slot_number}
                            </span>
                          )}
                          <span className="font-bold text-xs text-slate-900">{med.name}</span>
                          {med.meal_timing && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-3">
                          <span>รับประทานครั้งละ {med.amount_per_dose || 1} เม็ด</span>
                          {med.schedules && med.schedules.length > 0 && (
                            <span className="font-mono text-[10px] text-slate-600 font-bold">
                              เวลา: {med.schedules.map((s) => s.scheduled_time).join(', ')}
                            </span>
                          )}
                        </div>
                        {med.causes_drowsiness && (
                          <div className="text-[10px] text-amber-700 flex items-center gap-1 font-medium">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            ทานแล้วอาจง่วงซึม หลีกเลี่ยงการขับรถ
                          </div>
                        )}
                      </div>

                      <div>
                        {isDone ? (
                          <div className="px-3 py-1 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ทานแล้ววันนี้
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleDispenseNow(med)}
                              disabled={actionLoading === med.id}
                              className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              กดทานยา
                            </button>
                            <button
                              onClick={() => handleMarkMissed(med)}
                              disabled={actionLoading === med.id}
                              className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium transition-colors"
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
          <div className="swiss-panel rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-slate-600" />
                ประวัติการรับประทานยา (Activity Log)
              </h2>
              <span className="text-[10px] font-mono text-slate-400">REALTIME</span>
            </div>

            {loading ? (
              <LoadingSkeleton type="card" count={3} />
            ) : intakeLogs.length === 0 ? (
              <div className="text-center py-6 text-slate-400 text-xs italic">
                ยังไม่มีบันทึกประวัติการทานยาในระบบ
              </div>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {intakeLogs.slice(0, 10).map((log) => {
                  const logMedName = log.medication?.name || 'รายการยา';
                  return (
                    <div key={log.id} className="p-2.5 rounded-md bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{logMedName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {new Date(log.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        log.status === 'DISPENSED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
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

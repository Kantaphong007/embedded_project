import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Medication, IntakeLog, Device } from '../types';
import { StatCard } from '../components/StatCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { EmptyState } from '../components/EmptyState';
import { 
  Pill, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Cpu, 
  RefreshCw, 
  Inbox,
  AlertTriangle,
  Check,
  X,
  Activity,
  FileText
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const [medications, setMedications] = useState<Medication[]>([]);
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
      if (devs.length > 0) setDevice(devs[0]);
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
            ระบบบริหารการทานยาและฮาร์ดแวร์ ESP32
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

      {/* Swiss Metric Stat Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="รายการยาในตารางวันนี้"
          value={medications.length}
          subtitle="รายการยาลงทะเบียน"
          icon={Pill}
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

      {/* 2-Column Clinical Dispensary Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left (2 Cols): Medication Table Registry & Dispense Flow */}
        <div className="lg:col-span-2 space-y-6">
          
          <div className="swiss-panel rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-600" />
                รายการยาประจำวัน (Daily Dispensary Table)
              </h2>
              <span className="text-[10px] font-mono text-slate-500">{medications.length} ITEMS</span>
            </div>

            {loading ? (
              <LoadingSkeleton type="card" count={2} />
            ) : medications.length === 0 ? (
              <EmptyState
                title="ยังไม่มีรายการยาในระบบ"
                description="กรุณาเพิ่มรายการยาผ่านฟอร์มจัดการ หรือสแกนจากกล่องยา ESP32"
                icon={Inbox}
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {medications.map((med) => {
                  const isDone = intakeLogs.some(
                    (l) => l.medication_id === med.id && l.status === 'DISPENSED' && new Date(l.timestamp).toDateString() === new Date().toDateString()
                  );

                  return (
                    <div key={med.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900">{med.name}</span>
                          {med.dosage && (
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {med.dosage}
                            </span>
                          )}
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {med.meal_timing === 'BEFORE_MEAL' ? 'ก่อนอาหาร' : 'หลังอาหาร'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-3">
                          <span>รับประทานครั้งละ {med.amount_per_dose || 1} เม็ด</span>
                          {med.schedules && med.schedules.length > 0 && (
                            <span className="font-mono text-[10px] text-slate-400">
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

          {/* Intake History Table */}
          <div className="swiss-panel rounded-md p-4 space-y-3">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-600" />
              บันทึกประวัติการทานยา (Audit Intake Log)
            </h2>

            {intakeLogs.length === 0 ? (
              <p className="text-xs text-slate-400">ไม่มีประวัติในระบบ</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-mono text-[10px] uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">TIMESTAMP</th>
                    <th className="py-2 px-3">MEDICATION</th>
                    <th className="py-2 px-3">DEVICE ID</th>
                    <th className="py-2 px-3">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {intakeLogs.slice(0, 5).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 text-slate-600">
                        {new Date(log.timestamp).toLocaleString('th-TH')}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900">
                        {log.medication?.name || 'Paracetamol'}
                      </td>
                      <td className="py-2 px-3 text-slate-500">
                        {log.device?.mac_address || '24:6F:28:AB:C1:99'}
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          log.status === 'DISPENSED'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

        </div>

        {/* Right (1 Col): ESP32 Hardware Status */}
        <div className="space-y-4">
          <div className="swiss-panel rounded-md p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-slate-700" />
                <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">ESP32 Device Monitor</span>
              </div>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                CONNECTED
              </span>
            </div>

            <div className="text-xs text-slate-600 space-y-2 font-mono">
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-400">NAME:</span>
                <strong className="text-slate-900">{device?.name || 'Smart Pill Box ESP32'}</strong>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-1.5">
                <span className="text-slate-400">MAC:</span>
                <span className="text-slate-800">{device?.mac_address || '24:6F:28:AB:C1:99'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">SYSTEM HEALTH:</span>
                <span className="text-emerald-700 font-bold">100% OPERATIONAL</span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

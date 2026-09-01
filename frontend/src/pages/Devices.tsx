import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Device, Medication, Compartment } from '../types';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CompartmentBox } from '../components/CompartmentBox';
import { 
  Cpu, 
  Wifi, 
  RefreshCw, 
  Send, 
  CheckCircle2, 
  Terminal,
  ShieldCheck,
  Check,
  X,
  Key
} from 'lucide-react';

export const Devices: React.FC = () => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [loading, setLoading] = useState(true);

  // ESP32 Simulator State: Post Intake Log
  const [simMac, setSimMac] = useState('24:6F:28:AB:C1:99');
  const [simApiKey, setSimApiKey] = useState('esp32_sec_key_246f28abc199');
  const [logMedId, setLogMedId] = useState('');
  const [logStatus, setLogStatus] = useState('DISPENSED');
  const [logSuccess, setLogSuccess] = useState<string | null>(null);

  const fetchDevices = async () => {
    setLoading(true);
    try {
      const [devs, meds] = await Promise.all([
        clientApi.getDevices(),
        clientApi.getMedications(),
      ]);
      setDevices(devs);
      setMedications(meds);
      if (meds.length > 0 && !logMedId) setLogMedId(meds[0].id);

      if (devs.length > 0) {
        const cmps = await clientApi.getCompartments(devs[0].id);
        setCompartments(cmps);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  // Simulate ESP32 Dispensing Pill Log (POST /api/intake-logs)
  const handleSimulateIntakeLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logMedId) return alert('กรุณาเลือกรายการยาที่ต้องการทดสอบ');
    try {
      await clientApi.postIntakeLog({
        device_id: simMac,
        medication_id: logMedId,
        status: logStatus,
      });
      setLogSuccess(`[ESP32 LOG OK] ส่ง Payload ไปยัง POST /api/intake-logs สำเร็จ! (Status: ${logStatus})`);
      await fetchDevices();
      setTimeout(() => setLogSuccess(null), 5000);
    } catch (e) {
      alert('เกิดข้อผิดพลาดในการส่ง Log จากเครื่อง ESP32');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-slate-700" />
            การเชื่อมต่ออุปกรณ์ IoT & Hardware Test Bench
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            มอนิเตอร์สถานะกล่องยา ESP32, จัดช่องบรรจุยาในกล่อง และทดสอบจำลองยิง Payload การจ่ายยา
          </p>
        </div>
        <button
          onClick={fetchDevices}
          className="self-start px-3 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 shadow-2xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-slate-900' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Connected Devices List */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <Wifi className="w-4 h-4 text-emerald-600" />
          อุปกรณ์ ESP32 ที่ลงทะเบียนในระบบ
        </h2>

        {loading ? (
          <LoadingSkeleton type="card" count={2} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {devices.map((dev) => (
              <div key={dev.id} className="swiss-panel p-4 rounded-md flex items-center justify-between">
                <div className="space-y-0.5 font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <h3 className="font-bold text-slate-900 text-sm font-sans">{dev.name}</h3>
                  </div>
                  <p className="text-slate-500">MAC: {dev.mac_address}</p>
                  <p className="text-slate-400 text-[11px] flex items-center gap-1">
                    <Key className="w-3 h-3 text-slate-400" />
                    API Key: {dev.api_key || 'esp32_sec_key_246f28abc199'}
                  </p>
                </div>
                <div className="p-2.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compartment Box Slot Management Component */}
      <CompartmentBox
        deviceId={devices.length > 0 ? devices[0].id : 'dev-1'}
        compartments={compartments}
        medications={medications}
        loading={loading}
        onRefresh={fetchDevices}
      />

      {/* Hardware Simulator Section */}
      <div className="space-y-4 pt-3 border-t border-slate-200">
        <div className="flex items-center gap-2 text-slate-900 font-bold text-xs uppercase tracking-wider">
          <Terminal className="w-4 h-4 text-slate-600" />
          เครื่องมือจำลองสัญญาณจ่ายยาจาก ESP32 (Dispense Payload Simulator)
        </div>

        <div className="swiss-panel p-5 rounded-md space-y-3 max-w-xl">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5 text-slate-600" />
              ESP32 Dispense Payload Test
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
              POST /api/intake-logs
            </span>
          </div>

          <p className="text-xs text-slate-500">
            จำลองเมื่อกล่องยาหมุนจ่ายยา และเซนเซอร์จับการหยิบยาบันทึกประวัติการทานยาเข้าสู่ระบบ
          </p>

          {logSuccess && (
            <div className="p-2.5 rounded bg-emerald-50 text-emerald-800 text-xs font-mono border border-emerald-200 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>{logSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSimulateIntakeLog} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ESP32 MAC Address</label>
                <input
                  type="text"
                  value={simMac}
                  onChange={(e) => setSimMac(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-md bg-slate-50 border border-slate-300 text-slate-900 font-mono text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ESP32 API Key (X-API-KEY)</label>
                <input
                  type="text"
                  value={simApiKey}
                  onChange={(e) => setSimApiKey(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-md bg-slate-50 border border-slate-300 text-slate-900 font-mono text-xs focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">เลือกรายการยาที่ต้องการทดสอบจ่าย</label>
              <select
                value={logMedId}
                onChange={(e) => setLogMedId(e.target.value)}
                className="w-full px-3 py-1.5 rounded-md bg-slate-50 border border-slate-300 text-slate-900 text-xs font-medium focus:outline-none"
              >
                {medications.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">สถานะ Payload</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLogStatus('DISPENSED')}
                  className={`py-1.5 rounded-md text-xs font-bold border transition-colors flex items-center justify-center gap-1 ${
                    logStatus === 'DISPENSED'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  DISPENSED (จ่ายสำเร็จ)
                </button>
                <button
                  type="button"
                  onClick={() => setLogStatus('MISSED')}
                  className={`py-1.5 rounded-md text-xs font-bold border transition-colors flex items-center justify-center gap-1 ${
                    logStatus === 'MISSED'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  MISSED (พลาดเวลา)
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              ส่ง Payload ยิง API /api/intake-logs
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

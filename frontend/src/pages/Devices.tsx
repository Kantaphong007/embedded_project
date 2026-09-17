import React, { useState, useEffect } from 'react';
import { clientApi } from '../api/client';
import { Device, Medication, Compartment } from '../types';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CompartmentBox } from '../components/CompartmentBox';
import { CustomSelect } from '../components/CustomSelect';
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

  const fetchDevices = async (silent = false) => {
    if (!silent) setLoading(true);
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
      if (!silent) setLoading(false);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#d5ded3]">
        <div>
          <h1 className="text-2xl font-bold text-[#142116] tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-[#567d63]" />
            การเชื่อมต่ออุปกรณ์ IoT & Hardware Test Bench
          </h1>
          <p className="text-xs text-[#586759] mt-0.5">
            มอนิเตอร์สถานะกล่องยา ESP32, จัดช่องบรรจุยาในกล่อง และทดสอบจำลองยิง Payload การจ่ายยา
          </p>
        </div>
        <button
          onClick={() => fetchDevices()}
          className="btn-secondary !py-2 !px-4 text-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#567d63]' : ''}`} />
          <span>รีเฟรชสถานะ</span>
        </button>
      </div>

      {/* Connected Devices List */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold text-[#142116] uppercase tracking-wider flex items-center gap-2">
          <Wifi className="w-4 h-4 text-[#567d63]" />
          อุปกรณ์ ESP32 ที่ลงทะเบียนในระบบ
        </h2>

        {loading ? (
          <LoadingSkeleton type="card" count={1} />
        ) : (
          <div className="max-w-sm">
            {devices.map((dev) => (
              <div key={dev.id} className="sage-panel p-5 flex items-center justify-between">
                <div className="space-y-1 font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#567d63] animate-pulse"></span>
                    <h3 className="font-bold text-[#142116] text-sm font-sans">{dev.name}</h3>
                  </div>
                  <p className="text-[#586759]">MAC: {dev.mac_address}</p>
                  <p className="text-[#728273] text-[11px] flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-[#728273]" />
                    API Key: {dev.api_key || 'esp32_sec_key_246f28abc199'}
                  </p>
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
      <div className="space-y-4 pt-4 border-t border-[#d5ded3]">
        <div className="flex items-center gap-2 text-[#142116] font-bold text-xs uppercase tracking-wider">
          <Terminal className="w-4 h-4 text-[#567d63]" />
          เครื่องมือจำลองสัญญาณจ่ายยาจาก ESP32 (Dispense Payload Simulator)
        </div>

        <div className="sage-panel p-6 space-y-4 max-w-xl">
          <div className="flex items-center justify-between border-b border-[#e1ebe0] pb-3">
            <h3 className="font-bold text-[#142116] text-xs flex items-center gap-2 uppercase tracking-wide">
              <CheckCircle2 className="w-4 h-4 text-[#567d63]" />
              ESP32 Dispense Payload Test
            </h3>
            <span className="sage-badge font-mono">
              POST /api/intake-logs
            </span>
          </div>

          <p className="text-xs text-[#586759]">
            จำลองเมื่อกล่องยาหมุนจ่ายยา และเซนเซอร์จับการหยิบยาบันทึกประวัติการทานยาเข้าสู่ระบบ
          </p>

          {logSuccess && (
            <div className="p-3 rounded-2xl bg-[#e1eee0] text-[#1f5c35] text-xs font-mono border border-[#c6dfc3] flex items-center gap-2">
              <Check className="w-4 h-4 text-[#567d63]" />
              <span>{logSuccess}</span>
            </div>
          )}

          <form onSubmit={handleSimulateIntakeLog} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#142116] mb-1.5">ESP32 MAC Address</label>
                <input
                  type="text"
                  value={simMac}
                  onChange={(e) => setSimMac(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] font-mono text-xs focus:outline-none focus:border-[#567d63]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#142116] mb-1.5">ESP32 API Key</label>
                <input
                  type="text"
                  value={simApiKey}
                  onChange={(e) => setSimApiKey(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] font-mono text-xs focus:outline-none focus:border-[#567d63]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#142116] mb-1.5">เลือกรายการยาที่ต้องการทดสอบจ่าย</label>
              <CustomSelect
                value={logMedId}
                onChange={setLogMedId}
                placeholder="-- เลือกยาที่ต้องการทดสอบ --"
                options={medications.map((m) => ({
                  value: m.id,
                  label: m.name,
                  sublabel: m.description || undefined,
                }))}
              />
            </div>

            <div>
              <label className="block font-bold text-[#142116] mb-1.5">สถานะ Payload</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setLogStatus('DISPENSING')}
                  className={`py-2.5 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    logStatus === 'DISPENSING'
                      ? 'bg-[#8a5d14] text-white shadow-xs'
                      : 'bg-[#f2f6f1] text-[#48564a] border border-[#d3ded1] hover:bg-[#eaf1e9]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  DISPENSING (กำลังจ่าย)
                </button>
                <button
                  type="button"
                  onClick={() => setLogStatus('DISPENSED')}
                  className={`py-2.5 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    logStatus === 'DISPENSED'
                      ? 'bg-[#172218] text-white shadow-xs'
                      : 'bg-[#f2f6f1] text-[#48564a] border border-[#d3ded1] hover:bg-[#eaf1e9]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 text-[#567d63]" />
                  DISPENSED (จ่ายสำเร็จ)
                </button>
                <button
                  type="button"
                  onClick={() => setLogStatus('MISSED')}
                  className={`py-2.5 rounded-full text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                    logStatus === 'MISSED'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-[#f2f6f1] text-[#48564a] border border-[#d3ded1] hover:bg-[#eaf1e9]'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                  MISSED (ข้ามเวลา)
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary w-full !py-3 flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              ส่ง Payload ยิง API /api/intake-logs
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

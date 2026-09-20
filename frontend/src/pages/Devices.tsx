import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { clientApi } from '../api/client';
import { Device, Medication, Compartment } from '../types';
import { useAuth } from '../context/AuthContext';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { CompartmentBox } from '../components/CompartmentBox';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Cpu, Wifi, RefreshCw, QrCode, Unplug } from 'lucide-react';
import { deviceSelectionKey, selectedPairedDevice, notifyDevicesChanged } from '../utils/selectedDevice';

export const Devices: React.FC = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [compartments, setCompartments] = useState<Compartment[]>([]);
  const [selected, setSelected] = useState<Device | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unpairing, setUnpairing] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchDevices = async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [devs, meds] = await Promise.all([clientApi.getDevices({ allowMock: false }), clientApi.getMedications()]);
      const target = selectedPairedDevice(devs, user?.id);
      setDevices(devs); setMedications(meds); setSelected(target);
      setCompartments(target ? await clientApi.getCompartments(target.id) : []);
    } catch { setError('โหลดอุปกรณ์ไม่ได้ กรุณาลองรีเฟรชอีกครั้ง'); setSelected(null); setCompartments([]); }
    finally { if (!silent) setLoading(false); }
  };
  useEffect(() => { void fetchDevices(); }, [user?.id]);

  const unpair = async () => {
    if (!unpairing) return;
    setBusy(true); setError('');
    try {
      await clientApi.unpairDevice(unpairing.id);
      setUnpairing(null); notifyDevicesChanged(); await fetchDevices();
    } catch (err: any) { setError(err?.response?.data?.message || 'ยกเลิกการจับคู่ไม่สำเร็จ'); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6">
    <div className="flex flex-wrap justify-between gap-4 pb-3 border-b border-[#d5ded3]">
      <div><h1 className="text-2xl font-bold flex items-center gap-2"><Cpu className="w-6 h-6 text-[#567d63]" />กล่องยาและการเชื่อมต่อ</h1><p className="text-xs text-[#586759] mt-2">สแกน QR บนกล่องเพื่อตั้งค่า Wi-Fi และจับคู่กับบัญชี</p></div>
      <button onClick={() => fetchDevices()} disabled={loading} className="btn-secondary flex items-center gap-2"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />รีเฟรช</button>
    </div>
    {error && <p role="alert" className="p-4 rounded-2xl bg-rose-50 text-rose-700">{error}</p>}
    {loading ? <LoadingSkeleton type="card" count={1} /> : <>
      {devices.length === 0 && <div className="sage-panel p-6 space-y-2"><h2 className="font-bold">ยังไม่มีกล่องยาที่จับคู่</h2><p className="text-sm">สแกน QR ที่หน้ากล่อง แล้วทำตามขั้นตอนตั้งค่า Wi-Fi กล่องจะปรากฏที่นี่เมื่อเชื่อมต่อสำเร็จ</p></div>}
      <div className="grid gap-4 sm:grid-cols-2">
        {devices.map(dev => {
          const paired = dev.user_id === user?.id;
          return <div key={dev.id} className="sage-panel p-5 space-y-4">
            <div><h2 className="font-bold flex items-center gap-2"><Wifi className={`w-4 h-4 ${dev.status === 'ONLINE' ? 'text-[#567d63]' : 'text-slate-400'}`} />{dev.name}</h2><p className="text-xs font-mono mt-2">MAC: {dev.mac_address}</p><p className="text-xs mt-1">{paired ? `จับคู่แล้ว · ${dev.status}` : 'ยังไม่ได้จับคู่กับบัญชี'}</p></div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link to={`/setup/${dev.id}`} className="btn-primary">{paired ? 'เปลี่ยน Wi-Fi' : 'ตั้งค่าและจับคู่'}</Link>
              <Link to={`/devices/${dev.id}/label`} className="btn-secondary flex items-center gap-1"><QrCode className="w-4 h-4" />พิมพ์ QR</Link>
              {paired && <button onClick={() => setUnpairing(dev)} className="btn-secondary flex items-center gap-1 text-rose-700"><Unplug className="w-4 h-4" />ยกเลิกการจับคู่</button>}
            </div>
            {paired && <button disabled={selected?.id === dev.id} onClick={() => {
              localStorage.setItem(deviceSelectionKey(user!.id), dev.id); notifyDevicesChanged(); void fetchDevices();
            }} className="text-xs font-bold text-[#567d63] underline disabled:no-underline">{selected?.id === dev.id ? 'กำลังแสดงกล่องนี้' : 'เลือกแสดงกล่องนี้'}</button>}
          </div>;
        })}
      </div>
      {selected && <CompartmentBox key={selected.id} deviceId={selected.id} compartments={compartments} medications={medications} loading={loading} onRefresh={fetchDevices} />}
    </>}
    <ConfirmDialog isOpen={Boolean(unpairing)} title="ยกเลิกการจับคู่กล่องยา" description={`ยกเลิก ${unpairing?.name || ''} จากบัญชีนี้ นำรายการยาออกจากช่อง ปิดช่องจ่ายและยกเลิกคำสั่งที่ค้างอยู่ฝั่งเซิร์ฟเวอร์ โดยเก็บข้อมูลยาและประวัติไว้ในบัญชีเดิม เครื่องที่ Offline จะรับการเปลี่ยนแปลงเมื่อเชื่อมต่ออีกครั้ง รหัส Wi-Fi ในกล่องจะยังอยู่`} confirmText="ยกเลิกการจับคู่" loading={busy} onConfirm={unpair} onCancel={() => { if (!busy) setUnpairing(null); }} />
  </div>;
};

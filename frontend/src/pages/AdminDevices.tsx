import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, Pencil, Plus, QrCode, RefreshCw, Search, Unplug } from 'lucide-react';
import { clientApi } from '../api/client';
import { AdminDevice, Device } from '../types';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { Modal } from '../components/Modal';
import { notifyDevicesChanged } from '../utils/selectedDevice';

const message = (err: any) => {
  const detail = err?.response?.data?.message;
  return Array.isArray(detail) ? detail.join(' · ') : detail || 'ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง';
};

export const AdminDevices: React.FC = () => {
  const [devices, setDevices] = useState<AdminDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [editor, setEditor] = useState<'new' | AdminDevice | null>(null);
  const [name, setName] = useState('');
  const [mac, setMac] = useState('');
  const [formError, setFormError] = useState('');
  const [created, setCreated] = useState<Device | null>(null);
  const [unpairing, setUnpairing] = useState<AdminDevice | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setLoading(true); setError('');
    try { setDevices(await clientApi.getAdminDevices()); }
    catch (err) { setError(message(err)); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);

  const edit = (device: 'new' | AdminDevice) => {
    setEditor(device); setFormError('');
    setName(device === 'new' ? '' : device.name);
    setMac(device === 'new' ? '' : device.mac_address);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor || busy) return;
    setBusy(true); setFormError('');
    try {
      if (editor === 'new') setCreated(await clientApi.registerDevice(name.trim(), mac.trim().toUpperCase()));
      else await clientApi.renameDevice(editor.id, name.trim());
      setEditor(null); notifyDevicesChanged(); await refresh();
    } catch (err) { setFormError(message(err)); }
    finally { setBusy(false); }
  };
  const unpair = async () => {
    if (!unpairing || busy) return;
    setBusy(true); setError('');
    try {
      await clientApi.unpairDevice(unpairing.id);
      setUnpairing(null); notifyDevicesChanged(); await refresh();
    } catch (err) { setUnpairing(null); setError(message(err)); }
    finally { setBusy(false); }
  };
  const visible = devices.filter(device => {
    const text = `${device.name} ${device.mac_address} ${device.user?.name || ''} ${device.user?.email || ''}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) &&
      (filter === 'all' || (filter === 'paired' ? Boolean(device.user_id) : !device.user_id));
  });

  return <div className="space-y-6">
    <div className="flex flex-wrap justify-between items-start gap-4 pb-4 border-b border-[#d5ded3]">
      <div><p className="text-xs font-bold text-[#567d63] mb-2">ผู้ดูแลระบบ</p><h1 className="text-2xl font-bold flex items-center gap-2"><Cpu className="w-6 h-6" />จัดการกล่องทั้งหมด</h1><p className="text-sm text-[#586759] mt-2">เลือกกล่องเพื่อเปิดฉลาก QR และพิมพ์สำหรับติดกล่องยา</p></div>
      <div className="flex gap-2"><button onClick={() => void refresh()} disabled={loading || busy} className="btn-secondary flex items-center gap-2"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />รีเฟรช</button><button onClick={() => edit('new')} disabled={busy} className="btn-primary flex items-center gap-2"><Plus className="w-4 h-4" />ลงทะเบียนกล่อง</button></div>
    </div>
    {error && <p role="alert" className="p-4 rounded-2xl bg-rose-50 text-rose-700">{error}</p>}
    {created && <div className="sage-panel p-5 space-y-3" role="status">
      <h2 className="font-bold">ลงทะเบียน {created.name} แล้ว</h2>
      <p className="text-sm">คัดลอก API key นี้ไปใส่ DEVICE_API_KEY ใน secrets.h ของกล่องก่อนอัปโหลดเฟิร์มแวร์ ระบบไม่แสดงค่านี้ในรายการกล่อง</p>
      <code className="block p-3 bg-[#f2f6f1] rounded-xl break-all select-all">{created.api_key}</code>
      <div className="flex flex-wrap gap-3"><Link to={`/admin/devices/${created.id}/label`} className="btn-primary">พิมพ์ QR ของกล่องใหม่</Link><button className="btn-secondary" onClick={() => setCreated(null)}>บันทึก API key แล้ว · ปิด</button></div>
    </div>}
    <div className="grid grid-cols-3 gap-3">
      {[['กล่องทั้งหมด', devices.length], ['ออนไลน์', devices.filter(d => d.status === 'ONLINE').length], ['รอจับคู่', devices.filter(d => !d.user_id).length]].map(([label, count]) => <div key={label} className="sage-panel p-4"><p className="text-xs text-[#586759]">{label}</p><p className="text-2xl font-bold mt-1">{count}</p></div>)}
    </div>
    <div className="flex flex-wrap gap-3">
      <label className="flex items-center gap-2 flex-1 min-w-48 bg-white border border-[#d5ded3] rounded-xl px-3"><Search className="w-4 h-4" /><input aria-label="ค้นหากล่องหรือเจ้าของ" className="w-full py-3 bg-transparent outline-none text-sm" placeholder="ค้นหาชื่อกล่อง, MAC หรือเจ้าของ" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="สถานะการจับคู่" className="rounded-xl border border-[#d5ded3] bg-white px-3 text-sm" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">ทุกกล่อง</option><option value="paired">จับคู่แล้ว</option><option value="unpaired">รอจับคู่</option></select>
    </div>
    {loading ? <LoadingSkeleton type="card" count={2} /> : <div className="grid gap-4 xl:grid-cols-2">
      {visible.length === 0 && <p className="sage-panel p-6 text-sm">{devices.length ? 'ไม่พบกล่องที่ตรงกับการค้นหา' : 'ยังไม่มีกล่องในระบบ กดลงทะเบียนกล่องเพื่อเริ่มต้น'}</p>}
      {visible.map(device => <article key={device.id} className="sage-panel relative p-5 space-y-4 hover:border-[#567d63] transition-colors">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-bold break-words">{device.name}</h2><p className="text-xs font-mono mt-1">{device.mac_address}</p></div><span className={`text-xs font-bold rounded-full px-3 py-1 ${device.status === 'ONLINE' ? 'bg-green-50 text-green-800' : 'bg-slate-100 text-slate-600'}`}>{device.status}</span></div>
        <div className="text-sm space-y-1 bg-[#f2f6f1] rounded-xl p-3"><p className="break-words">เจ้าของ: {device.user ? device.user.name : 'ยังไม่ได้จับคู่'}</p>{device.user && <p className="text-xs text-[#586759] break-all">{device.user.email}</p>}<p className="text-xs text-[#586759]">ติดต่อครั้งล่าสุด: {device.last_seen_at ? new Date(device.last_seen_at).toLocaleString('th-TH') : 'ยังไม่เคยเชื่อมต่อ'}</p>{device.firmware_version && <p className="text-xs text-[#586759]">เฟิร์มแวร์: {device.firmware_version}</p>}</div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to={`/admin/devices/${device.id}/label`} aria-label={`เปิดฉลาก QR ของ ${device.name}`} className="btn-primary flex items-center gap-1 after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-2 focus-visible:after:ring-[#567d63]"><QrCode className="w-4 h-4" />เปิดฉลาก QR</Link>
          <button disabled={busy} onClick={() => edit(device)} className="relative z-10 btn-secondary flex items-center gap-1"><Pencil className="w-4 h-4" />แก้ชื่อ</button>
          {device.user_id && <button disabled={busy} onClick={() => setUnpairing(device)} className="relative z-10 btn-secondary flex items-center gap-1 text-rose-700"><Unplug className="w-4 h-4" />ยกเลิกการจับคู่</button>}
        </div>
      </article>)}
    </div>}
    <Modal isOpen={Boolean(editor)} onClose={() => { if (!busy) setEditor(null); }} title={editor === 'new' ? 'ลงทะเบียนกล่องใหม่' : 'แก้ชื่อกล่อง'}>
      <form onSubmit={save} className="space-y-4">
        {formError && <p role="alert" className="text-sm text-rose-700">{formError}</p>}
        <label className="block text-sm font-bold">ชื่อกล่อง<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className="block w-full mt-2 p-3 rounded-xl border border-[#d5ded3]" /></label>
        {editor === 'new' && <label className="block text-sm font-bold">MAC ของ ESP32 (Station MAC)<input required pattern="([A-Fa-f0-9]{2}:){5}[A-Fa-f0-9]{2}" placeholder="AA:BB:CC:DD:EE:FF" value={mac} onChange={e => setMac(e.target.value)} className="block w-full mt-2 p-3 rounded-xl border border-[#d5ded3] font-mono" /></label>}
        <div className="flex gap-2"><button type="submit" disabled={busy || !name.trim()} className="btn-primary">{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button><button type="button" disabled={busy} onClick={() => setEditor(null)} className="btn-secondary">ยกเลิก</button></div>
      </form>
    </Modal>
    <ConfirmDialog isOpen={Boolean(unpairing)} title="ยกเลิกการจับคู่กล่องยา" description={`ยกเลิก ${unpairing?.name || ''} จาก ${unpairing?.user?.name || 'เจ้าของเดิม'} นำยาออกจากช่อง ปิดช่องจ่าย และยกเลิกคำสั่งค้าง ข้อมูลยาและประวัติยังอยู่ในบัญชีเดิม กล่องที่ Offline จะรับการเปลี่ยนแปลงเมื่อกลับมาเชื่อมต่อ รหัส Wi-Fi ในกล่องจะยังอยู่`} confirmText="ยกเลิกการจับคู่" loading={busy} onConfirm={unpair} onCancel={() => { if (!busy) setUnpairing(null); }} />
  </div>;
};

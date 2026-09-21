import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Copy, Wifi, RefreshCw } from 'lucide-react';
import { clientApi } from '../api/client';

const errorMessage = (error: any) => {
  const message = error?.response?.data?.message;
  return typeof message === 'string' ? message : 'ติดต่อระบบไม่ได้ กรุณาลองอีกครั้ง';
};

export const DeviceSetup: React.FC = () => {
  const { id = '' } = useParams();
  const [device, setDevice] = useState<Awaited<ReturnType<typeof clientApi.getDeviceSetup>> | null>(null);
  const [session, setSession] = useState<Awaited<ReturnType<typeof clientApi.createDeviceSetupSession>> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setDevice(null); setSession(null); setCompleted(false); setError('');
    clientApi.getDeviceSetup(id).then(data => { if (!cancelled) setDevice(data); })
      .catch(err => { if (!cancelled) setError(errorMessage(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (!session || completed) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      setNow(Date.now());
      try {
        const status = await clientApi.getDeviceSetupStatus(id, session.session_id);
        if (!cancelled && status.completed) setCompleted(true);
      } catch { /* Switching to the setup AP intentionally disconnects this tab from the internet. */ }
      if (!cancelled) timer = setTimeout(poll, 5000);
    };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [id, session, completed]);

  const createSession = async () => {
    setBusy(true); setError(''); setCopied(false);
    try { setSession(await clientApi.createDeviceSetupSession(id)); setNow(Date.now()); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };
  const expired = session && now >= Date.parse(session.expires_at);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#142116] flex items-center gap-2"><Wifi className="w-6 h-6" />ตั้งค่า Wi-Fi กล่องยา</h1>
        <p className="text-sm text-[#586759] mt-2">ตั้งค่าเครือข่ายและจับคู่กล่องกับบัญชีที่คุณล็อกอินอยู่</p>
      </div>
      {loading && <p role="status">กำลังตรวจสอบกล่องยา...</p>}
      {error && <div role="alert" className="p-4 rounded-2xl bg-rose-50 text-rose-700">{error}</div>}
      {device && !completed && <>
        <div className="sage-panel p-5 space-y-2"><h2 className="font-bold">{device.name}</h2><p className="text-xs font-mono">MAC: {device.mac_address}</p></div>
        <ol className="space-y-4 list-decimal list-inside text-sm">
          <li className="sage-panel p-5 space-y-3">
            <span className="font-bold">สร้างรหัสตั้งค่า ก่อนเปลี่ยนเครือข่ายของมือถือ</span>
            <p>รหัสนี้บอกกล่องว่าให้จับคู่กับบัญชีที่คุณล็อกอินอยู่ กดสร้างแล้วคัดลอกไปวางในหน้า Setup ของกล่องพร้อมข้อมูล Wi-Fi บ้าน</p>
            <p className="text-xs text-[#586759]">รหัสตั้งค่าไม่ใช่รหัสผ่าน Wi-Fi ใช้ได้ 15 นาทีและใช้กับกล่องนี้เท่านั้น ตอนนี้ให้มือถือเชื่อมอินเทอร์เน็ตตามปกติก่อน</p>
            {!session || expired ? <button className="btn-primary" disabled={busy} onClick={createSession}>{busy ? 'กำลังสร้าง...' : expired ? 'รหัสหมดอายุ — สร้างรหัสใหม่' : 'สร้างรหัสตั้งค่า'}</button> : <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3"><code className="text-lg font-bold tracking-wide select-all break-all">{session.token}</code>
                <button className="btn-secondary flex items-center gap-1" onClick={async () => {
                  try { await navigator.clipboard.writeText(session.token); setCopied(true); }
                  catch { setError('คัดลอกอัตโนมัติไม่ได้ ให้กดค้างที่รหัสแล้วเลือกคัดลอก'); }
                }}><Copy className="w-4 h-4" />{copied ? 'คัดลอกแล้ว' : 'คัดลอกรหัส'}</button></div>
              <p className="text-xs">หมดอายุเวลา {new Date(session.expires_at).toLocaleTimeString('th-TH')}</p>
            </div>}
          </li>
          <li className="sage-panel p-5 space-y-3"><span className="font-bold">เชื่อมมือถือกับ Wi-Fi ของกล่อง</span>
            <p>เปิดกล่อง ถ้าเคยตั้งค่าแล้ว ให้กดปุ่ม CONFIRM ค้างขณะเปิดเครื่องประมาณ 3 วินาที</p>
            <p>เข้าเมนู Wi-Fi ของมือถือ เลือก <strong className="break-all">{device.setup_ssid}</strong> และใช้รหัส Wi-Fi Setup ที่พิมพ์บนสติกเกอร์</p>
            <p className="text-xs text-[#586759]">เครือข่ายนี้ไม่มีอินเทอร์เน็ต ให้เลือกเชื่อมต่อไว้ และอย่าปิดแท็บนี้</p>
          </li>
          <li className="sage-panel p-5 space-y-3"><span className="font-bold">กรอก Wi-Fi บ้านบนหน้า Setup ของกล่อง</span>
            <p>เลือกเครือข่าย 2.4 GHz ใส่รหัสผ่าน Wi-Fi และวางรหัสตั้งค่าจากข้อ 1 แล้วกดเชื่อมต่อ</p>
            <a className="btn-primary inline-flex" href="http://192.168.4.1" target="_blank" rel="noreferrer">เปิดหน้า Setup ของกล่อง</a>
            <p className="text-xs text-[#586759]">หากไม่เปิดอัตโนมัติ ให้พิมพ์ http://192.168.4.1 ในเบราว์เซอร์ รหัสผ่าน Wi-Fi ส่งตรงให้กล่อง ไม่ถูกเก็บบนเว็บไซต์นี้</p>
          </li>
          <li className="sage-panel p-5 space-y-3"><span className="font-bold">กลับมาเชื่อม Wi-Fi บ้านหรืออินเทอร์เน็ตมือถือ</span>
            <p>หลังกล่องแจ้งว่าตั้งค่าสำเร็จ กลับมาที่แท็บนี้เพื่อดูผลการจับคู่</p>
            {session && <p role="status" className="flex items-center gap-2 text-[#586759]"><RefreshCw className="w-4 h-4" />รอผลจากกล่องยา...</p>}
          </li>
        </ol>
      </>}
      {completed && <div className="sage-panel p-6 space-y-4" role="status"><CheckCircle2 className="w-10 h-10 text-[#567d63]" /><h2 className="text-xl font-bold">ตั้งค่าและจับคู่สำเร็จ</h2><p>กล่องเชื่อมต่ออินเทอร์เน็ตและยืนยันบัญชีแล้ว</p><Link to="/devices" className="btn-primary inline-flex">ไปจัดการกล่องยา</Link></div>}
      <Link to="/devices" className="text-sm text-[#567d63] underline">กลับหน้าฮาร์ดแวร์ ESP32</Link>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import { clientApi } from '../api/client';

export const DeviceSetupLabel: React.FC = () => {
  const { id = '' } = useParams();
  const [label, setLabel] = useState<Awaited<ReturnType<typeof clientApi.getDeviceSetupLabel>> | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setLabel(null); setError(''); setCopied(false);
    clientApi.getDeviceSetupLabel(id).then(data => { if (!cancelled) setLabel(data); })
      .catch(err => { if (!cancelled) setError(err?.response?.data?.message || 'โหลดสติกเกอร์ไม่ได้'); });
    return () => { cancelled = true; };
  }, [id]);
  const url = label ? `${window.location.origin}${label.setup_path}` : '';
  const svg = useMemo(() => {
    if (!url) return '';
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
  }, [url]);
  return <div className="pillbox-label-page max-w-xl mx-auto space-y-5">
    <h1 className="text-xl font-bold">สติกเกอร์ QR สำหรับกล่องยา</h1>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {!label && !error && <p role="status">กำลังสร้าง QR...</p>}
    {label && <>
      <div className="pillbox-print-label bg-white border-2 border-black rounded-2xl p-6 text-center space-y-3 text-black">
        <h2 className="text-xl font-bold">Smart Pill Box</h2><p className="font-bold">{label.name}</p>
        <div className="w-56 max-w-full mx-auto" role="img" aria-label="QR สำหรับล็อกอินและตั้งค่า Wi-Fi" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="font-bold">สแกน → ล็อกอิน → ตั้งค่า Wi-Fi</p>
        <p className="text-xs break-all">{url}</p>
        <div className="border-t border-black pt-3 text-sm space-y-1"><p>Wi-Fi Setup: <strong className="font-mono break-all">{label.ssid}</strong></p><p>รหัส Wi-Fi Setup: <strong className="font-mono">{label.password}</strong></p></div>
        <p className="text-xs">กด CONFIRM ค้างขณะเปิดเครื่อง 3 วินาที<br />หน้า Setup: http://192.168.4.1</p>
      </div>
      <p className="text-xs text-[#586759]">QR ใช้ URL เว็บไซต์ที่กำลังเปิดอยู่ ให้พิมพ์จากโดเมนจริงที่มือถือเข้าถึงได้ รหัสบนป้ายใช้เชื่อม Wi-Fi Setup เท่านั้น</p>
      <div className="sage-panel p-4 space-y-2">
        <p className="text-sm font-bold">สร้าง QR ด้วยเครื่องมืออื่น</p>
        <p className="text-xs">คัดลอกลิงก์นี้ไปสร้าง QR ได้เลย ลิงก์มี MAC ของกล่องนี้แล้ว และควรพิมพ์ชื่อกับรหัส Wi-Fi Setup บนฉลากด้วย</p>
        <p className="text-xs font-mono break-all select-all">{url}</p>
        <button className="btn-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(url); setCopied(true); }
          catch { setError('คัดลอกอัตโนมัติไม่ได้ ให้กดค้างที่ลิงก์แล้วเลือกคัดลอก'); }
        }}>{copied ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์สร้าง QR'}</button>
      </div>
      <button onClick={() => window.print()} className="btn-primary">พิมพ์สติกเกอร์ / บันทึก PDF</button>
    </>}
    <Link to="/admin/devices" className="block text-sm underline">กลับหน้าจัดการกล่องทั้งหมด</Link>
  </div>;
};

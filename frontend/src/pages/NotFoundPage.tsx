import React from 'react';
import { Link } from 'react-router-dom';
import { Home, AlertTriangle, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 space-y-6">
      <div className="w-20 h-20 rounded-3xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/60 shadow-sm">
        <AlertTriangle className="w-10 h-10" />
      </div>

      <div className="space-y-2 max-w-md">
        <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight">404</h1>
        <h2 className="text-lg font-bold text-slate-700">ไม่พบหน้าที่คุณค้นหา (Page Not Found)</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          ขออภัยด้วยครับ หน้าเว็บที่คุณกำลังเรียกดูไม่มีอยู่ในระบบ หรือที่อยู่อิเล็กทรอนิกส์ URL อาจถูกเปลี่ยน
        </p>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Link
          to="/"
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs shadow-sm transition-colors flex items-center gap-2"
        >
          <Home className="w-4 h-4" />
          กลับสู่หน้าหลัก Dashboard
        </Link>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Pill, ShieldCheck, ArrowRight, UserPlus, LogIn, Lock, Mail, User } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('patient@example.com');
  const [password, setPassword] = useState('123456');
  const [name, setName] = useState('คุณสมชาย ใจดี');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isRegister) {
        await register(email, password, name);
      } else {
        await login(email, password);
      }
      navigate('/');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 antialiased">
      <div className="w-full max-w-md space-y-6">
        {/* Logo & Clinical Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mx-auto shadow-xs">
            <Pill className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight uppercase">Smart Pill Box</h1>
          <p className="text-xs text-slate-500 font-mono">Swiss Clinical Authentication System</p>
        </div>

        {/* Auth Panel */}
        <div className="swiss-panel p-6 rounded-lg space-y-4">
          <div className="flex border-b border-slate-200 text-xs font-semibold">
            <button
              onClick={() => { setIsRegister(false); setError(null); }}
              className={`flex-1 pb-2.5 text-center transition-colors ${
                !isRegister ? 'border-b-2 border-slate-900 text-slate-900 font-bold' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              เข้าสู่ระบบ (Login)
            </button>
            <button
              onClick={() => { setIsRegister(true); setError(null); }}
              className={`flex-1 pb-2.5 text-center transition-colors ${
                isRegister ? 'border-b-2 border-slate-900 text-slate-900 font-bold' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              สมัครสมาชิก (Register)
            </button>
          </div>

          {error && (
            <div className="p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {isRegister && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="เช่น คุณสมชาย ใจดี"
                    className="w-full pl-9 pr-3 py-2 rounded bg-white border border-slate-300 text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1">อีเมล (Email)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@example.com"
                  className="w-full pl-9 pr-3 py-2 rounded bg-white border border-slate-300 text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">รหัสผ่าน (Password)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 rounded bg-white border border-slate-300 text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2"
            >
              {loading ? (
                'กำลังประมวลผล...'
              ) : (
                <>
                  {isRegister ? 'ยืนยันลงทะเบียน' : 'เข้าสู่ระบบ'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Login Shortcut */}
          {!isRegister && (
            <div className="pt-3 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-400 font-mono">Demo Credentials: patient@example.com / 123456</p>
            </div>
          )}
        </div>

        {/* Security Footer Note */}
        <div className="flex items-center justify-center gap-1.5 text-slate-400 text-[11px] font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>JWT Standard & ESP32 API Key Encrypted</span>
        </div>
      </div>
    </div>
  );
};

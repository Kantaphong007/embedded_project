import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { Pill, ShieldCheck, ArrowRight, UserPlus, LogIn, Lock, Mail, User, RefreshCw } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState(import.meta.env.DEV ? 'patient@example.com' : '');
  const [password, setPassword] = useState(import.meta.env.DEV ? '123456' : '');
  const [name, setName] = useState('');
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
      const destination = location.state?.from || new URLSearchParams(location.search).get('returnTo');
      navigate(typeof destination === 'string' && destination.startsWith('/') && !destination.startsWith('//') && !destination.includes('\\') ? destination : '/', { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#ebf0ea] flex items-center justify-center p-4 antialiased selection:bg-[#567d63] selection:text-white">
      <div className="w-full max-w-md space-y-6">
        {/* Logo & Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#567d63] text-white flex items-center justify-center mx-auto border border-[#486a54]">
            <Pill className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#142116] tracking-tight">Smart Pill Box</h1>
          <span className="sage-badge font-mono text-[11px]">
            IoT Clinical Authentication System
          </span>
        </div>

        {/* Auth Panel */}
        <div className="sage-panel p-6 rounded-[28px] space-y-5">
          {/* Reference Image Style Green Pill Switcher */}
          <div className="bg-[#e2f0e3] p-1 rounded-full border border-[#cbe0c9] flex items-center">
            <button
              type="button"
              onClick={() => { setIsRegister(false); setError(null); }}
              className={`flex-1 py-2 rounded-full text-xs font-bold transition-all ${
                !isRegister ? 'bg-[#567d63] text-white border border-[#486a54]' : 'text-[#2e6840] hover:text-[#1c4d2d] hover:bg-[#d5e7d6]'
              }`}
            >
              เข้าสู่ระบบ (Login)
            </button>

            <button
              type="button"
              onClick={() => { setIsRegister(true); setError(null); }}
              className={`flex-1 py-2 rounded-full text-xs font-bold transition-all ${
                isRegister ? 'bg-[#567d63] text-white border border-[#486a54]' : 'text-[#2e6840] hover:text-[#1c4d2d] hover:bg-[#d5e7d6]'
              }`}
            >
              สมัครสมาชิก (Register)
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#ffebe9] border border-[#fecaca] text-[#b91c1c] text-xs font-bold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {isRegister && (
              <div>
                <label className="block font-bold text-[#142116] mb-1.5">ชื่อ-นามสกุล</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#728273] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="เช่น คุณสมชาย ใจดี"
                    className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block font-bold text-[#142116] mb-1.5">อีเมล (Email)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#728273] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#142116] mb-1.5">รหัสผ่าน (Password)</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#728273] absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#f2f6f1] border border-[#d3ded1] text-[#142116] text-xs font-bold focus:border-[#567d63] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full !py-3 flex items-center justify-center gap-2 mt-2 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>กำลังประมวลผล...</span>
                </>
              ) : (
                <>
                  <span>{isRegister ? 'ยืนยันลงทะเบียน' : 'เข้าสู่ระบบ'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Demo Login Shortcut */}
          {import.meta.env.DEV && !isRegister && (
            <div className="pt-3 border-t border-[#e1ebe0] text-center">
              <p className="text-[11px] text-[#586759] font-mono">Demo: patient@example.com / 123456</p>
            </div>
          )}
        </div>

        {/* Security Note */}
        <div className="flex items-center justify-center gap-1.5 text-[#586759] text-[11px] font-mono font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#567d63]" />
          <span>JWT Standard & ESP32 Encrypted</span>
        </div>
      </div>
    </div>
  );
};

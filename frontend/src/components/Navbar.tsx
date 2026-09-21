import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { clientApi } from '../api/client';
import { selectedPairedDevice } from '../utils/selectedDevice';
import { 
  Pill, 
  Calendar, 
  CalendarRange,
  LayoutDashboard, 
  Cpu, 
  Menu, 
  X, 
  Activity,
  LogOut,
  User,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [deviceStatus, setDeviceStatus] = useState<'LOADING' | 'ONLINE' | 'OFFLINE' | 'EMPTY' | 'UNKNOWN'>('LOADING');

  useEffect(() => {
    if (isAdmin) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const refreshStatus = async () => {
      try {
        // Match the primary device used by the dashboard; never use demo data here.
        const devices = await clientApi.getDevices({ allowMock: false });
        if (!cancelled) setDeviceStatus(selectedPairedDevice(devices, user?.id)?.status ?? 'EMPTY');
      } catch {
        if (!cancelled) setDeviceStatus('UNKNOWN');
      } finally {
        if (!cancelled) timer = setTimeout(refreshStatus, 15_000);
      }
    };

    const refreshNow = () => { clearTimeout(timer); void refreshStatus(); };
    window.addEventListener('pillbox:devices-changed', refreshNow);
    void refreshStatus();
    return () => {
      window.removeEventListener('pillbox:devices-changed', refreshNow);
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user?.id, isAdmin]);

  const statusDisplay = {
    LOADING: { label: 'กำลังตรวจสอบ', color: 'bg-slate-100 text-slate-600 border-slate-200', icon: Activity },
    ONLINE: { label: 'ONLINE', color: 'bg-[#e1eee0] text-[#1f5c35] border-[#c6dfc3]', icon: CheckCircle2 },
    OFFLINE: { label: 'OFFLINE', color: 'bg-rose-50 text-rose-600 border-rose-200', icon: XCircle },
    EMPTY: { label: 'ยังไม่จับคู่', color: 'bg-slate-100 text-slate-600 border-slate-200', icon: Cpu },
    UNKNOWN: { label: 'ไม่ทราบสถานะ', color: 'bg-amber-50 text-amber-700 border-amber-200', icon: AlertCircle },
  }[deviceStatus];
  const StatusIcon = statusDisplay.icon;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = isAdmin ? [
    { name: 'จัดการกล่องทั้งหมด', path: '/admin/devices', icon: ShieldCheck },
  ] : [
    {
      name: 'หน้าหลัก',
      path: '/',
      icon: LayoutDashboard,
    },
    {
      name: 'ตารางการจ่ายยา',
      path: '/schedule',
      icon: CalendarRange,
    },
    {
      name: 'ปฏิทินการทานยา',
      path: '/calendar',
      icon: Calendar,
    },
    {
      name: 'จัดการข้อมูลยา',
      path: '/medications',
      icon: Pill,
    },
    {
      name: 'กล่องยาของฉัน',
      path: '/devices',
      icon: Cpu,
    },
  ];

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#d8e2d6] px-4 py-3 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#567d63] flex items-center justify-center text-white shadow-2xs">
            <Pill className="w-4 h-4" />
          </div>
          <span className="font-bold text-[#162218] text-sm tracking-tight">Smart Pill Box</span>
        </div>
        <button
          aria-label={mobileOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
          onClick={() => setMobileOpen(!mobileOpen)}
          className="btn-circle !w-9 !h-9"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* Desktop Muted Sage Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-white/80 backdrop-blur-md border-r border-[#d5ded3] flex-col justify-between z-30 p-6 m-0 shadow-xs">
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center gap-3 pb-4 border-b border-[#e1ebe0]">
            <div className="w-10 h-10 rounded-2xl bg-[#567d63] flex items-center justify-center text-white border border-[#486a54]">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-[#142116] tracking-tight">Smart Pill Box</h1>
              <span className="inline-block text-[10px] font-bold text-[#23452c] bg-[#e3ebe0] px-2.5 py-0.5 rounded-full mt-0.5 border border-[#c9d7c5]">
                ESP32 IoT Clinical
              </span>
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || (isAdmin && (location.pathname.startsWith('/admin/devices/') || /^\/devices\/[^/]+\/label$/.test(location.pathname)));
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-full font-bold text-xs transition-all ${
                    isActive
                      ? 'bg-[#172218] text-white shadow-xs'
                      : 'text-[#48564a] hover:text-[#142116] hover:bg-[#eaf1e9]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#728274]'}`} />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Profile & System Status */}
        <div className="space-y-3">
          {!isAdmin && <div className="p-3.5 rounded-2xl bg-[#f2f6f1] border border-[#e0eae0] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#546456] flex items-center gap-1.5 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-[#567d63]" />
                ESP32 Status
              </span>
              <span
                role="status"
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 font-bold text-[10px] ${statusDisplay.color}`}
                title="อัปเดตทุก 15 วินาที; ออฟไลน์เมื่ออุปกรณ์ขาดการติดต่อเกิน 3 นาที"
              >
                <StatusIcon className="w-3 h-3" />
                {statusDisplay.label}
              </span>
            </div>
          </div>}

          {user && (
            <div className="p-3 rounded-2xl bg-white border border-[#d5ded3] flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-[#e2f0e3] text-[#1c5b33] flex items-center justify-center text-xs font-bold shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-[#142116] truncate">{user.name}</p>
                  <p className="text-[10px] text-[#58685a] truncate">{user.email}</p>
                  <p className="text-[10px] font-bold text-[#567d63]">{user.role === 'ADMIN' ? 'ผู้ดูแลระบบ' : 'ผู้ใช้ทั่วไป'}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="btn-circle !w-8 !h-8 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                title="ออกจากระบบ"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#142116]/40 backdrop-blur-sm pt-16 px-4 pb-4">
          <div className="bg-white rounded-3xl p-4 shadow-xl space-y-2 border border-[#d5ded3]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path || (isAdmin && (location.pathname.startsWith('/admin/devices/') || /^\/devices\/[^/]+\/label$/.test(location.pathname)));
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-full font-bold text-xs ${
                    isActive
                      ? 'bg-[#172218] text-white'
                      : 'text-[#48564a] hover:bg-[#f2f6f1]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
            <div className="pt-2 border-t border-[#e2ebe1]">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-xs text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

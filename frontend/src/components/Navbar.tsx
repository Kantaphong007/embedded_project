import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Pill, 
  Calendar, 
  LayoutDashboard, 
  Cpu, 
  Menu, 
  X, 
  Activity,
  LogOut,
  User
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      name: 'หน้าหลัก',
      path: '/',
      icon: LayoutDashboard,
    },
    {
      name: 'ตารางปฏิทินการทานยา',
      path: '/calendar',
      icon: Calendar,
    },
    {
      name: 'จัดการข้อมูลยา',
      path: '/medications',
      icon: Pill,
    },
    {
      name: 'ฮาร์ดแวร์ ESP32',
      path: '/devices',
      icon: Cpu,
    },
  ];

  return (
    <>
      {/* Mobile Top Header */}
      <header className="lg:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-slate-900 flex items-center justify-center text-white">
            <Pill className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900 text-xs tracking-tight uppercase">Smart Pill Box</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-1.5 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Desktop Swiss Clinical Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-60 bg-white border-r border-slate-200 flex-col justify-between z-30 p-5">
        <div>
          {/* Clinical Header */}
          <div className="flex items-center gap-2.5 mb-6 pb-4 border-b border-slate-200">
            <div className="w-8 h-8 rounded-md bg-slate-900 flex items-center justify-center text-white shadow-xs">
              <Pill className="w-4.5 h-4.5" />
            </div>
            <div>
              <h1 className="font-bold text-xs text-slate-900 tracking-tight uppercase">Smart Pill Box</h1>
              <p className="text-[10px] text-slate-500 font-mono">JWT & API Key Auth V1.0</p>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md font-medium text-xs transition-colors ${
                    isActive
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Profile & System Status Pill */}
        <div className="space-y-2">
          {user && (
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold">
                  <User className="w-4 h-4 text-slate-600" />
                </div>
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{user.email}</p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="ออกจากระบบ"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                <Activity className="w-3 h-3 text-emerald-600" />
                ESP32 Hardware
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-mono">
                ONLINE
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-xs pt-16 px-4 pb-4">
          <div className="bg-white rounded-xl p-3 shadow-xl space-y-1 border border-slate-200">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-md font-medium text-xs ${
                    isActive
                      ? 'bg-slate-900 text-white font-bold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-md font-semibold text-xs text-rose-600 hover:bg-rose-50"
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

import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { CalendarView } from './pages/CalendarView';
import { ScheduleTable } from './pages/ScheduleTable';
import { Medications } from './pages/Medications';
import { Devices } from './pages/Devices';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { DeviceSetup } from './pages/DeviceSetup';
import { AdminRoute, UserRoute } from './components/AdminRoute';
import { AdminDevices } from './pages/AdminDevices';
import { DeviceSetupLabel } from './pages/DeviceSetupLabel';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Main Workspace Routes */}
          <Route element={<ProtectedRoute />}>
            <Route
              path="/*"
              element={
                <div className="min-h-screen bg-[#ebf0ea] text-[#142116] flex flex-col lg:flex-row antialiased selection:bg-[#567d63] selection:text-white">
                  <Navbar />
                  <main className="flex-1 lg:pl-64 pt-20 lg:pt-8 px-4 sm:px-6 lg:px-8 pb-12 max-w-7xl mx-auto w-full transition-all">
                    <Routes>
                      <Route element={<UserRoute />}>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/schedule" element={<ScheduleTable />} />
                        <Route path="/calendar" element={<CalendarView />} />
                        <Route path="/medications" element={<Medications />} />
                        <Route path="/devices" element={<Devices />} />
                        <Route path="/setup/:id" element={<DeviceSetup />} />
                      </Route>
                      <Route element={<AdminRoute />}>
                        <Route path="/admin/devices" element={<AdminDevices />} />
                        <Route path="/admin/devices/:id/label" element={<DeviceSetupLabel />} />
                        <Route path="/devices/:id/label" element={<DeviceSetupLabel />} />
                      </Route>
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </main>
                </div>
              }
            />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;

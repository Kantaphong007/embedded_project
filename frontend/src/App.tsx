import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { CalendarView } from './pages/CalendarView';
import { Medications } from './pages/Medications';
import { Devices } from './pages/Devices';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';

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
                <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row antialiased">
                  <Navbar />
                  <main className="flex-1 lg:pl-60 pt-16 lg:pt-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full transition-all">
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/calendar" element={<CalendarView />} />
                      <Route path="/medications" element={<Medications />} />
                      <Route path="/devices" element={<Devices />} />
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

import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Keep the administrator workspace focused on device inventory and labels.
export const UserRoute: React.FC = () => {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <Navigate to="/admin/devices" replace /> : <Outlet />;
};

export const AdminRoute: React.FC = () => {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <Outlet /> : <Navigate to="/devices" replace />;
};

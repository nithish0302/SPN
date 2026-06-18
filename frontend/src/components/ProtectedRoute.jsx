import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

const ProtectedRoute = () => {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Optional: If we want to enforce admin-only logic later, we can check `user.role` here.
  // Currently, all authenticated users (Nithish, Father, Mother) have full ERP access.

  return <Outlet />;
};

export default ProtectedRoute;

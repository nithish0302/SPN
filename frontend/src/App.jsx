import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './features/auth/Login';
import MainLayout from './layouts/MainLayout';
import ColorsPage from './features/masters/ColorsPage';
import TowelTypesPage from './features/masters/TowelTypesPage';
import WorkersPage from './features/masters/WorkersPage';
import WorkerDetailsPage from './features/masters/WorkerDetailsPage';
import CustomersPage from './features/masters/CustomersPage';
import CustomerDetailsPage from './features/masters/CustomerDetailsPage';
import WarpsPage from './features/masters/WarpsPage';
import { useAuthStore } from './store/authStore';
import api from './services/api';

const Dashboard = () => (
  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
    <h1 className="text-2xl font-bold text-slate-800 mb-2">Dashboard</h1>
    <p className="text-slate-600">Welcome to SPN TEX ERP.</p>
  </div>
);

function App() {
  const { token, login, logout, isAuthenticated } = useAuthStore();
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      if (!token) {
        setIsInitializing(false);
        return;
      }
      try {
        const response = await api.get('/auth/me');
        // Re-hydrate the user with fresh data from the server
        login(token, response.data.data.user);
      } catch (err) {
        console.error("Token verification failed", err);
        logout(); // Auto-logout if token is invalid or expired
      } finally {
        setIsInitializing(false);
      }
    };

    initAuth();
  }, [token, login, logout]);

  if (isInitializing) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500 font-medium animate-pulse">Loading ERP...</div>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" />
      <BrowserRouter>
        <Routes>
        <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />} />
        
        {/* Protected ERP Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route 
            path="/dashboard" 
            element={<MainLayout><Dashboard /></MainLayout>} 
          />
          <Route 
            path="/masters/colors" 
            element={<MainLayout><ColorsPage /></MainLayout>} 
          />
          <Route 
            path="/masters/towel-types" 
            element={<MainLayout><TowelTypesPage /></MainLayout>} 
          />
          <Route 
            path="/masters/workers" 
            element={<MainLayout><WorkersPage /></MainLayout>} 
          />
          <Route 
            path="/masters/workers/:id" 
            element={<MainLayout><WorkerDetailsPage /></MainLayout>} 
          />
          <Route 
            path="/masters/customers" 
            element={<MainLayout><CustomersPage /></MainLayout>} 
          />
          <Route 
            path="/masters/customers/:id" 
            element={<MainLayout><CustomerDetailsPage /></MainLayout>} 
          />
          <Route 
            path="/masters/warps" 
            element={<MainLayout><WarpsPage /></MainLayout>} 
          />
          {/* Add more routes here later */}
        </Route>
      </Routes>
      </BrowserRouter>
    </>
  );
}

export default App;

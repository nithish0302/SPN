import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './store/authStore'
import api from './services/api'
import { LangProvider } from './context/LangProvider'


// Auth
import Login from './features/auth/Login'
import ProtectedRoute from './components/ProtectedRoute'

// Pages (new mobile-first)
import Dashboard from './pages/Dashboard'
import Workers from './pages/Workers'
import WorkerDetail from './pages/WorkerDetail'
import Assignments from './pages/Assignments'
import AssignmentDetail from './pages/AssignmentDetail'
import Inventory from './pages/Inventory'
import TowelStock from './pages/TowelStock'
import ConeStock from './pages/ConeStock'
import WrapStock from './pages/WrapStock'
import Payments from './pages/Payments'
import MasterData from './pages/MasterData'
import More from './pages/More'

import BillingPage from './features/billing/BillingPage'
import NewInvoicePage from './features/billing/NewInvoicePage'
import InvoiceDetailPage from './features/billing/InvoiceDetailPage'
import EditInvoicePage from './features/billing/EditInvoicePage'

function AppInit({ children }) {
  const { token, login, logout } = useAuthStore()
  const [unavailable, setUnavailable] = useState(false)
  const [initializing, setInitializing] = useState(Boolean(token))

  useEffect(() => {
    if (!token) return
    api.get('/auth/me', { timeout: 15000 })
      .then(res => login(token, res.data.data.user))
      .catch(error => {
        if (error.response?.status === 401) logout()
        else setUnavailable(true)
      })
      .finally(() => setInitializing(false))
  }, []) // eslint-disable-line

  if (unavailable) return (
    <main style={{ padding: 32 }}>
      <p>Could not verify your session. Check the connection and retry.</p>
      <button className="btn-primary" onClick={() => window.location.reload()}>Retry</button>
    </main>
  )

  if (initializing) {
    return (
      <div style={{
        height: '100svh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--gradient-login)',
        gap: '16px',
      }}>
        <img src="/Small_Logo_round.png" alt="SPN Logo" style={{ width: '90px', height: '90px', borderRadius: '50%', boxShadow: '0 4px 24px rgba(0,0,0,0.28)', border: '2px solid var(--color-champagne-gold)' }} />
        <div style={{
          fontFamily: "'Poppins', sans-serif",
          fontWeight: 600,
          fontSize: '16px',
          color: 'var(--color-champagne-gold)',
          opacity: 0.95,
        }}>
          SPN TEX ERP
        </div>
        <div style={{
          width: '32px',
          height: '3px',
          background: 'rgba(255,255,255,0.25)',
          borderRadius: '2px',
          overflow: 'hidden',
        }}>
          <div style={{
            height: '100%',
            background: 'var(--color-champagne-gold)',
            animation: 'shimmer 1.5s infinite',
            borderRadius: '2px',
          }} />
        </div>
      </div>
    )
  }

  return children
}

function App() {
  const { isAuthenticated } = useAuthStore()

  return (
    <LangProvider>
      <Toaster
        containerClassName="app-notifications"
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            borderRadius: '12px',
            fontFamily: "'Inter', sans-serif",
            fontSize: '14px',
            fontWeight: 500,
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            maxWidth: '380px',
          },
          success: {
            style: { background: '#DCFCE7', color: '#15803D', border: '1px solid #BBF7D0' },
            iconTheme: { primary: '#16A34A', secondary: '#DCFCE7' },
          },
          error: {
            style: { background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA' },
            iconTheme: { primary: '#DC2626', secondary: '#FEF2F2' },
          },
        }}
      />
      <BrowserRouter>
        <AppInit>
          <Routes>
            {/* Public */}
            <Route
              path="/login"
              element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />}
            />

            {/* Protected */}
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />

              {/* Dashboard */}
              <Route path="/dashboard" element={<Dashboard />} />

              {/* Workers */}
              <Route path="/workers" element={<Workers />} />
              <Route path="/workers/:id" element={<WorkerDetail />} />

              {/* Assignments (Warps) */}
              <Route path="/assignments" element={<Assignments />} />
              <Route path="/assignments/:id" element={<AssignmentDetail />} />

              {/* Inventory */}
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/inventory/towel-stock" element={<TowelStock />} />
              <Route path="/inventory/cone-stock" element={<ConeStock />} />
              <Route path="/inventory/wrap-stock" element={<WrapStock />} />

              {/* Payments */}
              <Route path="/payments" element={<Payments />} />

              {/* Billing & Invoices */}
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/billing/new" element={<NewInvoicePage />} />
              <Route path="/billing/:id" element={<InvoiceDetailPage />} />
              <Route path="/billing/:id/edit" element={<EditInvoicePage />} />

              {/* More / Master Data */}
              <Route path="/master-data" element={<MasterData />} />
              <Route path="/more" element={<More />} />

              {/* Catch-all redirect */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </AppInit>
      </BrowserRouter>
    </LangProvider>
  )
}

export default App

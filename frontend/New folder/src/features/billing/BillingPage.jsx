import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, FileText, CheckCircle, XCircle } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'
import { SkeletonList } from '../../components/SkeletonLoader'
import { format } from 'date-fns'
import { useLang } from '../../context/LangContext'

export default function BillingPage() {
  const navigate = useNavigate()
  const { t } = useLang()
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const fetchInvoices = async (p, s) => {
    try {
      setLoading(true)
      const res = await api.get('/invoices', { params: { page: p, limit: 10, search: s } })
      setInvoices(res.data.data.invoices)
      setTotalPages(res.data.data.totalPages || 1)
    } catch (err) {
      toast.error('Failed to fetch invoices')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchInvoices(page, search)
    }, 300)
    return () => clearTimeout(timer)
  }, [page, search])

  const handleSearch = (e) => {
    setSearch(e.target.value)
    setPage(1)
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'draft': return '#F59E0B'
      case 'finalized': return '#10B981'
      case 'paid': return '#3B82F6'
      case 'voided': return '#EF4444'
      default: return '#6B7280'
    }
  }

  return (
    <MainLayout title={t('billingAndInvoices')} showBack={true} onBack={() => navigate('/more')}>
      <div className="page-content">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
          <button className="btn-primary" onClick={() => navigate('/billing/new')} style={{ width: '100%', justifyContent: 'center' }}>
            <Plus size={18} /> {t('new')}
          </button>
          <div style={{ position: 'relative' }}>
            <Search size={18} color="#6B7280" style={{ position: 'absolute', left: '12px', top: '11px' }} />
            <input
              className="form-input"
              style={{ 
                paddingLeft: '38px', 
                width: '100%',
                backgroundColor: '#F3F4F6',
                borderColor: '#9CA3AF'
              }}
              placeholder={t('searchInvoices')}
              value={search}
              onChange={handleSearch}
            />
          </div>
        </div>

        {loading ? <SkeletonList count={4} /> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {invoices.map(inv => (
              <div
                key={inv._id}
                className="card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
                onClick={() => navigate(`/billing/${inv._id}`)}
              >
                <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <FileText size={24} color="#6B7280" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, color: '#111827' }}>{inv.invoiceNumber}</span>
                    <span style={{ fontWeight: 600, color: '#111827' }}>₹{(inv.totalAmount || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', color: '#6B7280' }}>
                    <span>{inv.customerName}</span>
                    <span>{inv.date ? format(new Date(inv.date), 'dd MMM yyyy') : '—'}</span>
                  </div>
                  <div style={{ marginTop: '8px' }}>
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '12px',
                      color: getStatusColor(inv.status),
                      background: `${getStatusColor(inv.status)}1A` // 10% opacity
                    }}>
                      {inv.status.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {invoices.length === 0 && (
              <div style={{ textAlign: 'center', padding: '32px 16px', color: '#6B7280' }}>
                <FileText size={48} style={{ opacity: 0.2, marginBottom: '12px' }} />
                <p>{t('noInvoicesFound')}</p>
              </div>
            )}
            
            {invoices.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', marginTop: '16px', padding: '8px 0' }}>
                <span style={{ fontSize: '14px', color: '#6B7280' }}>
                  Page {page} of {totalPages}
                </span>
                <div style={{ display: 'flex', gap: '12px', width: '100%' }}>
                  <button 
                    className="btn-secondary" 
                    style={{ flex: 1 }}
                    onClick={() => setPage(p => Math.max(1, p - 1))} 
                    disabled={page === 1}
                  >
                    Previous
                  </button>
                  <button 
                    className="btn-secondary" 
                    style={{ flex: 1 }}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))} 
                    disabled={page >= totalPages}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </MainLayout>
  )
}

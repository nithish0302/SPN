import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, FileText, CheckCircle, XCircle, CreditCard, Printer } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'
import BottomSheet from '../../components/BottomSheet'
import { SkeletonList } from '../../components/SkeletonLoader'
import { format } from 'date-fns'
import { useLang } from '../../context/LangContext'

export default function BillingPage() {
  const navigate = useNavigate()
  const { t } = useLang()
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768)

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  // Payment sheet logic
  const [showPaymentSheet, setShowPaymentSheet] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMode: 'NEFT',
    notes: ''
  })
  const [savingPayment, setSavingPayment] = useState(false)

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

  const handleRecordPayment = async () => {
    const amt = Number(paymentForm.amount)
    if (!amt || amt <= 0) return toast.error('Amount must be greater than 0')
    if (!paymentForm.paymentDate) return toast.error('Date is required')

    setSavingPayment(true)
    try {
      await api.post('/payments', {
        customerId: selectedInvoice.customerId,
        invoiceId: selectedInvoice._id,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMode: paymentForm.paymentMode,
        notes: paymentForm.notes
      })
      toast.success('Payment recorded successfully')
      setShowPaymentSheet(false)
      fetchInvoices(page, search)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment')
    } finally {
      setSavingPayment(false)
    }
  }

  const openPaymentSheet = (inv, e) => {
    e.stopPropagation()
    const remaining = (inv.totalAmount || 0) - (inv.totalPaid || 0)
    setSelectedInvoice(inv)
    setPaymentForm({
      amount: remaining > 0 ? remaining : '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMode: 'NEFT',
      notes: ''
    })
    setShowPaymentSheet(true)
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
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px' }}
                onClick={() => navigate(`/billing/${inv._id}`)}
              >
                <div style={{ width: '36px', height: '36px', borderRadius: '12px', background: '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <FileText size={18} color="#6B7280" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: '#111827' }}>{inv.invoiceNumber}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 600, fontSize: '14px', color: '#111827' }}>₹{(inv.totalAmount || 0).toLocaleString()}</span>
                      
                      {!isMobile && (
                        <>
                          <button 
                            className="btn-secondary" 
                            style={{ padding: '3px 10px', fontSize: '12px', borderColor: '#D1D5DB', color: '#4B5563', background: '#F9FAFB', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '6px' }}
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/billing/${inv._id}`)
                            }}
                            title="Print"
                          >
                            <Printer size={14} />
                            <span style={{ fontWeight: 600 }}>Print</span>
                          </button>
                          
                          {(inv.status === 'finalized' || inv.status === 'paid') && inv.status !== 'voided' && inv.totalPaid < inv.totalAmount && (
                            <button 
                              className="btn-secondary" 
                              style={{ padding: '3px 10px', fontSize: '12px', borderColor: '#10B981', color: '#16A34A', background: '#ECFDF5', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '6px' }}
                              onClick={(e) => openPaymentSheet(inv, e)}
                              title="Record Receipt"
                            >
                              <CreditCard size={14} />
                              <span style={{ fontWeight: 600 }}>Record</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#6B7280' }}>
                    <span>{inv.customerName}</span>
                    <span>{inv.date ? format(new Date(inv.date), 'dd MMM yyyy') : '—'}</span>
                  </div>
                  
                  <div style={{ marginTop: '6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '12px',
                        color: getStatusColor(inv.status),
                        background: `${getStatusColor(inv.status)}1A` // 10% opacity
                      }}>
                        {inv.status.toUpperCase()}
                      </span>
                      {(inv.status === 'paid' || (inv.totalPaid || 0) >= (inv.totalAmount || 0)) && inv.status !== 'voided' && (
                        <span style={{
                          fontSize: '10px',
                          fontWeight: 600,
                          padding: '1px 6px',
                          borderRadius: '12px',
                          color: '#16A34A',
                          background: '#DCFCE7',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '2px'
                        }}>
                          <CheckCircle size={10} /> PAID
                        </span>
                      )}
                    </div>
                    
                    {isMobile && (
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button 
                          className="btn-secondary" 
                          style={{ padding: '3px 10px', fontSize: '12px', borderColor: '#D1D5DB', color: '#4B5563', background: '#F9FAFB', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '6px' }}
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/billing/${inv._id}`)
                          }}
                          title="Print"
                        >
                          <Printer size={14} />
                          <span style={{ fontWeight: 600 }}>Print</span>
                        </button>
                        
                        {(inv.status === 'finalized' || inv.status === 'paid') && inv.status !== 'voided' && inv.totalPaid < inv.totalAmount && (
                          <button 
                            className="btn-secondary" 
                            style={{ padding: '3px 10px', fontSize: '12px', borderColor: '#10B981', color: '#16A34A', background: '#ECFDF5', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '6px' }}
                            onClick={(e) => openPaymentSheet(inv, e)}
                            title="Record Receipt"
                          >
                            <CreditCard size={14} />
                            <span style={{ fontWeight: 600 }}>Record</span>
                          </button>
                        )}
                      </div>
                    )}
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

      {/* Record Payment Sheet */}
      <BottomSheet isOpen={showPaymentSheet} onClose={() => setShowPaymentSheet(false)} title="Record Receipt">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Amount (₹) *</label>
            <input
              type="number"
              className="form-input"
              value={paymentForm.amount}
              onChange={e => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
              min="0.01"
              step="0.01"
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="form-label">Payment Date *</label>
            <input
              type="date"
              className="form-input"
              value={paymentForm.paymentDate}
              onChange={e => setPaymentForm(prev => ({ ...prev, paymentDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">Payment Mode</label>
            <select
              className="form-input"
              value={paymentForm.paymentMode}
              onChange={e => setPaymentForm(prev => ({ ...prev, paymentMode: e.target.value }))}
            >
              <option value="NEFT">NEFT</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
          <div>
            <label className="form-label">Notes (Optional)</label>
            <input
              type="text"
              className="form-input"
              value={paymentForm.notes}
              onChange={e => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Reference number or details..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button className="btn-secondary" onClick={() => setShowPaymentSheet(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleRecordPayment} disabled={savingPayment}>
              {savingPayment ? 'Saving...' : 'Save Receipt'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

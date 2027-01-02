import { receiptNotice } from './saveNotice'
import { submitOnce } from './submitOnce'
import { historicalSettings } from './historicalSettings'
import { billingToday, receiptRemainder } from './billingMath'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, FileText, CheckCircle, CreditCard, Printer, ArrowUpDown, Calendar, CalendarRange, Download } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'
import BottomSheet from '../../components/BottomSheet'
import { SkeletonList } from '../../components/SkeletonLoader'
import { format } from 'date-fns'
import { useLang } from '../../context/LangContext'
import {
  MONTH_NAMES,
  getPreviousCalendarMonth,
  getMonthlyExportFilename,
  getCustomRangeExportFilename,
  buildInvoicePdfDocument,
  downloadPdfDocument,
} from '../../utils/invoicePdf'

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
  const [sortOrder, setSortOrder] = useState('desc')

  // Monthly export sheet
  const [showMonthlyExport, setShowMonthlyExport] = useState(false)
  const [exportMonth, setExportMonth] = useState(() => getPreviousCalendarMonth().month)
  const [exportYear, setExportYear] = useState(() => getPreviousCalendarMonth().year)
  const [exportingMonthly, setExportingMonthly] = useState(false)
  const [monthlyProgress, setMonthlyProgress] = useState('')

  // Custom date-range export sheet
  const [showRangeExport, setShowRangeExport] = useState(false)
  const [rangeFromDate, setRangeFromDate] = useState('')
  const [rangeToDate, setRangeToDate] = useState('')
  const [exportingRange, setExportingRange] = useState(false)
  const [rangeProgress, setRangeProgress] = useState('')

  // Payment sheet logic
  const [showPaymentSheet, setShowPaymentSheet] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: billingToday(),
    paymentMode: 'NEFT',
    notes: ''
  })
  const [savingPayment, setSavingPayment] = useState(false)

  const fetchInvoices = async (p, s, order, signal) => {
    try {
      setLoading(true)
      const res = await api.get('/invoices', { signal, params: { page: p, limit: 10, search: s, sortOrder: order } })
      setInvoices(res.data.data.invoices)
      setTotalPages(res.data.data.totalPages || 1)
    } catch {
      if (!signal?.aborted) toast.error('Failed to fetch invoices')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetchInvoices(page, search, sortOrder, controller.signal)
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [page, search, sortOrder])

  const handleSearch = (e) => {
    setSearch(e.target.value)
    setPage(1)
  }

  const handleSortOrderChange = (order) => {
    if (order === sortOrder) return
    setSortOrder(order)
    setPage(1)
  }

  const openMonthlyExportSheet = () => {
    const prev = getPreviousCalendarMonth(new Date())
    setExportMonth(prev.month)
    setExportYear(prev.year)
    setMonthlyProgress('')
    setShowMonthlyExport(true)
  }

  const openRangeExportSheet = () => {
    const todayStr = billingToday()
    if (!rangeFromDate) setRangeFromDate(todayStr)
    if (!rangeToDate) setRangeToDate(todayStr)
    setRangeProgress('')
    setShowRangeExport(true)
  }

  const handleMonthlyExport = async () => {
    const m = Number(exportMonth)
    const y = Number(exportYear)
    if (!Number.isInteger(m) || m < 1 || m > 12) {
      return toast.error('Select a valid month')
    }
    if (!Number.isInteger(y) || y < 1900 || y > 2100) {
      return toast.error('Enter a valid 4-digit year')
    }

    setExportingMonthly(true)
    setMonthlyProgress('Fetching invoices...')
    try {
      const expRes = await api.get('/invoices/export', { params: { month: m, year: y } })
      const list = expRes.data.data?.invoices
      if (!Array.isArray(list) || list.length !== expRes.data.data.count) {
        throw new Error('Incomplete invoice list. Please retry the export.')
      }
      const settings = await historicalSettings(list)
      if (list.length && !settings) return
      if (list.length === 0) {
        toast.error(`No invoices found for ${MONTH_NAMES[m - 1]} ${y}`)
        return
      }

      const filename = getMonthlyExportFilename(m, y)
      const pdf = await buildInvoicePdfDocument(list, settings, {
        title: filename,
        onProgress: (current, total) => setMonthlyProgress(`Rendering ${current} / ${total}...`),
      })
      const result = await downloadPdfDocument(pdf, filename)
      if (result.method === 'open') {
        toast.success(`Opened ${filename} (${list.length} invoices)`)
      } else if (result.method !== 'cancelled') {
        toast.success(`Exported ${list.length} invoice${list.length === 1 ? '' : 's'} to ${filename}`)
      }
      setShowMonthlyExport(false)
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to export monthly invoices')
    } finally {
      setExportingMonthly(false)
      setMonthlyProgress('')
    }
  }

  const handleRangeExport = async () => {
    if (!rangeFromDate || !rangeToDate) {
      return toast.error('Both From date and To date are required')
    }
    if (rangeFromDate > rangeToDate) {
      return toast.error('From date cannot be later than To date')
    }

    setExportingRange(true)
    setRangeProgress('Fetching invoices...')
    try {
      const expRes = await api.get('/invoices/export', { params: { startDate: rangeFromDate, endDate: rangeToDate } })
      const list = expRes.data.data?.invoices
      if (!Array.isArray(list) || list.length !== expRes.data.data.count) {
        throw new Error('Incomplete invoice list. Please retry the export.')
      }
      const settings = await historicalSettings(list)
      if (list.length && !settings) return
      if (list.length === 0) {
        toast.error(`No invoices found between ${rangeFromDate} and ${rangeToDate}`)
        return
      }

      const filename = getCustomRangeExportFilename(rangeFromDate, rangeToDate)
      const pdf = await buildInvoicePdfDocument(list, settings, {
        title: filename,
        onProgress: (current, total) => setRangeProgress(`Rendering ${current} / ${total}...`),
      })
      const result = await downloadPdfDocument(pdf, filename)
      if (result.method === 'open') {
        toast.success(`Opened ${filename} (${list.length} invoices)`)
      } else if (result.method !== 'cancelled') {
        toast.success(`Exported ${list.length} invoice${list.length === 1 ? '' : 's'} to ${filename}`)
      }
      setShowRangeExport(false)
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to export invoices')
    } finally {
      setExportingRange(false)
      setRangeProgress('')
    }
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
      const result = await submitOnce('/payments', {
        customerId: selectedInvoice.customerId,
        invoiceId: selectedInvoice._id,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMode: paymentForm.paymentMode,
        notes: paymentForm.notes
      })
      const [level, message] = receiptNotice(result)
      toast[level](message)
      setShowPaymentSheet(false)
      fetchInvoices(page, search, sortOrder)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment')
    } finally {
      setSavingPayment(false)
    }
  }

  const openPaymentSheet = (inv, e) => {
    e.stopPropagation()
    setSelectedInvoice(inv)
    setPaymentForm({
      amount: receiptRemainder(inv),
      paymentDate: billingToday(),
      paymentMode: 'NEFT',
      notes: ''
    })
    setShowPaymentSheet(true)
  }

  return (
    <MainLayout title={t('billingAndInvoices')} showBack={true} onBack={() => navigate('/more')}>
      <div className="page-content">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
          <button className="btn-primary" onClick={() => navigate('/billing/new')} style={{ width: '100%', justifyContent: 'center' }}>
            <Plus size={18} /> {t('new')}
          </button>

          {/* Export options */}
          <div className="billing-export-actions" style={{ display: 'grid', gap: '8px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={openMonthlyExportSheet}
              style={{ padding: '9px 12px', fontSize: '13px' }}
            >
              <Calendar size={15} /> Monthly Export
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={openRangeExportSheet}
              style={{ padding: '9px 12px', fontSize: '13px' }}
            >
              <CalendarRange size={15} /> Date Range Export
            </button>
          </div>

          {/* Search & Date Sorting */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: '1 1 200px' }}>
              <Search size={18} color="#6b6977" style={{ position: 'absolute', left: '12px', top: '12px' }} />
              <input
                className="form-input"
                style={{ 
                  paddingLeft: '38px', 
                  width: '100%',
                  backgroundColor: '#ffffff',
                  borderColor: '#d1d5db'
                }}
                placeholder={t('searchInvoices')}
                value={search}
                onChange={handleSearch}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: '0 0 auto' }}>
              <ArrowUpDown size={15} color="#6b6977" />
              <select
                aria-label="Sort invoices by date"
                className="form-select"
                value={sortOrder}
                onChange={(e) => handleSortOrderChange(e.target.value)}
                style={{ width: 'auto', minWidth: '175px', padding: '10px 34px 10px 12px', fontSize: '13px', fontWeight: 500 }}
              >
                <option value="desc">Newest First (Desc)</option>
                <option value="asc">Oldest First (Asc)</option>
              </select>
            </div>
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
                  
                  <div style={{ marginTop: '6px', display: 'flex', flexWrap: 'wrap', rowGap: '6px', justifyContent: 'space-between', alignItems: 'center' }}>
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
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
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

      {/* Monthly Combined PDF Export Sheet */}
      <BottomSheet isOpen={showMonthlyExport} onClose={() => !exportingMonthly && setShowMonthlyExport(false)} title="Monthly Invoice Export">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ background: 'var(--color-accent-light)', border: '1px solid var(--color-champagne-gold)', borderRadius: '10px', padding: '10px 14px' }}>
            <p style={{ fontSize: '12px', color: 'var(--color-muted-text)', margin: '0 0 2px' }}>Selected Period</p>
            <p style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-graphite)', margin: 0 }}>
              {MONTH_NAMES[Number(exportMonth) - 1] || ''} {exportYear}
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '10px' }}>
            <div>
              <label className="form-label" htmlFor="monthly-export-month">Month *</label>
              <select
                id="monthly-export-month"
                className="form-select"
                value={exportMonth}
                onChange={(e) => setExportMonth(Number(e.target.value))}
                disabled={exportingMonthly}
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="form-label" htmlFor="monthly-export-year">Year *</label>
              <input
                id="monthly-export-year"
                type="number"
                className="form-input"
                min="1900"
                max="2100"
                step="1"
                value={exportYear}
                onChange={(e) => setExportYear(e.target.value)}
                disabled={exportingMonthly}
              />
            </div>
          </div>

          <p style={{ fontSize: '12px', color: 'var(--color-muted-text)', margin: 0 }}>
            Exports all invoices in {MONTH_NAMES[Number(exportMonth) - 1] || ''} {exportYear} (all statuses, oldest to newest) into one combined PDF.
          </p>

          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button type="button" className="btn-secondary" onClick={() => setShowMonthlyExport(false)} disabled={exportingMonthly}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={handleMonthlyExport} disabled={exportingMonthly}>
              <Download size={16} />
              {exportingMonthly ? (monthlyProgress || 'Exporting...') : 'Export PDF'}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Custom Date-Range Combined PDF Export Sheet */}
      <BottomSheet isOpen={showRangeExport} onClose={() => !exportingRange && setShowRangeExport(false)} title="Custom Date-Range Export">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label className="form-label" htmlFor="range-export-from">From Date *</label>
              <input
                id="range-export-from"
                type="date"
                className="form-input"
                value={rangeFromDate}
                onChange={(e) => setRangeFromDate(e.target.value)}
                disabled={exportingRange}
              />
            </div>
            <div>
              <label className="form-label" htmlFor="range-export-to">To Date *</label>
              <input
                id="range-export-to"
                type="date"
                className="form-input"
                value={rangeToDate}
                onChange={(e) => setRangeToDate(e.target.value)}
                disabled={exportingRange}
              />
            </div>
          </div>

          {rangeFromDate && rangeToDate && rangeFromDate > rangeToDate && (
            <p className="form-error" style={{ margin: 0 }}>
              From date cannot be later than To date.
            </p>
          )}

          <p style={{ fontSize: '12px', color: 'var(--color-muted-text)', margin: 0 }}>
            Both boundary dates are inclusive. Exports all matching invoices (all statuses, oldest to newest) into one combined PDF.
          </p>

          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button type="button" className="btn-secondary" onClick={() => setShowRangeExport(false)} disabled={exportingRange}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={handleRangeExport}
              disabled={exportingRange || !rangeFromDate || !rangeToDate || rangeFromDate > rangeToDate}
            >
              <Download size={16} />
              {exportingRange ? (rangeProgress || 'Exporting...') : 'Export PDF'}
            </button>
          </div>
        </div>
      </BottomSheet>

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

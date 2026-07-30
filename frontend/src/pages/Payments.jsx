import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Plus, CreditCard, CheckCircle } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import WorkerAvatar from '../components/WorkerAvatar'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

// ─── Helpers ─────────────────────────────────────────────────────────
function fmt(n) {
  return (n || 0).toLocaleString('en-IN')
}

function fmtDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function today() {
  return new Date().toISOString().split('T')[0]
}

const AMBER = '#F4A261'
const GREEN = '#16A34A'

// ─── Payment Sheet ────────────────────────────────────────────────────
function PaymentSheet({ isOpen, onClose, worker, balanceDue, onSaved }) {
  const { t } = useLang()
  const [form, setForm] = useState({ amount: '', paymentDate: today(), notes: '' })
  const [saving, setSaving] = useState(false)

  // Reset form when opened for a different worker
  useEffect(() => {
    if (isOpen) setForm({ amount: '', paymentDate: today(), notes: '' })
  }, [isOpen, worker?._id])

  const handleSave = async () => {
    if (!form.amount || Number(form.amount) <= 0) {
      return toast.error('Enter a valid amount')
    }
    if (!form.paymentDate) return toast.error('Date is required')
    setSaving(true)
    try {
      await api.post('/worker-payments', {
        workerId: worker._id,
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        notes: form.notes.trim(),
      })
      toast.success(`Payment recorded for ${worker.name}!`)
      onClose()
      if (onSaved) onSaved()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save payment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Record Payment — ${worker?.name || ''}`}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

        {/* Balance Due (read-only) */}
        {balanceDue > 0 && (
          <div style={{
            background: '#FFF7ED',
            border: `1px solid ${AMBER}40`,
            borderRadius: '10px',
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <span style={{ fontSize: '13px', color: '#92400E', fontWeight: 500 }}>Balance Due</span>
            <span style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '16px', color: AMBER }}>
              ₹{fmt(balanceDue)}
            </span>
          </div>
        )}

        <div>
          <label className="form-label">Amount (₹) *</label>
          <input
            className="form-input"
            type="number"
            min="1"
            value={form.amount}
            onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
            placeholder="Enter amount..."
          />
        </div>

        <div>
          <label className="form-label">Date *</label>
          <input
            className="form-input"
            type="date"
            value={form.paymentDate}
            onChange={e => setForm(f => ({ ...f, paymentDate: e.target.value }))}
          />
        </div>

        <div>
          <label className="form-label">Notes</label>
          <input
            className="form-input"
            value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            placeholder="Weekly payment, advance..."
          />
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button className="btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? t('loading') : 'Save Payment'}
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}

// ─── Level 1 — Worker List ────────────────────────────────────────────
function WorkerList({ workers, earningsMap, loadingEarnings, onSelectWorker, onPayClick }) {
  const { t } = useLang()

  if (!workers.length) {
    return <EmptyState icon={CreditCard} message="No workers found" />
  }

  return (
    <div style={{ display: 'grid', gap: '12px' }}>
      {workers.map(worker => {
        const e = earningsMap[worker._id] || {}
        const earned  = e.totalEarned ?? worker.totalEarnings ?? 0
        const paid    = e.totalPaid   ?? worker.totalPaid   ?? 0
        const balance = e.balanceDue  ?? worker.pendingBalance ?? 0
        const isFullyPaid = balance <= 0

        return (
          <div
            key={worker._id}
            className="card"
            style={{ cursor: 'pointer', position: 'relative' }}
            onClick={() => onSelectWorker(worker)}
          >
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <WorkerAvatar name={worker.name} size={44} />
              <div style={{ flex: 1 }}>
                <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '16px', color: '#1A1A1A', margin: 0 }}>
                  {worker.name}
                </p>
                {worker.phone && (
                  <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>{worker.phone}</p>
                )}
              </div>
              <span style={{ fontSize: '18px', color: '#9CA3AF' }}>›</span>
            </div>

            {/* Earnings rows */}
            {loadingEarnings ? (
              <p style={{ fontSize: '12px', color: '#9CA3AF' }}>Loading earnings...</p>
            ) : (
              <div style={{ display: 'grid', gap: '6px', marginBottom: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13px', color: '#6B7280' }}>Total Earned</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#1A1A1A' }}>₹{fmt(earned)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13px', color: '#6B7280' }}>Total Paid</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: GREEN }}>₹{fmt(paid)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '6px', borderTop: '1px solid #F3F4F6' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: isFullyPaid ? '#374151' : '#92400E' }}>Balance Due</span>
                  <span style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: isFullyPaid ? GREEN : AMBER,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}>
                    {isFullyPaid ? <><CheckCircle size={14} /> Paid up</> : `₹${fmt(balance)}`}
                  </span>
                </div>
              </div>
            )}

            {/* Record Payment button */}
            <button
              className="btn-primary"
              style={{ width: '100%', fontSize: '13px', padding: '10px' }}
              onClick={e => { e.stopPropagation(); onPayClick(worker, balance) }}
            >
              <Plus size={14} /> Record Payment
            </button>
          </div>
        )
      })}
    </div>
  )
}

// ─── Level 2 — Worker Payment Detail ─────────────────────────────────
function WorkerPaymentDetail({ worker, earnings, payments, loadingPayments, onBack, onPayClick }) {
  const balance = earnings?.balanceDue ?? worker?.pendingBalance ?? 0
  const isFullyPaid = balance <= 0

  return (
    <div>
      {/* Summary card */}
      <div className="card" style={{ background: 'linear-gradient(135deg, #1B4332, #2D6A4F)', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <WorkerAvatar name={worker.name} size={44} />
          <div>
            <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '17px', color: '#FFFFFF', margin: 0 }}>
              {worker.name}
            </p>
            {worker.phone && (
              <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)', margin: 0 }}>{worker.phone}</p>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
          <div>
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: '0 0 2px', fontWeight: 500 }}>EARNED</p>
            <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '15px', color: '#FFFFFF', margin: 0 }}>
              ₹{fmt(earnings?.totalEarned)}
            </p>
          </div>
          <div>
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: '0 0 2px', fontWeight: 500 }}>PAID</p>
            <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '15px', color: '#95D5B2', margin: 0 }}>
              ₹{fmt(earnings?.totalPaid)}
            </p>
          </div>
          <div>
            <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)', margin: '0 0 2px', fontWeight: 500 }}>BALANCE</p>
            <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '15px', color: isFullyPaid ? '#95D5B2' : AMBER, margin: 0 }}>
              {isFullyPaid ? '✓ 0' : `₹${fmt(balance)}`}
            </p>
          </div>
        </div>
      </div>

      {/* Payment history */}
      <p className="section-title">Payment History</p>

      {loadingPayments ? (
        <SkeletonList count={3} />
      ) : !payments.length ? (
        <div style={{ textAlign: 'center', padding: '32px 0' }}>
          <EmptyState icon={CreditCard} message="No payments recorded yet" />
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '10px', marginBottom: '80px' }}>
          {payments.map(p => (
            <div key={p._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '17px', color: '#1B4332', margin: '0 0 3px' }}>
                  ₹{fmt(p.amount)}
                </p>
                <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                  {fmtDate(p.paymentDate || p.createdAt)}
                </p>
                {p.notes && (
                  <p style={{ fontSize: '12px', color: '#6B7280', margin: '3px 0 0', fontStyle: 'italic' }}>
                    "{p.notes}"
                  </p>
                )}
              </div>
              <div style={{
                background: '#DCFCE7',
                borderRadius: '8px',
                padding: '4px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}>
                <CheckCircle size={13} color={GREEN} />
                <span style={{ fontSize: '12px', fontWeight: 600, color: GREEN }}>paid</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Fixed bottom button */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: '#FFFFFF',
        borderTop: '1px solid #E5E7EB',
        padding: '12px 16px',
        zIndex: 10,
      }}>
        <button
          className="btn-primary"
          style={{ width: '100%' }}
          onClick={() => onPayClick(worker, balance)}
        >
          <Plus size={16} /> Record Payment
        </button>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────
export default function Payments() {
  const navigate = useNavigate()
  const { t } = useLang()
  const [level, setLevel] = useState('list')           // 'list' | 'detail'
  const [selectedWorker, setSelectedWorker] = useState(null)

  // Workers + their earnings
  const [workers, setWorkers] = useState([])
  const [earningsMap, setEarningsMap] = useState({})   // { workerId: { totalEarned, totalPaid, balanceDue } }
  const [loading, setLoading] = useState(true)
  const [loadingEarnings, setLoadingEarnings] = useState(false)

  // Detail-level state
  const [detailEarnings, setDetailEarnings] = useState(null)
  const [detailPayments, setDetailPayments] = useState([])
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Payment sheet
  const [showPaySheet, setShowPaySheet] = useState(false)
  const [paySheetWorker, setPaySheetWorker] = useState(null)
  const [paySheetBalance, setPaySheetBalance] = useState(0)

  // ── Fetch all workers ─────────────────────────────────────────────
  const fetchWorkers = useCallback(async () => {
    try {
      setLoading(true)
      const res = await api.get('/workers')
      const list = res.data.data || []
      setWorkers(list)
      // Fetch earnings for all workers in parallel
      fetchAllEarnings(list)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchAllEarnings = async (list) => {
    setLoadingEarnings(true)
    try {
      const results = await Promise.allSettled(
        list.map(w => api.get(`/workers/${w._id}/earnings`))
      )
      const map = {}
      list.forEach((w, i) => {
        if (results[i].status === 'fulfilled') {
          map[w._id] = results[i].value.data.data
        }
      })
      setEarningsMap(map)
    } catch {
      // silent — the worker object itself has pendingBalance fallback
    } finally {
      setLoadingEarnings(false)
    }
  }

  useEffect(() => { fetchWorkers() }, [fetchWorkers])

  // ── Fetch detail data when a worker is selected ───────────────────
  const fetchDetail = useCallback(async (worker) => {
    setLoadingDetail(true)
    try {
      const [eRes, pRes] = await Promise.all([
        api.get(`/workers/${worker._id}/earnings`),
        api.get(`/worker-payments?workerId=${worker._id}`),
      ])
      setDetailEarnings(eRes.data.data)
      const payData = pRes.data.data
      const arr = Array.isArray(payData) ? payData : (payData?.payments || [])
      // Most recent first
      setDetailPayments([...arr].sort((a, b) =>
        new Date(b.paymentDate || b.createdAt) - new Date(a.paymentDate || a.createdAt)
      ))
    } catch {
      toast.error(t('error'))
    } finally {
      setLoadingDetail(false)
    }
  }, [])

  // ── Navigation ────────────────────────────────────────────────────
  const goToDetail = (worker) => {
    setSelectedWorker(worker)
    setLevel('detail')
    fetchDetail(worker)
  }

  const goBack = () => {
    setLevel('list')
    setSelectedWorker(null)
    setDetailEarnings(null)
    setDetailPayments([])
  }

  // ── Payment Sheet ─────────────────────────────────────────────────
  const openPaySheet = (worker, balance) => {
    setPaySheetWorker(worker)
    setPaySheetBalance(balance)
    setShowPaySheet(true)
  }

  const onPaymentSaved = () => {
    fetchWorkers()
    if (selectedWorker) fetchDetail(selectedWorker)
  }

  // ── Render ────────────────────────────────────────────────────────
  const pageTitle = level === 'detail'
    ? `${selectedWorker?.name} Payments`
    : t('workerPayments')

  return (
    <MainLayout
      title={level === 'detail' ? pageTitle : undefined}
      showBack={true}
      onBack={() => {
        if (level === 'detail') goBack()
        else navigate(-1)
      }}
      rightContent={
        level === 'list' ? (
          <button
            onClick={() => {
              if (workers.length === 1) openPaySheet(workers[0], earningsMap[workers[0]._id]?.balanceDue ?? 0)
              else toast('Tap a worker card to record payment', { icon: '👆' })
            }}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: '8px',
              padding: '6px 12px',
              color: '#FFFFFF',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Plus size={14} /> {t('recordPayment')}
          </button>
        ) : null
      }
    >
      <div className="page-content">
        {level === 'list' && (
          <>
            <h1 style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '20px', color: '#1A1A1A', marginBottom: '20px', marginTop: '4px' }}>
              {t('workerPayments')}
            </h1>

            {loading ? (
              <SkeletonList count={3} />
            ) : (
              <WorkerList
                workers={workers}
                earningsMap={earningsMap}
                loadingEarnings={loadingEarnings}
                onSelectWorker={goToDetail}
                onPayClick={openPaySheet}
              />
            )}
          </>
        )}

        {level === 'detail' && selectedWorker && (
          <WorkerPaymentDetail
            worker={selectedWorker}
            earnings={detailEarnings}
            payments={detailPayments}
            loadingPayments={loadingDetail}
            onBack={goBack}
            onPayClick={openPaySheet}
          />
        )}
      </div>

      {/* Payment recording sheet */}
      <PaymentSheet
        isOpen={showPaySheet}
        onClose={() => setShowPaySheet(false)}
        worker={paySheetWorker}
        balanceDue={paySheetBalance}
        onSaved={onPaymentSaved}
      />
    </MainLayout>
  )
}

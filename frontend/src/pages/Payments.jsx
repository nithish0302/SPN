import React, { useState, useEffect } from 'react'
import { CreditCard, Plus, ChevronRight } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import WorkerAvatar from '../components/WorkerAvatar'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function Payments() {
  const { t } = useLang()
  const [workers, setWorkers] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedWorker, setSelectedWorker] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ workerId: '', amount: '', paymentDate: new Date().toISOString().split('T')[0], notes: '' })
  const [saving, setSaving] = useState(false)

  const fetchAll = async (wId = '') => {
    try {
      setLoading(true)
      const [wRes, pRes] = await Promise.all([
        api.get('/workers'),
        api.get(`/worker-payments${wId ? `?workerId=${wId}` : ''}`),
      ])
      setWorkers(wRes.data.data || [])
      // worker-payment service returns { total, page, limit, totalPages, payments }
      const payData = pRes.data.data
      setPayments(Array.isArray(payData) ? payData : (payData?.payments || []))
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  const handleFilter = (wId) => {
    setSelectedWorker(wId)
    fetchAll(wId)
  }

  const handleAdd = async () => {
    if (!form.workerId || !form.amount) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/worker-payments', {
        workerId: form.workerId,
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        notes: form.notes,
      })
      toast.success('Payment recorded!')
      setShowAdd(false)
      setForm({ workerId: '', amount: '', paymentDate: new Date().toISOString().split('T')[0], notes: '' })
      fetchAll(selectedWorker)
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const workerMap = workers.reduce((acc, w) => { acc[w._id] = w; return acc }, {})

  return (
    <MainLayout
      rightContent={
        <button
          onClick={() => { setForm(f => ({ ...f, workerId: selectedWorker })); setShowAdd(true) }}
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
      }
    >
      <div className="page-content">
        {/* Worker Filter */}
        <div style={{ marginBottom: '16px' }}>
          <label className="form-label">{t('filter')} by worker</label>
          <select className="form-select" value={selectedWorker} onChange={e => handleFilter(e.target.value)}>
            <option value="">{t('all')} Workers</option>
            {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
          </select>
        </div>

        {/* Balance summary for selected worker */}
        {selectedWorker && workerMap[selectedWorker] && (
          <div className="card" style={{ marginBottom: '16px', background: 'linear-gradient(135deg, #1B4332, #40916C)', color: '#FFFFFF' }}>
            <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '18px', margin: '0 0 12px' }}>
              {workerMap[selectedWorker].name}
            </p>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <p style={{ fontSize: '11px', opacity: 0.75, margin: '0 0 2px' }}>{t('totalEarned')}</p>
                <p style={{ fontWeight: 700, fontSize: '16px', margin: 0 }}>₹{(workerMap[selectedWorker].totalEarnings || 0).toLocaleString()}</p>
              </div>
              <div>
                <p style={{ fontSize: '11px', opacity: 0.75, margin: '0 0 2px' }}>{t('totalPaid')}</p>
                <p style={{ fontWeight: 700, fontSize: '16px', margin: 0 }}>₹{(workerMap[selectedWorker].totalPaid || 0).toLocaleString()}</p>
              </div>
              <div style={{ background: 'rgba(244,162,97,0.3)', borderRadius: '8px', padding: '4px 10px' }}>
                <p style={{ fontSize: '11px', opacity: 0.85, margin: '0 0 2px' }}>{t('balanceDue')}</p>
                <p style={{ fontWeight: 700, fontSize: '16px', margin: 0 }}>₹{(workerMap[selectedWorker].pendingBalance || 0).toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}

        {loading ? <SkeletonList count={3} /> : payments.length === 0 ? (
          <EmptyState icon={CreditCard} message={t('noData')} subtext="No payments recorded yet" />
        ) : (
          payments.map(p => {
            const w = workerMap[p.workerId]
            return (
              <div key={p._id} className="card" style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {w && <WorkerAvatar name={w.name} size={36} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {w && (
                      <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '14px', color: '#1A1A1A', margin: '0 0 2px' }}>
                        {w.name}
                      </p>
                    )}
                    <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                      {new Date(p.paymentDate || p.createdAt).toLocaleDateString()}
                      {p.notes && ` · "${p.notes}"`}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '18px', color: '#1B4332', margin: 0 }}>
                      ₹{p.amount.toLocaleString()}
                    </p>
                    <p style={{ fontSize: '11px', color: p.status === 'voided' ? '#DC2626' : '#16A34A', margin: 0, fontWeight: 500 }}>
                      {p.status || 'paid'}
                    </p>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Add Payment Sheet */}
      <BottomSheet isOpen={showAdd} onClose={() => setShowAdd(false)} title={t('recordPayment')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">{t('workers')} *</label>
            <select className="form-select" value={form.workerId} onChange={e => setForm(f => ({ ...f, workerId: e.target.value }))}>
              <option value="">{t('selectWorker')}</option>
              {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">{t('amount')} (₹) *</label>
            <input className="form-input" type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="2000" />
          </div>
          <div>
            <label className="form-label">{t('date')}</label>
            <input className="form-input" type="date" value={form.paymentDate} onChange={e => setForm(f => ({ ...f, paymentDate: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">{t('notes')}</label>
            <input className="form-input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Weekly payment..." />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAdd} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

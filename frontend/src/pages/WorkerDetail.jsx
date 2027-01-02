import { useScreenLoad } from '../hooks/useScreenLoad'
import { billingToday } from '../features/billing/billingMath'
import { allWorkerPayments } from '../services/workerPayments'
import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Plus, Phone, CreditCard, Settings, MoreVertical, Trash2, Pencil, Download } from 'lucide-react'
import * as XLSX from 'xlsx'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import WorkerAvatar from '../components/WorkerAvatar'
import StatusBadge from '../components/StatusBadge'
import ProgressBar from '../components/ProgressBar'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function WorkerDetail() {
  const { id } = useParams()
  const { t } = useLang()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('machines')
  const [worker, setWorker] = useState(null)
  const [machines, setMachines] = useState([])
  const [activeWarps, setActiveWarps] = useState([])
  const [rates, setRates] = useState([])
  const [payments, setPayments] = useState([])
  const [historyFailed, setHistoryFailed] = useState(false)
  const [productions, setProductions] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [loading, setLoading] = useState(true)

  // Sheet states
  const [showAddMachine, setShowAddMachine] = useState(false)
  const [showAddRate, setShowAddRate] = useState(false)
  const [showAddPayment, setShowAddPayment] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [showEditName, setShowEditName] = useState(false)
  const [showEditMachine, setShowEditMachine] = useState(false)

  // Edit machine
  const [editingMachine, setEditingMachine] = useState(null)
  const [editMachineLabel, setEditMachineLabel] = useState('')

  const [editName, setEditName] = useState('')
  const [machineLabel, setMachineLabel] = useState('')
  const [rateForm, setRateForm] = useState({}) // { [towelTypeId]: 'rate' }
  const [paymentForm, setPaymentForm] = useState({ amount: '', paymentDate: billingToday(), productionDate: billingToday(), notes: '' })
  const [saving, setSaving] = useState(false)

  const fetchAll = async (signal) => {
    try {
      setLoading(true)
      const [wRes, mRes, warpsRes, ratesRes, payRes, history] = await Promise.all([
        api.get(`/workers/${id}`),
        api.get(`/workers/${id}/machines`),
        api.get(`/warps?workerId=${id}&status=active`),
        api.get(`/workers/${id}/rates`),
        allWorkerPayments(id),
        api.get('/production', { params: { workerId: id }, signal })
          .then(res => res.data?.data)
          .catch(() => null)
      ])
      
      if (signal?.aborted) return
      const complete = Array.isArray(history) && history.every(entry =>
        entry && String(entry.workerId?._id ?? entry.workerId) === id &&
        (entry.status === 'voided' || (Number.isFinite(Date.parse(entry.productionDate)) &&
          Number.isFinite(entry.totalEarningsAmount))))
      setHistoryFailed(!complete)
      setProductions(complete ? history : [])
      setWorker(wRes.data?.data || wRes.data || null)
      setMachines(mRes.data?.data || mRes.data || [])
      setActiveWarps(warpsRes.data?.data || warpsRes.data || [])
      setRates(ratesRes.data?.data || ratesRes.data || [])
      
      setPayments(payRes)
    } catch {
      if (signal?.aborted) return
      toast.error(t('error'))
      setWorker(null)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  // Fetch towel types separately so it never blocks the main worker data from loading
  const fetchTowelTypes = async () => {
    try {
      const res = await api.get('/towel-types')
      const types = res.data?.data || res.data
      setTowelTypes(Array.isArray(types) ? types : [])
    } catch {
      console.error('Failed to fetch towel types')
    }
  }

  useScreenLoad((signal) => {
    fetchAll(signal)
    fetchTowelTypes()
  }, id)

  const handleExport = () => {
    if (historyFailed || worker?._id !== id || loading) return toast.error('Wait for the full ledger')
    if (!worker) return toast.error('Worker data not loaded')
    const dailyLedger = {}
    productions.forEach(p => {
      if (p.status === 'voided') return
      const d = new Date(p.productionDate).toISOString().split('T')[0]
      if (!dailyLedger[d]) dailyLedger[d] = { date: d, earned: 0, paid: 0, payments: [] }
      dailyLedger[d].earned += p.totalEarningsAmount || 0
    })
    payments.forEach(p => {
      if (p.status === 'voided') return
      const d = new Date(p.productionDate || p.paymentDate).toISOString().split('T')[0]
      if (!dailyLedger[d]) dailyLedger[d] = { date: d, earned: 0, paid: 0, payments: [] }
      dailyLedger[d].paid += p.amount || 0
      dailyLedger[d].payments.push(p)
    })
    
    const ledgerArray = Object.values(dailyLedger).sort((a, b) => new Date(a.date) - new Date(b.date))
    
    if (ledgerArray.length === 0) return toast.error('No earnings/payments to export')

    const exportData = []
    let runningBalance = 0
    
    ledgerArray.forEach(day => {
      const dateStr = new Date(day.date).toLocaleDateString()
      if (day.earned > 0) {
        runningBalance += day.earned
        exportData.push({ Date: dateStr, Description: 'Production Earnings', Amount: day.earned, 'Balance': runningBalance })
      }
      day.payments.forEach(p => {
        runningBalance -= (p.amount || 0)
        exportData.push({ Date: dateStr, 'Payment Date': p.paymentDate?.slice(0,10), Description: `Payment ${p.notes ? `(${p.notes})` : ''}`, Amount: -(p.amount || 0), 'Balance': runningBalance })
      })
    })

    const worksheet = XLSX.utils.json_to_sheet(exportData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Earnings")
    XLSX.writeFile(workbook, `${(worker.name || 'Worker').replace(/\s+/g, '_')}_Earnings.xlsx`)
  }

  const getWarpForMachine = (machineId) =>
    activeWarps.find(w => w.assignedMachineId?._id === machineId || w.assignedMachineId === machineId)

  const handleAddMachine = async () => {
    if (!machineLabel.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post(`/workers/${id}/machines`, { machineNumber: machineLabel.trim(), label: machineLabel.trim() })
      toast.success('Machine added!')
      setShowAddMachine(false)
      setMachineLabel('')
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleEditMachine = async () => {
    if (!editMachineLabel.trim() || !editingMachine) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.patch(`/workers/${id}/machines/${editingMachine._id}`, { label: editMachineLabel.trim(), machineNumber: editMachineLabel.trim() })
      toast.success('Machine updated!')
      setShowEditMachine(false)
      setEditingMachine(null)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteMachine = async (machine) => {
    const warp = getWarpForMachine(machine._id)
    if (warp) {
      toast.error('Cannot delete machine with active assignment.')
      return
    }
    const ok = window.confirm(`Delete machine ${machine.machineNumber}? This cannot be undone.`)
    if (!ok) return
    try {
      await api.delete(`/workers/${id}/machines/${machine._id}`)
      toast.success('Machine deleted')
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  const handleAddRate = async () => {
    let updatedAny = false
    setSaving(true)
    try {
      for (const [towelTypeId, rate] of Object.entries(rateForm)) {
        if (!rate) continue
        updatedAny = true
        const towelType = towelTypes.find(t => t._id.toString() === towelTypeId)
        await api.post(`/workers/${id}/rates`, {
          perTowelRate: Number(rate),
          towelTypeId,
          towelTypeName: towelType?.name,
          effectiveFrom: billingToday()
        })
      }
      if (!updatedAny) {
        toast.error('Please enter at least one rate')
        setSaving(false)
        return
      }
      toast.success('Rates updated!')
      setShowAddRate(false)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleAddPayment = async () => {
    if (!paymentForm.amount) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/worker-payments', {
        workerId: id,
        amount: Number(paymentForm.amount),
        paymentDate: paymentForm.paymentDate,
        productionDate: paymentForm.productionDate,
        notes: paymentForm.notes,
      })
      toast.success('Payment recorded!')
      setShowAddPayment(false)
      setPaymentForm({ amount: '', paymentDate: billingToday(), productionDate: billingToday(), notes: '' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleEditName = async () => {
    if (!editName.trim()) return toast.error('Name cannot be empty')
    setSaving(true)
    try {
      await api.patch(`/workers/${id}`, { name: editName.trim() })
      toast.success('Name updated!')
      setShowEditName(false)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async () => {
    if (!worker) return
    if (worker.isActive) {
      const ok = window.confirm(`Deactivate ${worker.name}? They will not appear in new assignments.`)
      if (!ok) return
    }
    setSaving(true)
    try {
      await api.patch(`/workers/${id}/status`, { isActive: !worker.isActive })
      toast.success(worker.isActive ? 'Worker deactivated' : 'Worker activated')
      setShowActions(false)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteWorker = async () => {
    if (!worker) return
    setShowActions(false)
    await new Promise(r => setTimeout(r, 200))
    const ok = window.confirm(`Delete ${worker.name} permanently? This cannot be undone.`)
    if (!ok) return
    try {
      await api.delete(`/workers/${id}`)
      toast.success('Worker deleted')
      navigate('/workers')
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  const tabs = [
    { key: 'machines', label: t('machines') },
    { key: 'earnings', label: t('earnings') },
    { key: 'payments', label: t('workerPayments') },
  ]

  if (!worker && !loading) {
    return <MainLayout showBack title="Worker"><div className="page-content"><p>Worker not found</p></div></MainLayout>
  }

  return (
    <MainLayout showBack title={worker?.name || t('loading')}>
      <div className="page-content">
        {/* Worker Header Card */}
        {worker && (
          <div className="card" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <WorkerAvatar name={worker.name} size={52} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <h2 style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '18px', color: '#1A1A1A', margin: 0 }}>
                    {worker.name}
                  </h2>
                  <StatusBadge status={worker.isActive ? 'active' : 'inactive'} label={worker.isActive ? t('active') : t('inactive')} />
                </div>
                {worker.phone && (
                  <a
                    href={`tel:${worker.phone}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', color: 'var(--color-antique-gold)', textDecoration: 'none', marginBottom: '4px' }}
                  >
                    <Phone size={13} />
                    {worker.phone}
                  </a>
                )}
                {worker.pendingBalance > 0 && (
                  <p style={{ fontSize: '13px', color: '#C05621', margin: 0, fontWeight: 500 }}>
                    ₹{worker.pendingBalance.toLocaleString()} {t('unpaidBalance').toLowerCase()}
                  </p>
                )}
              </div>
              {/* Three-dot actions menu */}
              <button
                onClick={() => { setShowActions(true); setEditName(worker.name) }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#6B7280', flexShrink: 0 }}
              >
                <MoreVertical size={20} />
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="tab-bar">
          {tabs.map(tab => (
            <button
              key={tab.key}
              className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? <SkeletonList count={3} /> : (
          <>
            {/* ─── MACHINES TAB ─── */}
            {activeTab === 'machines' && (
              <div>
                {machines.map(machine => {
                  const warp = getWarpForMachine(machine._id)
                  const submitted = warp ? (warp.goodProduced || 0) + (warp.defectiveProduced || 0) : 0
                  return (
                    <div
                      key={machine._id}
                      className="card"
                      style={{ marginBottom: '10px' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: warp ? '8px' : '0' }}>
                        <div
                          style={{ flex: 1, cursor: warp ? 'pointer' : 'default', display: 'flex', alignItems: 'center' }}
                          onClick={() => warp && navigate(`/assignments/${warp._id}`)}
                        >
                          <span style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '15px', color: '#1A1A1A' }}>
                            {machine.machineNumber || machine.label} {warp ? `· ${warp.towelTypeName || warp.towelTypeId?.name}` : ''}
                          </span>
                        </div>
                        {/* Machine action buttons */}
                        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                          {warp ? (
                            <span style={{ fontSize: '12px', background: '#DCFCE7', color: '#15803D', padding: '2px 8px', borderRadius: '10px', fontWeight: 500 }}>
                              {warp.towelTypeName || warp.towelTypeId?.name}
                            </span>
                          ) : (
                            <span style={{ fontSize: '12px', color: '#9CA3AF' }}>{t('noActiveAssignments')}</span>
                          )}
                          <button
                            onClick={(e) => { e.stopPropagation(); setEditingMachine(machine); setEditMachineLabel(machine.label || machine.machineNumber); setShowEditMachine(true) }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', color: '#6B7280' }}
                            title="Edit machine"
                          >
                            <Pencil size={14} />
                          </button>
                          {!warp && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteMachine(machine) }}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', color: '#EF4444' }}
                              title="Delete machine"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      {warp ? (
                        <>
                          <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 8px' }}>
                            {warp.colorName}
                          </p>
                          <ProgressBar value={submitted} max={warp.targetTowels || 1} />
                        </>
                      ) : (
                        <button
                          className="btn-secondary"
                          style={{ marginTop: '4px', padding: '8px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center', width: '100%', background: '#F3F4F6', color: '#4B5563', border: '1px dashed #D1D5DB' }}
                          onClick={(e) => { e.stopPropagation(); navigate(`/assignments?new=true&workerId=${worker._id}&workerName=${encodeURIComponent(worker.name)}&machineId=${machine._id}&machineLabel=${encodeURIComponent(machine.machineNumber || machine.label)}`) }}
                        >
                          <Plus size={14} /> Assign Work
                        </button>
                      )}
                    </div>
                  )
                })}

                {machines.length === 0 && (
                  <EmptyState icon={Settings} message={t('noMachines')} />
                )}

                <button className="btn-secondary" style={{ marginTop: '8px' }} onClick={() => setShowAddMachine(true)}>
                  <Plus size={16} />  {t('addMachine')}
                </button>
              </div>
            )}

            {/* ─── EARNINGS TAB ─── */}
            {activeTab === 'earnings' && (
              <div>
                {/* Current Rate Card */}
                <div className="card" style={{ marginBottom: '16px', background: '#DCFCE7', border: '1px solid #22C55E' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: '12px', color: '#166534', margin: '0 0 8px', fontWeight: 700, letterSpacing: '0.05em' }}>CURRENT RATES</p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '8px' }}>
                        {towelTypes.filter(tt => tt.isActive).map(tt => {
                          const rate = worker?.currentRates?.find(r => r.towelTypeId === tt._id);
                          return (
                            <div key={tt._id} style={{ background: 'rgba(255,255,255,0.6)', padding: '6px 10px', borderRadius: '8px' }}>
                              <p style={{ fontSize: '12px', color: '#166534', margin: '0 0 2px', fontWeight: 600 }}>{tt.name}</p>
                              <p style={{ fontSize: '15px', fontWeight: 700, color: '#14532D', margin: 0 }}>
                                {rate ? `₹${rate.perTowelRate}` : 'Not set'}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                    <button 
                      onClick={async () => {
                        console.log('towelTypes:', towelTypes)
                        console.log('active:', towelTypes.filter(t => t.isActive))
                        
                        try {
                          const res = await api.get(`/workers/${id}/rates`)
                          const fetchedRates = res.data.data || []
                          const initialForm = {}
                          fetchedRates.forEach(r => {
                            if (r.towelTypeId) {
                              initialForm[r.towelTypeId._id || r.towelTypeId] = r.perTowelRate
                            }
                          })
                          setRateForm(initialForm)
                          setShowAddRate(true)
                        } catch {
                          toast.error('Failed to load rates')
                        }
                      }}
                      style={{ background: '#16A34A', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', fontSize: '13px', marginLeft: '12px', flexShrink: 0 }}
                    >
                      Update
                    </button>
                  </div>
                </div>

                {/* Totals */}
                <div className="card" style={{ marginBottom: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #F3F4F6' }}>
                    <span style={{ fontSize: '14px', color: '#6B7280' }}>{t('totalEarned')}</span>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#1A1A1A' }}>₹{(worker?.totalEarnings || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #F3F4F6' }}>
                    <span style={{ fontSize: '14px', color: '#6B7280' }}>{t('totalPaid')}</span>
                    <span style={{ fontSize: '14px', fontWeight: 600, color: '#16A34A' }}>₹{(worker?.totalPaid || 0).toLocaleString()}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', background: '#FDE8D8', margin: '-1px -16px -16px', padding: '12px 16px', borderRadius: '0 0 12px 12px' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, color: '#7C2D12' }}>{t('balanceDue')}</span>
                    <span style={{ fontSize: '15px', fontWeight: 700, color: '#C05621' }}>₹{(worker?.pendingBalance || 0).toLocaleString()}</span>
                  </div>
                </div>

                {/* Rate History */}
                {rates.length > 0 && (
                  <div className="card" style={{ marginBottom: '12px' }}>
                    <p className="section-title" style={{ margin: '0 0 12px 0' }}>Rate History</p>
                    {rates.map(rate => (
                      <div key={rate._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F3F4F6' }}>
                        <div>
                          <span style={{ fontSize: '14px', fontWeight: 500, color: '#1A1A1A', display: 'block' }}>
                            {rate.towelTypeName || 'All'}
                          </span>
                          <span style={{ fontSize: '12px', color: '#6B7280' }}>
                            From {new Date(rate.effectiveFrom).toLocaleDateString()}
                          </span>
                        </div>
                        <span style={{ fontSize: '14px', fontWeight: 500, color: '#4B5563' }}>
                          ₹{rate.perTowelRate}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ─── PAYMENTS TAB ─── */}
            {activeTab === 'payments' && (() => {
              if (loading || worker?._id !== id) return <p role="status">Loading ledger…</p>
              if (historyFailed) return (
                <div role="alert">
                  <p>Production history is unavailable. Reload to see the balance and export the ledger.</p>
                  <button className="btn-secondary" onClick={() => fetchAll()}>Retry</button>
                </div>
              )
              const dailyLedger = {}
              productions.forEach(p => {
                if (p.status === 'voided') return
                const d = new Date(p.productionDate).toISOString().split('T')[0]
                if (!dailyLedger[d]) dailyLedger[d] = { date: d, earned: 0, paid: 0, payments: [] }
                dailyLedger[d].earned += p.totalEarningsAmount || 0
              })
              payments.forEach(p => {
                if (p.status === 'voided') return
                const d = new Date(p.productionDate || p.paymentDate).toISOString().split('T')[0]
                if (!dailyLedger[d]) dailyLedger[d] = { date: d, earned: 0, paid: 0, payments: [] }
                dailyLedger[d].paid += p.amount || 0
                dailyLedger[d].payments.push(p)
              })
              const ledgerArray = Object.values(dailyLedger).sort((a, b) => new Date(b.date) - new Date(a.date))
              return (
              <div>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                  <button className="btn-primary" onClick={() => setShowAddPayment(true)}>
                    <Plus size={16} /> {t('recordPayment')}
                  </button>
                  <button className="btn-secondary" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '6px' }} disabled={historyFailed || loading || worker?._id !== id} onClick={handleExport}>
                    <Download size={16} /> Export
                  </button>
                </div>
                {ledgerArray.length === 0 ? (
                  <EmptyState icon={CreditCard} message={t('noData')} subtext="No payments or earnings recorded yet" />
                ) : (
                  ledgerArray.map(day => (
                    <div key={day.date} className="card" style={{ marginBottom: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #F3F4F6', paddingBottom: '8px', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 600, color: '#1A1A1A' }}>{new Date(day.date).toLocaleDateString()}</span>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: day.earned - day.paid > 0 ? '#C05621' : (day.earned - day.paid < 0 ? '#EF4444' : '#16A34A') }}>
                          Bal: ₹{(day.earned - day.paid).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                        <div style={{ color: '#4B5563' }}>Earned: <span style={{ fontWeight: 600, color: '#1A1A1A' }}>₹{day.earned.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                        <div style={{ color: '#4B5563' }}>Paid: <span style={{ fontWeight: 600, color: '#16A34A' }}>₹{day.paid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span></div>
                      </div>
                      {day.payments.length > 0 && (
                        <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px dashed #E5E7EB' }}>
                          {day.payments.map(p => (
                            <div key={p._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginTop: '4px' }}>
                              <span style={{ color: '#6B7280' }}>Paid {p.paymentDate?.slice(0,10)} {p.notes ? `(${p.notes})` : ''}</span>
                              <span style={{ fontWeight: 500, color: '#16A34A' }}>₹{p.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )})()}
          </>
        )}
      </div>

      {/* Add Machine Sheet */}
      <BottomSheet isOpen={showAddMachine} onClose={() => setShowAddMachine(false)} title={t('addMachine')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">{t('machineLabel')} * (e.g. M-01)</label>
            <input className="form-input" value={machineLabel} onChange={e => setMachineLabel(e.target.value)} placeholder="M-01" />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddMachine(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddMachine} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Machine Sheet */}
      <BottomSheet isOpen={showEditMachine} onClose={() => { setShowEditMachine(false); setEditingMachine(null) }} title="Edit Machine">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Machine Number / Label *</label>
            <input
              className="form-input"
              value={editMachineLabel}
              onChange={e => setEditMachineLabel(e.target.value)}
              placeholder="M-01"
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditMachine(false); setEditingMachine(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditMachine} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Rate Sheet */}
      <BottomSheet isOpen={showAddRate} onClose={() => setShowAddRate(false)} title={t('workerRates')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {towelTypes.filter(tt => tt.isActive).map(tt => (
            <div key={tt._id}>
              <label className="form-label">{tt.name} Rate (₹)</label>
              <input
                className="form-input"
                type="number"
                step="0.01"
                value={rateForm[tt._id] || ''}
                onChange={e => setRateForm(f => ({ ...f, [tt._id]: e.target.value }))}
                placeholder="e.g. 2.50"
              />
            </div>
          ))}

          {towelTypes.filter(tt => tt.isActive).length === 0 && (
            <div style={{ 
              padding: '16px', 
              background: '#FEF3C7', 
              borderRadius: '8px',
              textAlign: 'center'
            }}>
              <p style={{ color: '#92400E', margin: 0 }}>
                No active towel types found.
              </p>
              <p style={{ color: '#92400E', fontSize: '13px' }}>
                Add towel types in Master Data first.
              </p>
              <button 
                onClick={() => {
                  setShowAddRate(false)
                  navigate('/more')
                }}
                style={{ 
                  marginTop: '8px',
                  background: 'var(--color-antique-gold)',
                  color: 'white',
                  border: 'none',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                Go to Master Data
              </button>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddRate(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddRate} disabled={saving || towelTypes.filter(tt => tt.isActive).length === 0}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Record Payment Sheet */}
      <BottomSheet isOpen={showAddPayment} onClose={() => setShowAddPayment(false)} title={t('recordPayment')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">{t('amount')} (₹) *</label>
            <input className="form-input" type="number" value={paymentForm.amount} onChange={e => setPaymentForm(f => ({ ...f, amount: e.target.value }))} placeholder="2000" />
          </div>
          <div>
            <label className="form-label">Payment Processing Date *</label>
            <input className="form-input" type="date" value={paymentForm.paymentDate} onChange={e => setPaymentForm(f => ({ ...f, paymentDate: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">For Production Date *</label>
            <input className="form-input" type="date" value={paymentForm.productionDate} onChange={e => setPaymentForm(f => ({ ...f, productionDate: e.target.value }))} />
          </div>
          <div>
            <label className="form-label">{t('notes')}</label>
            <input className="form-input" value={paymentForm.notes} onChange={e => setPaymentForm(f => ({ ...f, notes: e.target.value }))} placeholder="Weekly payment..." />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddPayment(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddPayment} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Actions Sheet */}
      <BottomSheet isOpen={showActions} onClose={() => setShowActions(false)} title="Worker Actions">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            className="btn-secondary"
            style={{ justifyContent: 'flex-start', textAlign: 'left' }}
            onClick={() => { setShowActions(false); setTimeout(() => setShowEditName(true), 200) }}
          >
            ✏️ Edit Name
          </button>
          <button
            style={{
              background: 'none',
              border: worker?.isActive ? '1px solid #EF4444' : '1px solid #16A34A',
              borderRadius: '10px',
              padding: '12px 16px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              color: worker?.isActive ? '#DC2626' : '#15803D',
              textAlign: 'left',
            }}
            onClick={() => { setShowActions(false); setTimeout(handleToggleStatus, 100) }}
            disabled={saving}
          >
            {worker?.isActive ? '🚫 Deactivate Worker' : '✅ Activate Worker'}
          </button>
          <button
            style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: '10px',
              padding: '12px 16px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 500,
              color: '#DC2626',
              textAlign: 'left',
            }}
            onClick={handleDeleteWorker}
          >
            🗑️ Delete Worker
          </button>
          <button className="btn-secondary" onClick={() => setShowActions(false)}>{t('cancel')}</button>
        </div>
      </BottomSheet>

      {/* Edit Name Sheet */}
      <BottomSheet isOpen={showEditName} onClose={() => setShowEditName(false)} title="Edit Worker Name">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Worker Name *</label>
            <input
              className="form-input"
              value={editName}
              onChange={e => setEditName(e.target.value)}
              placeholder="Full name..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowEditName(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditName} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

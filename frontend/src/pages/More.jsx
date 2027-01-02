import { useScreenLoad } from '../hooks/useScreenLoad'
import { billingToday } from '../features/billing/billingMath'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, ChevronRight, FileText, LogOut } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import { useAuthStore } from '../store/authStore'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import { SkeletonList } from '../components/SkeletonLoader'

export default function More() {
  const { t, lang } = useLang()
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  
  const [workers, setWorkers] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [editingWorker, setEditingWorker] = useState(null)
  const [showEditWorkerRate, setShowEditWorkerRate] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [workerRateForm, setWorkerRateForm] = useState({})
  const [workerRatesMap, setWorkerRatesMap] = useState({})

  const fetchWorkerRates = async (workersList) => {
    const map = {}
    await Promise.all(workersList.map(async w => {
      try {
        const res = await api.get(`/workers/${w._id}/rates`)
        const rates = res.data.data || []
        const rateObj = {}
        rates.forEach(r => {
          if (r.towelTypeName) rateObj[r.towelTypeName] = r.perTowelRate
          else if (r.towelTypeId && r.towelTypeId.name) rateObj[r.towelTypeId.name] = r.perTowelRate
        })
        map[w._id] = rateObj
      } catch {
        map[w._id] = {}
      }
    }))
    setWorkerRatesMap(map)
  }

  const fetchAll = async () => {
    try {
      setLoading(true)
      const wRes = await api.get('/workers?isActive=true')
      setWorkers(wRes.data.data)
      fetchWorkerRates(wRes.data.data)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  const fetchTowelTypes = async () => {
    try {
      const res = await api.get('/towel-types')
      const types = res.data?.data || res.data
      setTowelTypes(Array.isArray(types) ? types : [])
    } catch {
      console.error('Failed to fetch towel types')
    }
  }

  useScreenLoad(() => {
    fetchAll()
    fetchTowelTypes()
  })

  const openEditWorkerRate = async (worker) => {
    setEditingWorker(worker)
    
    // Ensure towelTypes is loaded
    let currentTypes = towelTypes
    if (currentTypes.length === 0) {
      try {
        const res = await api.get('/towel-types')
        currentTypes = Array.isArray(res.data.data) ? res.data.data : []
        setTowelTypes(currentTypes)
      } catch {
        toast.error('Failed to load towel types')
      }
    }

    try {
      const res = await api.get(`/workers/${worker._id}/rates`)
      const fetchedRates = res.data.data || []
      const initialForm = {}
      fetchedRates.forEach(r => {
        if (r.towelTypeId) {
           initialForm[r.towelTypeId._id || r.towelTypeId] = r.perTowelRate
        }
      })
      setWorkerRateForm(initialForm)
    } catch {
      toast.error('Failed to load existing rates')
    }
    
    setShowEditWorkerRate(true)
  }

  const handleAddWorkerRate = async () => {
    setSaving(true)
    let updatedAny = false
    try {
      for (const [towelTypeId, rate] of Object.entries(workerRateForm)) {
        if (!rate) continue
        updatedAny = true
        const towelType = towelTypes.find(t => t._id.toString() === towelTypeId)
        await api.post(`/workers/${editingWorker._id}/rates`, {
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
      toast.success(`Rates updated for ${editingWorker.name}`)
      setShowEditWorkerRate(false)
      setEditingWorker(null)
      fetchWorkerRates(workers)
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <MainLayout>
      <div className="page-content">
        <h1 style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '20px', color: '#1A1A1A', marginBottom: '20px', marginTop: '4px' }}>
          {t('more')}
        </h1>

        {/* Quick links */}
        <div style={{ marginBottom: '24px' }}>
          <p className="section-title">Quick Links</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div
              className="card"
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
              onClick={() => navigate('/payments')}
            >
              <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#fbf5e6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CreditCard size={20} color="var(--color-antique-gold)" />
              </div>
              <span style={{ flex: 1, fontWeight: 500, fontSize: '15px', color: '#1A1A1A' }}>{t('workerPayments')}</span>
              <ChevronRight size={16} color="#9CA3AF" />
            </div>

            <div
              className="card"
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
              onClick={() => navigate('/billing')}
            >
              <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#E0E7FF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FileText size={20} color="#3730A3" />
              </div>
              <span style={{ flex: 1, fontWeight: 500, fontSize: '15px', color: '#1A1A1A' }}>Billing & Invoices</span>
              <ChevronRight size={16} color="#9CA3AF" />
            </div>
            
            <div
              className="card"
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
              onClick={() => navigate('/master-data')}
            >
              <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FileText size={20} color="#92400E" />
              </div>
              <span style={{ flex: 1, fontWeight: 500, fontSize: '15px', color: '#1A1A1A' }}>Master Data</span>
              <ChevronRight size={16} color="#9CA3AF" />
            </div>
          </div>
        </div>

        {/* ─── WORKER RATES ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Worker Rates ({workers.length})</p>
          </div>
          {loading ? <SkeletonList count={2} /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))', gap: '12px' }}>
              {workers.map(worker => (
                <div key={worker._id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#22C55E', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '15px', flexShrink: 0 }}>
                      {worker.name.substring(0,2).toUpperCase()}
                    </div>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '16px', color: '#1A1A1A', margin: 0, flex: 1 }}>
                      {worker.name}
                    </p>
                  </div>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {towelTypes.filter(t => t.isActive).map(type => (
                      <div key={type._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                        <span style={{ color: '#4B5563' }}>{type.name}:</span>
                        <span style={{ fontWeight: 500, color: workerRatesMap[worker._id]?.[type.name] ? '#16A34A' : '#9CA3AF' }}>
                          {workerRatesMap[worker._id]?.[type.name] ? `₹${workerRatesMap[worker._id][type.name]}` : 'Not set'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => openEditWorkerRate(worker)}
                    style={{ background: '#F3F4F6', border: '1px solid #E5E7EB', borderRadius: '8px', padding: '8px', fontSize: '13px', fontWeight: 600, color: '#4B5563', cursor: 'pointer', width: '100%', marginTop: 'auto' }}
                  >
                    Update Rate
                  </button>
                </div>
              ))}
              {workers.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px', gridColumn: '1 / -1' }}>No active workers</p>
              )}
            </div>
          )}
        </div>

        {/* ─── LOGOUT SECTION ─── */}
        <hr style={{ border: 'none', borderTop: '1px solid #E5E7EB', margin: '32px 0 24px' }} />
        <div style={{ paddingBottom: '24px' }}>
          <button
            onClick={() => setShowLogoutConfirm(true)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              padding: '14px',
              background: '#FFFFFF',
              border: '1px solid #EF4444',
              borderRadius: '12px',
              color: '#EF4444',
              fontSize: '15px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <LogOut size={18} />
            {lang === 'ta' ? 'வெளியேறு' : 'Logout'}
          </button>
          {user?.username && (
            <p style={{ textAlign: 'center', fontSize: '13px', color: '#6B7280', marginTop: '12px' }}>
              Logged in as: <span style={{ fontWeight: 600, color: '#374151' }}>{user.username}</span>
            </p>
          )}
        </div>
      </div>

      {/* Edit Worker Rate */}
      <BottomSheet isOpen={showEditWorkerRate} onClose={() => { setShowEditWorkerRate(false); setEditingWorker(null) }} title={`Update Rates — ${editingWorker?.name}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {towelTypes.filter(tt => tt.isActive).map(tt => (
            <div key={tt._id}>
              <label className="form-label">{tt.name} Rate (₹ per towel)</label>
              <input
                className="form-input"
                type="number"
                step="0.01"
                value={workerRateForm[tt._id] || ''}
                onChange={e => setWorkerRateForm(f => ({ ...f, [tt._id]: e.target.value }))}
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
                Add in Master Data.
              </p>
            </div>
          )}
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditWorkerRate(false); setEditingWorker(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddWorkerRate} disabled={saving || towelTypes.filter(tt => tt.isActive).length === 0}>
              {saving ? t('loading') : 'Save Rates'}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Logout Confirmation */}
      <BottomSheet isOpen={showLogoutConfirm} onClose={() => setShowLogoutConfirm(false)} title="Logout">
        <div style={{ padding: '8px 0 16px' }}>
          <p style={{ margin: '0 0 20px', fontSize: '15px', color: '#374151' }}>
            Are you sure you want to logout?
          </p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowLogoutConfirm(false)}>
              {t('cancel')}
            </button>
            <button
              onClick={handleLogout}
              style={{
                flex: 1,
                background: '#EF4444',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {lang === 'ta' ? 'வெளியேறு' : 'Logout'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

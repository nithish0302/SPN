import { useScreenLoad } from '../hooks/useScreenLoad'
import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Users, ChevronRight } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import WorkerAvatar from '../components/WorkerAvatar'
import StatusBadge from '../components/StatusBadge'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function Workers() {
  const { t } = useLang()
  const navigate = useNavigate()
  const [workers, setWorkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [saving, setSaving] = useState(false)

  const fetchAll = async () => {
    try {
      const wRes = await api.get('/workers')
      setWorkers(wRes.data.data)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  useScreenLoad(() => { fetchAll() })

  const filtered = useMemo(() =>
    workers.filter(w => w.name.toLowerCase().includes(search.toLowerCase())),
    [workers, search]
  )

  const handleAddWorker = async () => {
    if (!form.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/workers', {
        name: form.name.trim(),
        phone: form.phone.trim(),
      })

      toast.success('Worker added. Set their rates in Master Data.')

      setShowAdd(false)
      setForm({ name: '', phone: '' })
      fetchAll()
    } catch (err) {
      if (err.response?.status === 401) {
        toast.error('Session expired. Please login again.')
      } else {
        toast.error(err.response?.data?.message || t('error'))
      }
    } finally {
      setSaving(false)
    }
  }



  return (
    <MainLayout
      rightContent={
        <button
          onClick={() => setShowAdd(true)}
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
          <Plus size={14} /> {t('addWorker')}
        </button>
      }
    >
      <div className="page-content">
        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '16px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
          <input
            className="form-input"
            style={{ paddingLeft: '38px' }}
            placeholder={t('search') + ' ' + t('workers').toLowerCase()}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {loading ? <SkeletonList count={4} /> : filtered.length === 0 ? (
          <EmptyState
            icon={Users}
            message={search ? t('noData') : 'No workers added yet'}
            subtext={search ? '' : 'Add your first worker to get started'}
            action={search ? undefined : () => setShowAdd(true)}
            actionLabel={t('addWorker')}
          />
        ) : (
          <div className="cards-grid">
            {filtered.map(worker => (
              <div
                key={worker._id}
                className="card"
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
                onClick={() => navigate(`/workers/${worker._id}`)}
              >
                <WorkerAvatar name={worker.name} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '15px', color: '#1A1A1A' }}>
                      {worker.name}
                    </span>
                    <StatusBadge status={worker.isActive ? 'active' : 'inactive'} label={worker.isActive ? t('active') : t('inactive')} />
                  </div>
                  <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    {worker.pendingBalance > 0 && (
                      <span style={{ fontSize: '12px', color: '#C05621', fontWeight: 500 }}>
                        ₹{worker.pendingBalance.toLocaleString()} {t('unpaidBalance').toLowerCase()}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Worker Sheet */}
      <BottomSheet isOpen={showAdd} onClose={() => setShowAdd(false)} title={t('addWorker')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">{t('workerName')} *</label>
            <input
              className="form-input"
              placeholder="e.g. Mani"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div>
            <label className="form-label">Phone Number</label>
            <input
              className="form-input"
              type="tel"
              placeholder="9876543210"
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
            />
          </div>



          <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddWorker} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

import { useScreenLoad } from '../hooks/useScreenLoad'
import { useState } from 'react'
import { Package, Plus } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function TowelStock() {
  const { t } = useLang()
  const [stocks, setStocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [towelTypes, setTowelTypes] = useState([])
  const [wrapColors, setWrapColors] = useState([])
  const [addForm, setAddForm] = useState({ towelTypeId: '', colorId: '', quantity: '', notes: '' })
  const [saving, setSaving] = useState(false)

  const fetchStocks = () => {
    api.get('/towel-stocks')
      .then(res => setStocks(res.data.data))
      .catch(() => toast.error(t('error')))
      .finally(() => setLoading(false))
  }

  useScreenLoad(() => { fetchStocks() })

  const openAddSheet = async () => {
    setAddForm({ towelTypeId: '', colorId: '', quantity: '', notes: '' })
    try {
      const [ttRes, cRes] = await Promise.all([
        api.get('/towel-types'),
        api.get('/colors?colorType=warp'),
      ])
      setTowelTypes(ttRes.data.data || [])
      setWrapColors(cRes.data.data || [])
    } catch {
      toast.error('Could not load options')
    }
    setShowAdd(true)
  }

  const handleAddStock = async () => {
    if (!addForm.towelTypeId) return toast.error('Select a towel type')
    if (!addForm.colorId) return toast.error('Select a color')
    const qty = Number(addForm.quantity)
    if (!Number.isInteger(qty) || qty < 1) return toast.error('Quantity must be a positive whole number')
    setSaving(true)
    try {
      await api.post('/towel-stocks', {
        towelTypeId: addForm.towelTypeId,
        colorId: addForm.colorId,
        quantity: qty,
        notes: addForm.notes || undefined,
      })
      toast.success('Stock added!')
      setShowAdd(false)
      setAddForm({ towelTypeId: '', colorId: '', quantity: '', notes: '' })
      setLoading(true)
      fetchStocks()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  // Group by towelTypeName
  const grouped = stocks.reduce((acc, s) => {
    const key = s.towelTypeName || 'Unknown'
    if (!acc[key]) acc[key] = []
    acc[key].push(s)
    return acc
  }, {})

  return (
    <MainLayout
      showBack
      title={t('towelStock')}
      rightContent={
        <button
          onClick={openAddSheet}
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
          <Plus size={14} /> Add Stock
        </button>
      }
    >
      <div className="page-content">
        {loading ? <SkeletonList count={4} /> : stocks.length === 0 ? (
          <EmptyState icon={Package} message={t('noData')} subtext="No towel stock recorded yet" />
        ) : (
          Object.entries(grouped).map(([typeName, items]) => (
            <div key={typeName} style={{ marginBottom: '20px' }}>
              <p className="section-title">{typeName}</p>
              {items.map(stock => (
                <div key={stock._id} className="card" style={{ marginBottom: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        width: '12px', height: '12px', borderRadius: '50%',
                        background: 'var(--color-antique-gold)', flexShrink: 0,
                      }} />
                      <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-main-text)' }}>{stock.colorName}</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '18px', color: 'var(--color-graphite)', margin: 0 }}>
                        {stock.quantity?.toLocaleString()}
                      </p>
                      <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{t('towels').toLowerCase()}</p>
                    </div>
                  </div>
                  <div className="divider" />
                  <div style={{ display: 'flex', gap: '16px' }}>
                    <div>
                      <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '0 0 2px' }}>Total Produced</p>
                      <p style={{ fontSize: '13px', color: '#374151', fontWeight: 500, margin: 0 }}>{stock.totalProduced?.toLocaleString()}</p>
                    </div>
                    <div>
                      <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '0 0 2px' }}>Total Invoiced</p>
                      <p style={{ fontSize: '13px', color: '#374151', fontWeight: 500, margin: 0 }}>{stock.totalInvoiced?.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* Add Manual Stock Sheet */}
      <BottomSheet isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Towel Stock">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Towel Type *</label>
            <select
              className="form-select"
              value={addForm.towelTypeId}
              onChange={e => setAddForm(f => ({ ...f, towelTypeId: e.target.value }))}
            >
              <option value="">Select type...</option>
              {towelTypes.map(tt => <option key={tt._id} value={tt._id}>{tt.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Color *</label>
            <select
              className="form-select"
              value={addForm.colorId}
              onChange={e => setAddForm(f => ({ ...f, colorId: e.target.value }))}
            >
              <option value="">Select color...</option>
              {wrapColors.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Quantity (towels) *</label>
            <input
              className="form-input"
              type="number"
              min="1"
              step="1"
              value={addForm.quantity}
              onChange={e => setAddForm(f => ({ ...f, quantity: e.target.value }))}
              placeholder="500"
            />
          </div>
          <div>
            <label className="form-label">Notes</label>
            <input
              className="form-input"
              value={addForm.notes}
              onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Manual stock correction..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddStock} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

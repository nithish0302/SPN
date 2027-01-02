import { useScreenLoad } from '../hooks/useScreenLoad'
import { useState } from 'react'
import { ChevronRight, Package, Plus, Trash2, Download } from 'lucide-react'
import * as XLSX from 'xlsx'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function WrapStock() {
  const { t } = useLang()
  const navigate = useNavigate()

  // 3-level navigation state
  const [level, setLevel] = useState('type') // 'type' | 'color' | 'wraps'
  const [selectedType, setSelectedType] = useState(null)
  const [selectedColor, setSelectedColor] = useState(null)

  // Data
  const [summary, setSummary] = useState([])
  const [loading, setLoading] = useState(true)

  // Add Wrap sheet
  const [showAdd, setShowAdd] = useState(false)
  const [towelTypes, setTowelTypes] = useState([])
  const [allColors, setAllColors] = useState([])
  const [addForm, setAddForm] = useState({
    towelTypeId: '',
    colorId: '',
    meter: '',
    weight: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null) // id being deleted

  const selectedAddTT = towelTypes.find(tt => tt._id === addForm.towelTypeId)

  // Filter colors by subType matching selected towel type
  const filteredColors = allColors.filter(c => {
    if (!addForm.towelTypeId) return true
    if (!selectedAddTT) return true
    const typeName = selectedAddTT.name?.toLowerCase()
    const sub = c.colorSubType
    if (typeName?.includes('cotton')) return sub === 'cotton' || sub === 'both'
    if (typeName?.includes('catlook')) return sub === 'catlook' || sub === 'both'
    return true
  })

  const fetchSummary = async () => {
    try {
      setLoading(true)
      const res = await api.get('/wrap-stocks/summary')
      setSummary(res.data.data || [])
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  useScreenLoad(() => { fetchSummary() })

  const handleExport = () => {
    if (summary.length === 0) return toast.error('No data to export')
    
    const exportData = []
    summary.forEach(typeEntry => {
      typeEntry.colors?.forEach(colorEntry => {
        colorEntry.wraps?.forEach(w => {
           exportData.push({
             'Date': new Date(w.createdAt).toLocaleDateString(),
             'Towel Type': typeEntry.towelTypeName,
             'Color': colorEntry.colorName,
             'Status': w.isActive ? 'Available' : 'Used',
             'Meters': w.meter,
             'Weight': w.weight
           })
        })
      })
    })

    if (exportData.length === 0) return toast.error('No wraps to export')
    
    exportData.sort((a, b) => new Date(a.Date) - new Date(b.Date))

    const worksheet = XLSX.utils.json_to_sheet(exportData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ledger")
    XLSX.writeFile(workbook, "Wrap_Stock_Ledger.xlsx")
  }

  // Open Add sheet: also load towel-types and colors
  const openAdd = async () => {
    setAddForm({ towelTypeId: '', colorId: '', meter: '', weight: '', notes: '' })
    try {
      const [ttRes, cRes] = await Promise.all([
        api.get('/towel-types'),
        api.get('/colors?colorType=warp'),
      ])
      setTowelTypes(ttRes.data.data || [])
      setAllColors(cRes.data.data || [])
    } catch {
      toast.error('Could not load options')
    }
    setShowAdd(true)
  }

  const handleAddWrap = async () => {
    if (!addForm.towelTypeId) return toast.error('Select a towel type')
    if (!addForm.colorId) return toast.error('Select a color')
    const meter = Number(addForm.meter)
    const weight = Number(addForm.weight)
    if (!addForm.meter || isNaN(meter) || meter <= 0) return toast.error('Meter must be a positive number')
    if (!addForm.weight || isNaN(weight) || weight <= 0) return toast.error('Weight must be a positive number')

    setSaving(true)
    try {
      await api.post('/wrap-stocks', {
        towelTypeId: addForm.towelTypeId,
        colorId: addForm.colorId,
        meter,
        weight,
        notes: addForm.notes || undefined,
      })
      toast.success('Wrap added to stock!')
      setShowAdd(false)
      setAddForm({ towelTypeId: '', colorId: '', meter: '', weight: '', notes: '' })
      fetchSummary()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (wrapId) => {
    if (!window.confirm('Delete this wrap? This cannot be undone.')) return
    setDeleting(wrapId)
    try {
      await api.delete(`/wrap-stocks/${wrapId}`)
      toast.success('Wrap deleted')
      fetchSummary()
      // Stay at current level; the wrap will disappear from re-fetched data
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setDeleting(null)
    }
  }

  // Navigation helpers
  const goToColor = (typeEntry) => {
    setSelectedType(typeEntry)
    setLevel('color')
  }

  const goToWraps = (colorEntry) => {
    setSelectedColor(colorEntry)
    setLevel('wraps')
  }

  const goBack = () => {
    if (level === 'color') {
      setSelectedType(null)
      setLevel('type')
    } else if (level === 'wraps') {
      setSelectedColor(null)
      setLevel('color')
    } else {
      navigate('/inventory')
    }
  }

  // ── Add wrap button (shown in all levels) ──────────────────────────
  const addWrapBtn = (
    <div className="wrap-actions" style={{ display: 'flex', gap: '8px' }}>
      <button
        aria-label="Export wrap stock" onClick={handleExport}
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
        <Download size={14} /> <span>Export</span>
      </button>
      <button
        onClick={openAdd}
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
        <Plus size={14} /> Add Wrap
      </button>
    </div>
  )

  // ── LEVEL TITLES ───────────────────────────────────────────────────
  const titles = {
    type: 'Wrap Stock',
    color: `${selectedType?.towelTypeName || ''} Wraps`,
    wraps: `${selectedColor?.colorName || ''} — ${selectedType?.towelTypeName || ''}`,
  }

  // ── Resolve current display data ───────────────────────────────────
  const currentTypeData = summary // for level 'type'
  const currentColorData = summary.find(t => t.towelTypeId.toString() === selectedType?.towelTypeId?.toString())?.colors || []
  const currentWraps = currentColorData.find(c => c.colorId.toString() === selectedColor?.colorId?.toString())?.wraps || []

  return (
    <MainLayout
      showBack={true}
      onBack={goBack}
      title={titles[level]}
      rightContent={addWrapBtn}
    >
      <div className="page-content compact-screen">

        {/* ── LEVEL 1 — Towel Types ─────────────────────────────────── */}
        {level === 'type' && (
          loading ? <SkeletonList count={3} /> :
          currentTypeData.length === 0 ? (
            <EmptyState
              icon={Package}
              message="No wrap stock yet"
              subtext="Tap '+ Add Wrap' to add your first wrap"
            />
          ) : (
            currentTypeData.map(typeEntry => (
              <div
                key={typeEntry.towelTypeId.toString()}
                className="card"
                style={{ marginBottom: '10px', cursor: 'pointer' }}
                onClick={() => goToColor(typeEntry)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '17px', color: '#1A1A1A', margin: '0 0 3px' }}>
                      {typeEntry.towelTypeName}
                    </p>
                    <p style={{ fontSize: '13px', color: '#6B7280', margin: 0 }}>
                      {typeEntry.totalAvailable} {typeEntry.totalAvailable === 1 ? 'wrap' : 'wraps'} available
                    </p>
                  </div>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>
              </div>
            ))
          )
        )}

        {/* ── LEVEL 2 — Colors ──────────────────────────────────────── */}
        {level === 'color' && (
          currentColorData.length === 0 ? (
            <EmptyState icon={Package} message="No colors with available wraps" subtext="Add wraps using the + button above" />
          ) : (
            currentColorData.map(colorEntry => (
              <div
                key={colorEntry.colorId.toString()}
                className="card"
                style={{ marginBottom: '10px', cursor: 'pointer' }}
                onClick={() => goToWraps(colorEntry)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '16px', color: '#1A1A1A', margin: '0 0 3px' }}>
                      {colorEntry.colorName}
                    </p>
                    <p style={{ fontSize: '13px', color: '#6B7280', margin: 0 }}>
                      {colorEntry.totalAvailable} {colorEntry.totalAvailable === 1 ? 'wrap' : 'wraps'} available
                    </p>
                  </div>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>
              </div>
            ))
          )
        )}

        {/* ── LEVEL 3 — Individual Wraps ────────────────────────────── */}
        {level === 'wraps' && (
          currentWraps.length === 0 ? (
            <EmptyState icon={Package} message="No wraps available" subtext="All wraps are in-use or consumed" />
          ) : (
            currentWraps.map(wrap => {
              return (
                <div key={wrap._id.toString()} className="card" style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-graphite)', margin: '0 0 3px' }}>
                        {wrap.meter?.toLocaleString()}m &nbsp;·&nbsp; {wrap.weight} kg
                      </p>
                      <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                        Added: {new Date(wrap.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </p>
                      {wrap.notes && (
                        <p style={{ fontSize: '12px', color: '#6B7280', margin: '3px 0 0' }}>"{wrap.notes}"</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDelete(wrap._id.toString())}
                      disabled={deleting === wrap._id.toString()}
                      style={{
                        background: 'none',
                        border: '1px solid #FCA5A5',
                        borderRadius: '8px',
                        padding: '6px 12px',
                        cursor: deleting === wrap._id.toString() ? 'not-allowed' : 'pointer',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#DC2626',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        flexShrink: 0,
                      }}
                    >
                      <Trash2 size={13} />
                      {deleting === wrap._id.toString() ? '...' : 'Delete'}
                    </button>
                  </div>
                </div>
              )
            })
          )
        )}

      </div>

      {/* ── ADD WRAP BOTTOM SHEET ──────────────────────────────────── */}
      <BottomSheet isOpen={showAdd} onClose={() => setShowAdd(false)} title="Add Wrap to Stock">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

          <div>
            <label className="form-label">Towel Type *</label>
            <select
              className="form-select"
              value={addForm.towelTypeId}
              onChange={e => setAddForm(f => ({ ...f, towelTypeId: e.target.value, colorId: '' }))}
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
              {filteredColors.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            {addForm.towelTypeId && filteredColors.length === 0 && (
              <p style={{ fontSize: '11px', color: '#9CA3AF', marginTop: '4px' }}>
                No matching colors. Add colors in Master Data first.
              </p>
            )}
          </div>



          <div>
            <label className="form-label">Meter *</label>
            <input
              className="form-input"
              type="number"
              min="0.1"
              step="0.1"
              value={addForm.meter}
              onChange={e => setAddForm(f => ({ ...f, meter: e.target.value }))}
              placeholder="1200"
            />
          </div>

          <div>
            <label className="form-label">Weight (kg) *</label>
            <input
              className="form-input"
              type="number"
              min="0.01"
              step="0.01"
              value={addForm.weight}
              onChange={e => setAddForm(f => ({ ...f, weight: e.target.value }))}
              placeholder="2.5"
            />
          </div>

          <div>
            <label className="form-label">Notes</label>
            <input
              className="form-input"
              value={addForm.notes}
              onChange={e => setAddForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Optional..."
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAdd(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddWrap} disabled={saving}>
              {saving ? t('loading') : 'Add Wrap'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Plus, ClipboardList, ChevronRight, Search } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import ProgressBar from '../components/ProgressBar'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function Assignments() {
  const { t } = useLang()
  const navigate = useNavigate()
  const location = useLocation()
  const [warps, setWarps] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('active')
  const [search, setSearch] = useState('')
  const [showNew, setShowNew] = useState(false)

  // Create assignment form
  const [towelTypes, setTowelTypes] = useState([])
  const [colors, setColors] = useState([])
  const [allWrapSummaries, setAllWrapSummaries] = useState([])
  const [workers, setWorkers] = useState([])
  const [workerMachines, setWorkerMachines] = useState([])
  const [beams, setBeams] = useState([])
  const [wrapStocks, setWrapStocks] = useState([])   // available wrap stocks for selected type+color
  const [loadingWraps, setLoadingWraps] = useState(false)
  const [form, setForm] = useState({
    towelTypeId: '', colorId: '', targetTowels: '', workerId: '', machineNumber: '',
    wrapStockId: '', length: '',
  })
  const [saving, setSaving] = useState(false)

  const selectedTT = towelTypes.find(tt => tt._id === form.towelTypeId)
  const isCotton = selectedTT?.requiresWarpNumber === true

  const calcTargetTowels = (meter, tt) => {
    if (!meter || !tt) return ''
    const m = Number(meter)
    if (tt.meterPerTowel && tt.meterPerTowel > 0) {
      return Math.floor(m / tt.meterPerTowel)
    }
    const n = tt.name?.toLowerCase() || ''
    if (n === 'cotton') return Math.floor(m / 1.74)
    if (n === 'catlook' || n === 'cotlook') return Math.floor(m / 1.60)
    return ''
  }

  const fetchWarps = async () => {
    try {
      setLoading(true)
      const res = await api.get(`/warps?status=${statusFilter}`)
      setWarps(res.data.data)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  const fetchMasters = async () => {
    try {
      const [ttRes, cRes, wRes, bRes, wsRes] = await Promise.all([
        api.get('/towel-types'),
        api.get('/colors?colorType=warp'),
        api.get('/workers?isActive=true'),
        api.get('/beams/available'),
        api.get('/wrap-stocks/summary'),
      ])
      setTowelTypes(ttRes.data.data)
      setColors(cRes.data.data)
      setWorkers(wRes.data.data)
      setBeams(bRes.data.data)
      setAllWrapSummaries(wsRes.data.data || [])
    } catch { /* silent */ }
  }

  // Fetch available wrap stocks when both towelTypeId + colorId are set
  const fetchAvailableWraps = async (towelTypeId, colorId) => {
    if (!towelTypeId || !colorId) {
      setWrapStocks([])
      return
    }
    setLoadingWraps(true)
    try {
      const res = await api.get(`/wrap-stocks?status=available&towelTypeId=${towelTypeId}&colorId=${colorId}`)
      setWrapStocks(res.data.data || [])
    } catch {
      setWrapStocks([])
    } finally {
      setLoadingWraps(false)
    }
  }

  useEffect(() => { fetchWarps() }, [statusFilter])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('new') === 'true') {
      const preWorkerId = params.get('workerId')
      const preWorkerName = params.get('workerName')
      const preMachineId = params.get('machineId')
      const preMachineLabel = params.get('machineLabel')
      
      openNew(preWorkerId, preMachineId)
      navigate('/assignments', { replace: true })
    }
  }, [location.search])

  const openNew = (initWorkerId, initMachineId) => {
    fetchMasters()
    setWrapStocks([])
    setForm({
      towelTypeId: '', colorId: '', targetTowels: '', workerId: initWorkerId || '', machineId: initMachineId || '',
      wrapStockId: '', length: '',
    })

    if (initWorkerId) {
      handleWorkerChange(initWorkerId, initMachineId)
    }

    setShowNew(true)
  }

  // When towel type changes, reset color/wrap fields and clear wraps
  const handleTowelTypeChange = (ttId) => {
    setForm(f => ({ ...f, towelTypeId: ttId, colorId: '', wrapStockId: '' }))
    setWrapStocks([])
  }

  // When color changes, fetch wraps for that type+color combo
  const handleColorChange = (colorId) => {
    setForm(f => ({ ...f, colorId, wrapStockId: '' }))
    fetchAvailableWraps(form.towelTypeId, colorId)
  }

  // When wrap is selected, auto-fill meter/length
  const handleWrapSelect = (wrapStockId) => {
    const wrap = wrapStocks.find(w => w._id === wrapStockId)
    const meterVal = wrap ? wrap.meter : ''
    const suggested = calcTargetTowels(meterVal, selectedTT)
    setForm(f => ({
      ...f,
      wrapStockId,
      length: meterVal,
      targetTowels: suggested || f.targetTowels,
    }))
  }

  const handleWorkerChange = async (workerId, presetMachineId = '') => {
    setForm(f => ({ ...f, workerId, machineId: presetMachineId }))
    if (!workerId) { setWorkerMachines([]); return }
    try {
      const res = await api.get(`/workers/${workerId}/machines`)
      setWorkerMachines(res.data.data)
      if (presetMachineId) {
        setForm(f => ({ ...f, machineId: presetMachineId }))
      }
    } catch { setWorkerMachines([]) }
  }

  const handleCreate = async () => {
    const { towelTypeId, colorId, targetTowels, workerId, machineId } = form
    if (!towelTypeId || !colorId || !targetTowels || !workerId || !machineId) {
      return toast.error(t('required') + ' — all fields are mandatory')
    }
    if (isCotton && !form.wrapStockId) {
      return toast.error('Please select a wrap from stock')
    }

    // Require wrap selection if available wraps exist for this type+color
    if (!isCotton && wrapStocks.length > 0 && !form.wrapStockId) {
      return toast.error('Please select a wrap from stock, or add a new wrap to inventory first')
    }

    setSaving(true)
    try {
      const warpPayload = {
        towelTypeId,
        colorId,
        weight: 1,
        targetTowels: Number(targetTowels),
        ...(form.length && { length: Number(form.length) }),
        ...(form.wrapStockId && { wrapStockId: form.wrapStockId }),
      }
      const warpRes = await api.post('/warps', warpPayload)
      const warpId = warpRes.data.data._id
      
      const machine = workerMachines.find(m => m._id === machineId)
      const submitMachineNumber = machine ? machine.machineNumber : machineId
      
      await api.post(`/warps/${warpId}/assign`, { workerId, machineNumber: submitMachineNumber })
      toast.success('Assignment created!')
      setShowNew(false)
      fetchWarps()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const filters = [
    { label: t('active'),    value: 'active'    },
    { label: t('completed'), value: 'completed' },
  ]

  const filtered = search.trim()
    ? warps.filter(w => {
        const q = search.toLowerCase()
        return (
          w.colorName?.toLowerCase().includes(q) ||
          w.beamNumber?.toLowerCase().includes(q) ||
          w.warpNumber?.toLowerCase().includes(q) ||
          w.currentAssignment?.workerId?.name?.toLowerCase().includes(q) ||
          w.towelTypeName?.toLowerCase().includes(q)
        )
      })
    : warps

  // Helper: format wrap option label
  const formatWrapLabel = (w) => {
    const beam = w.beamNumber ? `${w.beamNumber} — ` : ''
    return `${beam}${w.meter}m — ${w.weight}kg`
  }

  return (
    <MainLayout
      rightContent={
        <button
          onClick={openNew}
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
          <Plus size={14} /> {t('newAssignment')}
        </button>
      }
    >
      <div className="page-content">
        {/* Filters */}
        <div className="filter-chips" style={{ marginBottom: '16px' }}>
          {filters.map(f => (
            <button key={f.value} className={`chip ${statusFilter === f.value ? 'active' : ''}`} onClick={() => setStatusFilter(f.value)}>
              {f.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '16px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF' }} />
          <input
            className="form-input"
            style={{ paddingLeft: '38px' }}
            placeholder="Search color, beam, worker..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {loading ? <SkeletonList count={3} /> : filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            message={search ? `No results for "${search}"` : t('noData')}
            subtext={!search && statusFilter === 'active' ? 'No active assignments' : !search ? 'No completed assignments' : ''}
            action={!search && statusFilter === 'active' ? openNew : undefined}
            actionLabel={t('newAssignment')}
          />
        ) : (
          filtered.map(warp => {
            const submitted = (warp.goodProduced || 0) + (warp.defectiveProduced || 0)
            return (
              <div
                key={warp._id}
                className="card"
                style={{ marginBottom: '12px', cursor: 'pointer' }}
                onClick={() => navigate(`/assignments/${warp._id}`)}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px', flexWrap: 'wrap' }}>
                      <span style={{
                        width: '8px', height: '8px', borderRadius: '50%',
                        background: warp.status === 'active' ? '#16A34A' : '#9CA3AF',
                        flexShrink: 0,
                      }} />
                      <span style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '14px', color: '#1A1A1A' }}>
                        {warp.towelTypeName || warp.towelTypeId?.name}
                      </span>
                      <span style={{ fontSize: '13px', color: '#6B7280' }}>· {warp.colorName}</span>
                    </div>
                    {warp.currentAssignment?.workerId && (
                      <p style={{ fontSize: '13px', fontWeight: 500, color: '#4B5563', margin: '0 0 2px' }}>
                        {warp.currentAssignment.workerId.name} → Machine {warp.currentAssignment.machineNumber}
                      </p>
                    )}
                    {warp.beamNumber && (
                      <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 2px' }}>
                        Beam: {warp.beamNumber}
                      </p>
                    )}
                  </div>
                  <ChevronRight size={16} color="#9CA3AF" style={{ flexShrink: 0, marginTop: '2px' }} />
                </div>
                {warp.status === 'active' && (
                  <ProgressBar value={submitted} max={warp.targetTowels || 1} />
                )}
                {warp.status === 'completed' && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#6B7280', marginTop: '4px' }}>
                    <span>{t('completed')}: {submitted.toLocaleString()} / {warp.targetTowels?.toLocaleString()}</span>
                    {warp.completedAt && <span>{new Date(warp.completedAt).toLocaleDateString()}</span>}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* New Assignment Sheet */}
      <BottomSheet isOpen={showNew} onClose={() => setShowNew(false)} title={t('newAssignment')}>
        {(() => {
          const activeTowelTypes = towelTypes.filter(t => t.isActive)
          
          if (activeTowelTypes.length === 0) {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '10px', padding: '16px' }}>
                  <p style={{ fontWeight: 600, fontSize: '14px', color: '#991B1B', margin: '0 0 8px' }}>⚠️ No Towel Types Found</p>
                  <p style={{ fontSize: '13px', color: '#7F1D1D', margin: '0 0 16px' }}>
                    Add towel types in Master Data before creating assignments.
                  </p>
                  <button 
                    className="btn-primary" 
                    style={{ background: '#16A34A', width: '100%' }}
                    onClick={() => { setShowNew(false); navigate('/more') }}
                  >
                    Go to Master Data
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '10px', paddingTop: '4px' }}>
                  <button className="btn-secondary" onClick={() => setShowNew(false)}>{t('cancel')}</button>
                  <button className="btn-primary" disabled={true}>{t('save')}</button>
                </div>
              </div>
            )
          }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

              {/* Towel Type toggle */}
              <div>
                <label className="form-label">{t('towelType')} *</label>
                <div className="toggle-group">
                  {activeTowelTypes.map(tt => (
                    <button
                      key={tt._id}
                      className={`toggle-btn ${form.towelTypeId === tt._id ? 'active' : ''}`}
                      onClick={() => handleTowelTypeChange(tt._id)}
                    >
                      {tt.name}
                    </button>
                  ))}
                </div>
              </div>

          {/* Color */}
          <div>
            <label className="form-label">{t('color')} *</label>
            {!form.towelTypeId ? (
              <select className="form-select" disabled>
                <option>Select towel type first</option>
              </select>
            ) : (() => {
              const summary = allWrapSummaries.find(s => s.towelTypeId === form.towelTypeId || s.towelTypeId?._id === form.towelTypeId)
              const availableColors = summary?.colors?.filter(c => c.totalAvailable > 0) || []

              if (availableColors.length === 0) {
                return (
                  <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', color: '#991B1B' }}>
                    ⚠️ No wrap stock available for this towel type. Add wraps in Inventory → Wrap Stock first.
                  </div>
                )
              }

              return (
                <select
                  className="form-select"
                  value={form.colorId}
                  onChange={e => handleColorChange(e.target.value)}
                >
                  <option value="">Select color</option>
                  {availableColors.map(c => (
                    <option key={c.colorId} value={c.colorId}>{c.colorName} ({c.totalAvailable} wraps available)</option>
                  ))}
                </select>
              )
            })()}
          </div>

          {/* Wrap Stock selection — shown when type+color both selected */}
          {form.towelTypeId && form.colorId && (
            <div>
              <label className="form-label">
                Select Wrap from Stock
                {wrapStocks.length > 0 ? ' *' : ''}
              </label>
              {loadingWraps ? (
                <p style={{ fontSize: '13px', color: '#9CA3AF' }}>Loading wraps...</p>
              ) : wrapStocks.length === 0 ? (
                <div style={{
                  background: '#FFF7ED',
                  border: '1px solid #FDE68A',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: '#92400E',
                }}>
                  ⚠️ No wraps in stock for this type &amp; color. Go to Inventory → Wrap Stock to add.
                </div>
              ) : (
                <select
                  className="form-select"
                  value={form.wrapStockId}
                  onChange={e => handleWrapSelect(e.target.value)}
                >
                  <option value="">Select wrap...</option>
                  {wrapStocks.map(w => (
                    <option key={w._id} value={w._id}>
                      {formatWrapLabel(w)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}



          {!isCotton && (
            <div>
              <label className="form-label">Meter (Length) *</label>
              <input 
                className="form-input" 
                type="number" 
                value={form.length} 
                onChange={e => {
                  const val = e.target.value
                  const suggested = calcTargetTowels(val, selectedTT)
                  setForm(f => ({
                    ...f,
                    length: val,
                    targetTowels: suggested || f.targetTowels
                  }))
                }} 
                placeholder="1200" 
              />
            </div>
          )}

          <div>
            <label className="form-label">{t('targetTowels')} *</label>
            <input className="form-input" type="number" value={form.targetTowels} onChange={e => setForm(f => ({ ...f, targetTowels: e.target.value }))} placeholder="5000" />
            {form.length && selectedTT?.name && (
              <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '4px 0 0' }}>
                Auto-calculated from {form.length}m
              </p>
            )}
          </div>

          <div>
            <label className="form-label">{t('assignWorker')} *</label>
            <select className="form-select" value={form.workerId} onChange={e => handleWorkerChange(e.target.value)}>
              <option value="">{t('selectWorker')}</option>
              {workers.map(w => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
          </div>

          {form.workerId && (
            <div>
              <label className="form-label">{t('assignMachine')} *</label>
              <select className="form-select" value={form.machineId} onChange={e => setForm(f => ({ ...f, machineId: e.target.value }))}>
                <option value="">{t('selectMachine')}</option>
                {workerMachines
                  .filter(m => !warps.some(w => w.status === 'active' && w.currentAssignment?.machineNumber === m.machineNumber && w.currentAssignment?.workerId?._id === form.workerId))
                  .map(m => <option key={m._id} value={m._id}>{m.machineNumber}</option>)}
              </select>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', paddingTop: '4px' }}>
            <button className="btn-secondary" onClick={() => setShowNew(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleCreate} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
        )
        })()}
      </BottomSheet>
    </MainLayout>
  )
}

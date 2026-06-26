import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Palette, CreditCard, ChevronRight, Plus } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import { SkeletonList } from '../components/SkeletonLoader'

export default function MasterData() {
  const { t } = useLang()
  const navigate = useNavigate()
  const [beams, setBeams] = useState([])
  const [wrapColors, setWrapColors] = useState([])
  const [coneColors, setConeColors] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddBeam, setShowAddBeam] = useState(false)
  const [showAddWrapColor, setShowAddWrapColor] = useState(false)
  const [showAddConeColor, setShowAddConeColor] = useState(false)
  const [showAddTowelType, setShowAddTowelType] = useState(false)
  const [beamForm, setBeamForm] = useState({ beamNumber: '', notes: '' })
  const [wrapColorForm, setWrapColorForm] = useState({ name: '', colorSubType: 'both' })
  const [coneColorForm, setConeColorForm] = useState({ name: '' })
  const [towelTypeForm, setTowelTypeForm] = useState({ name: '', requiresWarpNumber: false })
  const [saving, setSaving] = useState(false)

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [bRes, wcRes, ccRes, ttRes] = await Promise.all([
        api.get('/beams'),
        api.get('/colors?colorType=warp'),
        api.get('/colors?colorType=cone'),
        api.get('/towel-types'),
      ])
      setBeams(bRes.data.data)
      setWrapColors(wcRes.data.data)
      setConeColors(ccRes.data.data)
      setTowelTypes(ttRes.data.data)
    } catch {
      toast.error(t('error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  const handleAddBeam = async () => {
    if (!beamForm.beamNumber.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/beams', { beamNumber: beamForm.beamNumber.trim(), notes: beamForm.notes })
      toast.success('Beam added!')
      setShowAddBeam(false)
      setBeamForm({ beamNumber: '', notes: '' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleAddWrapColor = async () => {
    if (!wrapColorForm.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/colors', {
        name: wrapColorForm.name.trim(),
        colorType: 'warp',
        colorSubType: wrapColorForm.colorSubType,
      })
      toast.success('Wrap color added!')
      setShowAddWrapColor(false)
      setWrapColorForm({ name: '', colorSubType: 'both' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleAddConeColor = async () => {
    if (!coneColorForm.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/colors', {
        name: coneColorForm.name.trim(),
        colorType: 'cone',
      })
      toast.success('Cone color added!')
      setShowAddConeColor(false)
      setConeColorForm({ name: '' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleAddTowelType = async () => {
    if (!towelTypeForm.name.trim()) return toast.error('Name is required')
    setSaving(true)
    try {
      await api.post('/towel-types', {
        name: towelTypeForm.name.trim(),
        requiresWarpNumber: towelTypeForm.requiresWarpNumber,
      })
      toast.success('Towel type added!')
      setShowAddTowelType(false)
      setTowelTypeForm({ name: '', requiresWarpNumber: false })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleTowelTypeStatusToggle = async (tt) => {
    if (tt.isActive) {
      const ok = window.confirm(`Deactivate ${tt.name}? Existing assignments will not be affected.`)
      if (!ok) return
    }
    try {
      await api.patch(`/towel-types/${tt._id}/status`, { isActive: !tt.isActive })
      toast.success(tt.isActive ? `${tt.name} deactivated` : `${tt.name} activated`)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  const handleBeamStatusToggle = async (beam) => {
    const newStatus = beam.status === 'available' ? 'in-use' : 'available'
    try {
      await api.put(`/beams/${beam._id}`, { status: newStatus })
      toast.success(`Beam ${newStatus}`)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  // Group wrap colors by colorSubType
  const cottonColors = wrapColors.filter(c => c.colorSubType === 'cotton' || c.colorSubType === 'both')
  const catlookColors = wrapColors.filter(c => c.colorSubType === 'catlook' || c.colorSubType === 'both')

  const subTypeLabels = { cotton: 'Cotton', catlook: 'Catlook', both: 'Both' }
  const subTypeColors = { cotton: { bg: '#EFF6FF', text: '#1D4ED8' }, catlook: { bg: '#FDF4FF', text: '#7E22CE' }, both: { bg: '#F1F3F0', text: '#374151' } }

  function renderColorChip(color) {
    const sub = color.colorSubType || 'both'
    const sc = subTypeColors[sub] || subTypeColors.both
    return (
      <div key={color._id} style={{
        background: '#FFFFFF',
        border: '1px solid #E5E7EB',
        borderRadius: '20px',
        padding: '6px 14px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}>
        <span style={{ fontSize: '13px', fontWeight: 500, color: '#374151' }}>{color.name}</span>
      </div>
    )
  }

  function renderConeChip(color) {
    return (
      <div key={color._id} style={{
        background: '#FFFFFF',
        border: '1px solid #E5E7EB',
        borderRadius: '20px',
        padding: '6px 14px',
      }}>
        <span style={{ fontSize: '13px', fontWeight: 500, color: '#374151' }}>{color.name}</span>
      </div>
    )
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
          <div
            className="card"
            style={{ marginBottom: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '12px' }}
            onClick={() => navigate('/payments')}
          >
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#DCFCE7', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <CreditCard size={20} color="#1B4332" />
            </div>
            <span style={{ flex: 1, fontWeight: 500, fontSize: '15px', color: '#1A1A1A' }}>{t('workerPayments')}</span>
            <ChevronRight size={16} color="#9CA3AF" />
          </div>
        </div>

        {/* ─── TOWEL TYPES SECTION ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Towel Types ({towelTypes.length})</p>
            <button
              onClick={() => setShowAddTowelType(true)}
              style={{ background: 'none', border: 'none', color: '#40916C', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} /> Add Type
            </button>
          </div>

          {loading ? <SkeletonList count={2} /> : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {towelTypes.map(tt => (
                <div key={tt._id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '15px', color: '#1A1A1A', margin: '0 0 4px' }}>
                      {tt.name}
                    </p>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '10px', background: tt.requiresWarpNumber ? '#DCFCE7' : '#F3F4F6', color: tt.requiresWarpNumber ? '#15803D' : '#6B7280' }}>
                        {tt.requiresWarpNumber ? 'Needs Beam + Warp' : 'No Beam Required'}
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '10px', background: tt.isActive ? '#DCFCE7' : '#FEE2E2', color: tt.isActive ? '#15803D' : '#DC2626' }}>
                        {tt.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleTowelTypeStatusToggle(tt)}
                    style={{
                      background: 'none',
                      border: `1px solid ${tt.isActive ? '#EF4444' : '#16A34A'}`,
                      borderRadius: '8px',
                      padding: '5px 10px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: tt.isActive ? '#DC2626' : '#15803D',
                      flexShrink: 0,
                      marginLeft: '8px',
                    }}
                  >
                    {tt.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ))}
              {towelTypes.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px' }}>No towel types added yet</p>
              )}
            </div>
          )}
        </div>

        {/* ─── BEAMS SECTION ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">{t('beams')} ({beams.length})</p>
            <button
              onClick={() => setShowAddBeam(true)}
              style={{ background: 'none', border: 'none', color: '#40916C', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} /> {t('addBeam')}
            </button>
          </div>

          {loading ? <SkeletonList count={2} /> : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {beams.map(beam => (
                <div key={beam._id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '15px', color: '#1A1A1A', margin: '0 0 3px' }}>
                      {beam.beamNumber}
                    </p>
                    {beam.notes && <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>{beam.notes}</p>}
                  </div>
                  <button
                    onClick={() => handleBeamStatusToggle(beam)}
                    style={{
                      background: beam.status === 'available' ? '#DCFCE7' : '#FDE8D8',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '6px 12px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: beam.status === 'available' ? '#15803D' : '#C05621',
                    }}
                  >
                    {beam.status === 'available' ? t('available') : t('inUse')}
                  </button>
                </div>
              ))}
              {beams.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px' }}>No beams added yet</p>
              )}
            </div>
          )}
        </div>

        {/* ─── WRAP COLORS SECTION ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Wrap Colors ({wrapColors.length})</p>
            <button
              onClick={() => setShowAddWrapColor(true)}
              style={{ background: 'none', border: 'none', color: '#40916C', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} /> Add Wrap Color
            </button>
          </div>

          {loading ? <SkeletonList count={1} /> : (
            <>
              {/* Cotton sub-group */}
              <div style={{ marginBottom: '14px' }}>
                <p style={{ fontSize: '11px', fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px', margin: '0 0 8px' }}>
                  🪢 Cotton
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {cottonColors.map(renderColorChip)}
                  {cottonColors.length === 0 && (
                    <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No cotton wrap colors yet</p>
                  )}
                </div>
              </div>

              {/* Catlook sub-group */}
              <div>
                <p style={{ fontSize: '11px', fontWeight: 700, color: '#7E22CE', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                  🧶 Catlook
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {catlookColors.map(renderColorChip)}
                  {catlookColors.length === 0 && (
                    <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No catlook wrap colors yet</p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* ─── CONE COLORS SECTION ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Cone Colors ({coneColors.length})</p>
            <button
              onClick={() => setShowAddConeColor(true)}
              style={{ background: 'none', border: 'none', color: '#40916C', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} /> Add Cone Color
            </button>
          </div>

          {loading ? <SkeletonList count={1} /> : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {coneColors.map(renderConeChip)}
              {coneColors.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF' }}>No cone colors added yet</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Towel Type Sheet */}
      <BottomSheet isOpen={showAddTowelType} onClose={() => setShowAddTowelType(false)} title="Add Towel Type">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Type Name * (e.g. Cotton, Catlook, Microfiber)</label>
            <input
              className="form-input"
              value={towelTypeForm.name}
              onChange={e => setTowelTypeForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Cotton"
            />
          </div>
          <div>
            <label className="form-label">Requires Beam &amp; Warp Number?</label>
            <div className="toggle-group">
              {[
                { value: true, label: 'Yes' },
                { value: false, label: 'No' },
              ].map(opt => (
                <button
                  key={String(opt.value)}
                  className={`toggle-btn ${towelTypeForm.requiresWarpNumber === opt.value ? 'active' : ''}`}
                  onClick={() => setTowelTypeForm(f => ({ ...f, requiresWarpNumber: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddTowelType(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddTowelType} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Beam Sheet */}
      <BottomSheet isOpen={showAddBeam} onClose={() => setShowAddBeam(false)} title={t('addBeam')}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">{t('beamNumber')} * (e.g. B-001)</label>
            <input className="form-input" value={beamForm.beamNumber} onChange={e => setBeamForm(f => ({ ...f, beamNumber: e.target.value }))} placeholder="B-001" />
          </div>
          <div>
            <label className="form-label">{t('notes')}</label>
            <input className="form-input" value={beamForm.notes} onChange={e => setBeamForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optional note..." />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddBeam(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddBeam} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Wrap Color Sheet */}
      <BottomSheet isOpen={showAddWrapColor} onClose={() => setShowAddWrapColor(false)} title="Add Wrap Color">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Color Name *</label>
            <input
              className="form-input"
              value={wrapColorForm.name}
              onChange={e => setWrapColorForm(f => ({ ...f, name: e.target.value }))}
              placeholder="White, Red, Yellow..."
            />
          </div>
          <div>
            <label className="form-label">Used For *</label>
            <div className="toggle-group">
              {[
                { value: 'cotton', label: 'Cotton' },
                { value: 'catlook', label: 'Catlook' },
                { value: 'both', label: 'Both' },
              ].map(opt => (
                <button
                  key={opt.value}
                  className={`toggle-btn ${wrapColorForm.colorSubType === opt.value ? 'active' : ''}`}
                  onClick={() => setWrapColorForm(f => ({ ...f, colorSubType: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>
              "Both" = shown under both Cotton and Catlook groups
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddWrapColor(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddWrapColor} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Cone Color Sheet */}
      <BottomSheet isOpen={showAddConeColor} onClose={() => setShowAddConeColor(false)} title="Add Cone Color">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Color Name *</label>
            <input
              className="form-input"
              value={coneColorForm.name}
              onChange={e => setConeColorForm(f => ({ ...f, name: e.target.value }))}
              placeholder="White, Red, Yellow..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddConeColor(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddConeColor} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

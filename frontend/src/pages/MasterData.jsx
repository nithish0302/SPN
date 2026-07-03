import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Palette, CreditCard, ChevronRight, Plus, Pencil, Trash2, LogOut } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import { useAuthStore } from '../store/authStore'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import { SkeletonList } from '../components/SkeletonLoader'

export default function MasterData() {
  const { t, lang } = useLang()
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [beams, setBeams] = useState([])
  const [wrapColors, setWrapColors] = useState([])
  const [coneColors, setConeColors] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [workers, setWorkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // ── Add sheets ──────────────────────────────────────────────────────
  const [showAddBeam, setShowAddBeam] = useState(false)
  const [showAddWrapColor, setShowAddWrapColor] = useState(false)
  const [showAddConeColor, setShowAddConeColor] = useState(false)
  const [showAddTowelType, setShowAddTowelType] = useState(false)

  // ── Edit sheets ──────────────────────────────────────────────────────
  const [showEditBeam, setShowEditBeam] = useState(false)
  const [showEditTowelType, setShowEditTowelType] = useState(false)
  const [showEditWrapColor, setShowEditWrapColor] = useState(false)
  const [showEditConeColor, setShowEditConeColor] = useState(false)

  // ── Currently editing items ──────────────────────────────────────────
  const [editingBeam, setEditingBeam] = useState(null)
  const [editingTowelType, setEditingTowelType] = useState(null)
  const [editingWrapColor, setEditingWrapColor] = useState(null)
  const [editingConeColor, setEditingConeColor] = useState(null)
  const [editingWorker, setEditingWorker] = useState(null)
  const [showEditWorkerRate, setShowEditWorkerRate] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  // ── Forms ────────────────────────────────────────────────────────────
  const [beamForm, setBeamForm] = useState({ beamNumber: '', notes: '' })
  const [wrapColorForm, setWrapColorForm] = useState({ name: '', colorSubType: 'both' })
  const [coneColorForm, setConeColorForm] = useState({ name: '' })
  const [towelTypeForm, setTowelTypeForm] = useState({ 
    name: '', requiresWarpNumber: false, usesTwoConColors: false, coneColorGramsPerTowel: '', secondaryConeColorName: 'White', secondaryConeGramsPerTowel: '', meterPerTowel: '' 
  })

  // Edit forms
  const [editBeamForm, setEditBeamForm] = useState({ beamNumber: '' })
  const [editTowelTypeForm, setEditTowelTypeForm] = useState({ 
    name: '', requiresWarpNumber: false, usesTwoConColors: false, coneColorGramsPerTowel: '', secondaryConeColorName: 'White', secondaryConeGramsPerTowel: '', meterPerTowel: '' 
  })
  const [editWrapColorForm, setEditWrapColorForm] = useState({ name: '', colorSubType: 'both' })
  const [editConeColorForm, setEditConeColorForm] = useState({ name: '' })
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
      } catch (e) {
        map[w._id] = {}
      }
    }))
    setWorkerRatesMap(map)
  }

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [bRes, wcRes, ccRes, wRes] = await Promise.all([
        api.get('/beams'),
        api.get('/colors?colorType=warp'),
        api.get('/colors?colorType=cone'),
        api.get('/workers?isActive=true'),
      ])
      setBeams(bRes.data.data)
      setWrapColors(wcRes.data.data)
      setConeColors(ccRes.data.data)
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
      const types = res.data.data
      setTowelTypes(Array.isArray(types) ? types : [])
    } catch {
      console.error('Failed to fetch towel types')
    }
  }

  useEffect(() => { 
    fetchAll()
    fetchTowelTypes()
  }, [])

  // ── ADD handlers ─────────────────────────────────────────────────────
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
    } finally { setSaving(false) }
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
    } finally { setSaving(false) }
  }

  const handleAddConeColor = async () => {
    if (!coneColorForm.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/colors', { name: coneColorForm.name.trim(), colorType: 'cone' })
      toast.success('Cone color added!')
      setShowAddConeColor(false)
      setConeColorForm({ name: '' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const handleAddTowelType = async () => {
    if (!towelTypeForm.name.trim()) return toast.error('Name is required')
    if (!towelTypeForm.meterPerTowel) return toast.error('Meter per Towel is required')
    if (!towelTypeForm.coneColorGramsPerTowel) return toast.error('Primary Cone Grams is required')
    if (towelTypeForm.usesTwoConColors && (!towelTypeForm.secondaryConeColorName || !towelTypeForm.secondaryConeGramsPerTowel)) {
      return toast.error('Secondary Cone fields are required if using two colors')
    }

    setSaving(true)
    try {
      await api.post('/towel-types', {
        name: towelTypeForm.name.trim(),
        requiresWarpNumber: towelTypeForm.requiresWarpNumber,
        usesTwoConColors: towelTypeForm.usesTwoConColors,
        coneColorGramsPerTowel: Number(towelTypeForm.coneColorGramsPerTowel),
        secondaryConeColorName: towelTypeForm.usesTwoConColors ? towelTypeForm.secondaryConeColorName.trim() : null,
        secondaryConeGramsPerTowel: towelTypeForm.usesTwoConColors ? Number(towelTypeForm.secondaryConeGramsPerTowel) : null,
        meterPerTowel: Number(towelTypeForm.meterPerTowel),
      })
      toast.success('Towel type added!')
      setShowAddTowelType(false)
      setTowelTypeForm({ name: '', requiresWarpNumber: false, usesTwoConColors: false, coneColorGramsPerTowel: '', secondaryConeColorName: 'White', secondaryConeGramsPerTowel: '', meterPerTowel: '' })
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  // ── EDIT handlers ────────────────────────────────────────────────────
  const openEditBeam = (beam) => {
    setEditingBeam(beam)
    setEditBeamForm({ beamNumber: beam.beamNumber })
    setShowEditBeam(true)
  }

  const handleEditBeam = async () => {
    if (!editBeamForm.beamNumber.trim() || !editingBeam) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.put(`/beams/${editingBeam._id}`, { beamNumber: editBeamForm.beamNumber.trim() })
      toast.success('Beam updated!')
      setShowEditBeam(false)
      setEditingBeam(null)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const openEditTowelType = (tt) => {
    setEditingTowelType(tt)
    setEditTowelTypeForm({ 
      name: tt.name, 
      requiresWarpNumber: tt.requiresWarpNumber,
      usesTwoConColors: tt.usesTwoConColors ?? false,
      coneColorGramsPerTowel: tt.coneColorGramsPerTowel ?? '',
      secondaryConeColorName: tt.secondaryConeColorName ?? 'White',
      secondaryConeGramsPerTowel: tt.secondaryConeGramsPerTowel ?? '',
      meterPerTowel: tt.meterPerTowel ?? ''
    })
    setShowEditTowelType(true)
  }

  const handleEditTowelType = async () => {
    if (!editTowelTypeForm.name.trim() || !editingTowelType) return toast.error(t('required'))
    if (!editTowelTypeForm.meterPerTowel) return toast.error('Meter per Towel is required')
    if (!editTowelTypeForm.coneColorGramsPerTowel) return toast.error('Primary Cone Grams is required')
    if (editTowelTypeForm.usesTwoConColors && (!editTowelTypeForm.secondaryConeColorName || !editTowelTypeForm.secondaryConeGramsPerTowel)) {
      return toast.error('Secondary Cone fields are required if using two colors')
    }

    setSaving(true)
    try {
      await api.patch(`/towel-types/${editingTowelType._id}`, {
        name: editTowelTypeForm.name.trim(),
        requiresWarpNumber: editTowelTypeForm.requiresWarpNumber,
        usesTwoConColors: editTowelTypeForm.usesTwoConColors,
        coneColorGramsPerTowel: Number(editTowelTypeForm.coneColorGramsPerTowel),
        secondaryConeColorName: editTowelTypeForm.usesTwoConColors ? editTowelTypeForm.secondaryConeColorName.trim() : null,
        secondaryConeGramsPerTowel: editTowelTypeForm.usesTwoConColors ? Number(editTowelTypeForm.secondaryConeGramsPerTowel) : null,
        meterPerTowel: Number(editTowelTypeForm.meterPerTowel),
      })
      toast.success('Towel type updated!')
      setShowEditTowelType(false)
      setEditingTowelType(null)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const openEditWrapColor = (color) => {
    setEditingWrapColor(color)
    setEditWrapColorForm({ name: color.name, colorSubType: color.colorSubType || 'both' })
    setShowEditWrapColor(true)
  }

  const handleEditWrapColor = async () => {
    if (!editWrapColorForm.name.trim() || !editingWrapColor) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.patch(`/colors/${editingWrapColor._id}`, {
        name: editWrapColorForm.name.trim(),
        colorSubType: editWrapColorForm.colorSubType,
      })
      toast.success('Color updated!')
      setShowEditWrapColor(false)
      setEditingWrapColor(null)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const openEditConeColor = (color) => {
    setEditingConeColor(color)
    setEditConeColorForm({ name: color.name })
    setShowEditConeColor(true)
  }

  const handleEditConeColor = async () => {
    if (!editConeColorForm.name.trim() || !editingConeColor) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.patch(`/colors/${editingConeColor._id}`, { name: editConeColorForm.name.trim() })
      toast.success('Color updated!')
      setShowEditConeColor(false)
      setEditingConeColor(null)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const openEditWorkerRate = async (worker) => {
    setEditingWorker(worker)
    
    // Ensure towelTypes is loaded
    let currentTypes = towelTypes
    if (currentTypes.length === 0) {
      try {
        const res = await api.get('/towel-types')
        currentTypes = Array.isArray(res.data.data) ? res.data.data : []
        setTowelTypes(currentTypes)
      } catch (e) {}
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
    } catch (e) {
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
          effectiveFrom: new Date().toISOString().split('T')[0]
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

  // ── DELETE handlers ──────────────────────────────────────────────────
  const handleDeleteTowelType = async (tt) => {
    const ok = window.confirm(`Delete "${tt.name}" permanently? This cannot be undone.`)
    if (!ok) return
    try {
      await api.delete(`/towel-types/${tt._id}`)
      toast.success(`${tt.name} deleted`)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  const handleDeleteBeam = async (beam) => {
    if (beam.status === 'in-use') {
      toast.error('Cannot delete beam that is currently in use.')
      return
    }
    const ok = window.confirm(`Delete beam ${beam.beamNumber} permanently?`)
    if (!ok) return
    try {
      await api.delete(`/beams/${beam._id}`)
      toast.success(`Beam ${beam.beamNumber} deleted`)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  const handleDeleteColor = async (color) => {
    const ok = window.confirm(`Delete color "${color.name}" permanently?`)
    if (!ok) return
    try {
      await api.delete(`/colors/${color._id}`)
      toast.success(`${color.name} deleted`)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    }
  }

  // ── STATUS toggles ───────────────────────────────────────────────────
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

  // ── Helpers ──────────────────────────────────────────────────────────
  const cottonColors  = wrapColors.filter(c => c.colorSubType === 'cotton' || c.colorSubType === 'both')
  const catlookColors = wrapColors.filter(c => c.colorSubType === 'catlook' || c.colorSubType === 'both')

  // ── Shared item-row action buttons ───────────────────────────────────
  const ItemActions = ({ onEdit, onDelete, deleteDisabled = false }) => (
    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
      <button
        onClick={onEdit}
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#6B7280', borderRadius: '6px' }}
        title="Edit"
      >
        <Pencil size={14} />
      </button>
      {!deleteDisabled && (
        <button
          onClick={onDelete}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#EF4444', borderRadius: '6px' }}
          title="Delete"
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  )

  // Color chip with edit/delete
  const ColorChip = ({ color, onEdit, onDelete }) => (
    <div style={{
      background: '#FFFFFF',
      border: '1px solid #E5E7EB',
      borderRadius: '20px',
      padding: '4px 6px 4px 14px',
      display: 'flex',
      alignItems: 'center',
      gap: '4px',
    }}>
      <span style={{ fontSize: '13px', fontWeight: 500, color: '#374151' }}>{color.name}</span>
      <button onClick={onEdit} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: '#9CA3AF' }} title="Edit">
        <Pencil size={11} />
      </button>
      <button onClick={onDelete} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px 4px', color: '#EF4444' }} title="Delete">
        <Trash2 size={11} />
      </button>
    </div>
  )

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

        {/* ─── WORKER RATES ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Worker Rates ({workers.length})</p>
          </div>
          {loading ? <SkeletonList count={2} /> : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>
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

        {/* ─── TOWEL TYPES ─── */}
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
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0, marginLeft: '8px' }}>
                    <button
                      onClick={() => openEditTowelType(tt)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#6B7280', borderRadius: '6px' }}
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteTowelType(tt)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#EF4444', borderRadius: '6px' }}
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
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
                      }}
                    >
                      {tt.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
              {towelTypes.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px' }}>No towel types added yet</p>
              )}
            </div>
          )}
        </div>

        {/* ─── BEAMS ─── */}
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
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0 }}>
                    <button
                      onClick={() => openEditBeam(beam)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#6B7280', borderRadius: '6px' }}
                      title="Edit beam number"
                    >
                      <Pencil size={14} />
                    </button>
                    {beam.status === 'available' && (
                      <button
                        onClick={() => handleDeleteBeam(beam)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#EF4444', borderRadius: '6px' }}
                        title="Delete beam"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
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
                </div>
              ))}
              {beams.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px' }}>No beams added yet</p>
              )}
            </div>
          )}
        </div>

        {/* ─── WRAP COLORS ─── */}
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
                <p style={{ fontSize: '11px', fontWeight: 700, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                  🪢 Cotton
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {cottonColors.map(c => (
                    <ColorChip key={c._id} color={c} onEdit={() => openEditWrapColor(c)} onDelete={() => handleDeleteColor(c)} />
                  ))}
                  {cottonColors.length === 0 && <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No cotton wrap colors yet</p>}
                </div>
              </div>

              {/* Catlook sub-group */}
              <div>
                <p style={{ fontSize: '11px', fontWeight: 700, color: '#7E22CE', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 8px' }}>
                  🧶 Catlook
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {catlookColors.map(c => (
                    <ColorChip key={c._id} color={c} onEdit={() => openEditWrapColor(c)} onDelete={() => handleDeleteColor(c)} />
                  ))}
                  {catlookColors.length === 0 && <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No catlook wrap colors yet</p>}
                </div>
              </div>
            </>
          )}
        </div>

        {/* ─── CONE COLORS ─── */}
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
              {coneColors.map(c => (
                <ColorChip key={c._id} color={c} onEdit={() => openEditConeColor(c)} onDelete={() => handleDeleteColor(c)} />
              ))}
              {coneColors.length === 0 && <p style={{ fontSize: '13px', color: '#9CA3AF' }}>No cone colors added yet</p>}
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

      {/* ══════════════════════════════════════════════════════════════════
          ADD SHEETS
      ══════════════════════════════════════════════════════════════════ */}

      {/* Add Towel Type */}
      <BottomSheet isOpen={showAddTowelType} onClose={() => setShowAddTowelType(false)} title="Add Towel Type">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Type Name * (e.g. Cotton, Catlook)</label>
            <input
              className="form-input"
              value={towelTypeForm.name}
              onChange={e => {
                const name = e.target.value;
                setTowelTypeForm(f => {
                  let updates = { name };
                  if (name.toLowerCase() === 'cotton') {
                    updates.meterPerTowel = 1.74;
                    updates.usesTwoConColors = true;
                    updates.coneColorGramsPerTowel = 30;
                    updates.secondaryConeColorName = 'White';
                    updates.secondaryConeGramsPerTowel = 35;
                  } else if (name.toLowerCase() === 'catlook' || name.toLowerCase() === 'cotlook') {
                    updates.meterPerTowel = 1.60;
                    updates.usesTwoConColors = false;
                    updates.coneColorGramsPerTowel = 65;
                  }
                  return { ...f, ...updates };
                });
              }}
              placeholder="Cotton"
            />
          </div>
          <div>
            <label className="form-label">Requires Beam &amp; Warp Number?</label>
            <div className="toggle-group">
              {[{ value: true, label: 'Yes' }, { value: false, label: 'No' }].map(opt => (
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

          <div>
            <label className="form-label">Meter per Towel *</label>
            <input className="form-input" type="number" step="0.01" value={towelTypeForm.meterPerTowel} onChange={e => setTowelTypeForm(f => ({ ...f, meterPerTowel: e.target.value }))} />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Wrap meters consumed per towel</p>
          </div>

          <div>
            <label className="form-label">Uses Two Cone Colors?</label>
            <div className="toggle-group">
              <button className={`toggle-btn ${towelTypeForm.usesTwoConColors === false ? 'active' : ''}`} onClick={() => setTowelTypeForm(f => ({ ...f, usesTwoConColors: false }))}>No - Single Color</button>
              <button className={`toggle-btn ${towelTypeForm.usesTwoConColors === true ? 'active' : ''}`} onClick={() => setTowelTypeForm(f => ({ ...f, usesTwoConColors: true }))}>Yes - Two Colors</button>
            </div>
          </div>

          <div>
            <label className="form-label">Primary Cone (grams per towel) *</label>
            <input className="form-input" type="number" step="0.1" value={towelTypeForm.coneColorGramsPerTowel} onChange={e => setTowelTypeForm(f => ({ ...f, coneColorGramsPerTowel: e.target.value }))} />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Grams of wrap color cone per towel</p>
          </div>

          {towelTypeForm.usesTwoConColors && (
            <>
              <div>
                <label className="form-label">Secondary Cone Color Name *</label>
                <input className="form-input" value={towelTypeForm.secondaryConeColorName} onChange={e => setTowelTypeForm(f => ({ ...f, secondaryConeColorName: e.target.value }))} placeholder="White" />
                <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Name of the second cone color (e.g. White, Black, Grey)</p>
              </div>
              <div>
                <label className="form-label">Secondary Cone (grams per towel) *</label>
                <input className="form-input" type="number" step="0.1" value={towelTypeForm.secondaryConeGramsPerTowel} onChange={e => setTowelTypeForm(f => ({ ...f, secondaryConeGramsPerTowel: e.target.value }))} />
                <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Grams of secondary cone per towel</p>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddTowelType(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddTowelType} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Beam */}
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

      {/* Add Wrap Color */}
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
              {[{ value: 'cotton', label: 'Cotton' }, { value: 'catlook', label: 'Catlook' }, { value: 'both', label: 'Both' }].map(opt => (
                <button
                  key={opt.value}
                  className={`toggle-btn ${wrapColorForm.colorSubType === opt.value ? 'active' : ''}`}
                  onClick={() => setWrapColorForm(f => ({ ...f, colorSubType: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>"Both" = shown under both Cotton and Catlook groups</p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddWrapColor(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddWrapColor} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Add Cone Color */}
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

      {/* ══════════════════════════════════════════════════════════════════
          EDIT SHEETS
      ══════════════════════════════════════════════════════════════════ */}

      {/* Edit Towel Type */}
      <BottomSheet isOpen={showEditTowelType} onClose={() => { setShowEditTowelType(false); setEditingTowelType(null) }} title="Edit Towel Type">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Type Name *</label>
            <input
              className="form-input"
              value={editTowelTypeForm.name}
              onChange={e => setEditTowelTypeForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Cotton"
            />
          </div>
          <div>
            <label className="form-label">Requires Beam &amp; Warp Number?</label>
            <div className="toggle-group">
              {[{ value: true, label: 'Yes' }, { value: false, label: 'No' }].map(opt => (
                <button
                  key={String(opt.value)}
                  className={`toggle-btn ${editTowelTypeForm.requiresWarpNumber === opt.value ? 'active' : ''}`}
                  onClick={() => setEditTowelTypeForm(f => ({ ...f, requiresWarpNumber: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label">Meter per Towel *</label>
            <input className="form-input" type="number" step="0.01" value={editTowelTypeForm.meterPerTowel} onChange={e => setEditTowelTypeForm(f => ({ ...f, meterPerTowel: e.target.value }))} />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Wrap meters consumed per towel</p>
          </div>

          <div>
            <label className="form-label">Uses Two Cone Colors?</label>
            <div className="toggle-group">
              <button className={`toggle-btn ${editTowelTypeForm.usesTwoConColors === false ? 'active' : ''}`} onClick={() => setEditTowelTypeForm(f => ({ ...f, usesTwoConColors: false }))}>No - Single Color</button>
              <button className={`toggle-btn ${editTowelTypeForm.usesTwoConColors === true ? 'active' : ''}`} onClick={() => setEditTowelTypeForm(f => ({ ...f, usesTwoConColors: true }))}>Yes - Two Colors</button>
            </div>
          </div>

          <div>
            <label className="form-label">Primary Cone (grams per towel) *</label>
            <input className="form-input" type="number" step="0.1" value={editTowelTypeForm.coneColorGramsPerTowel} onChange={e => setEditTowelTypeForm(f => ({ ...f, coneColorGramsPerTowel: e.target.value }))} />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Grams of wrap color cone per towel</p>
          </div>

          {editTowelTypeForm.usesTwoConColors && (
            <>
              <div>
                <label className="form-label">Secondary Cone Color Name *</label>
                <input className="form-input" value={editTowelTypeForm.secondaryConeColorName} onChange={e => setEditTowelTypeForm(f => ({ ...f, secondaryConeColorName: e.target.value }))} placeholder="White" />
                <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Name of the second cone color (e.g. White, Black, Grey)</p>
              </div>
              <div>
                <label className="form-label">Secondary Cone (grams per towel) *</label>
                <input className="form-input" type="number" step="0.1" value={editTowelTypeForm.secondaryConeGramsPerTowel} onChange={e => setEditTowelTypeForm(f => ({ ...f, secondaryConeGramsPerTowel: e.target.value }))} />
                <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>Grams of secondary cone per towel</p>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditTowelType(false); setEditingTowelType(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditTowelType} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Beam */}
      <BottomSheet isOpen={showEditBeam} onClose={() => { setShowEditBeam(false); setEditingBeam(null) }} title="Edit Beam">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Beam Number *</label>
            <input
              className="form-input"
              value={editBeamForm.beamNumber}
              onChange={e => setEditBeamForm(f => ({ ...f, beamNumber: e.target.value }))}
              placeholder="BM-001"
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditBeam(false); setEditingBeam(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditBeam} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Wrap Color */}
      <BottomSheet isOpen={showEditWrapColor} onClose={() => { setShowEditWrapColor(false); setEditingWrapColor(null) }} title="Edit Wrap Color">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Color Name *</label>
            <input
              className="form-input"
              value={editWrapColorForm.name}
              onChange={e => setEditWrapColorForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">Used For *</label>
            <div className="toggle-group">
              {[{ value: 'cotton', label: 'Cotton' }, { value: 'catlook', label: 'Catlook' }, { value: 'both', label: 'Both' }].map(opt => (
                <button
                  key={opt.value}
                  className={`toggle-btn ${editWrapColorForm.colorSubType === opt.value ? 'active' : ''}`}
                  onClick={() => setEditWrapColorForm(f => ({ ...f, colorSubType: opt.value }))}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditWrapColor(false); setEditingWrapColor(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditWrapColor} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Cone Color */}
      <BottomSheet isOpen={showEditConeColor} onClose={() => { setShowEditConeColor(false); setEditingConeColor(null) }} title="Edit Cone Color">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Color Name *</label>
            <input
              className="form-input"
              value={editConeColorForm.name}
              onChange={e => setEditConeColorForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => { setShowEditConeColor(false); setEditingConeColor(null) }}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditConeColor} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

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
                Add in Towel Types section above.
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

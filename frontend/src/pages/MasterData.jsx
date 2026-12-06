import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Palette, CreditCard, ChevronRight, Plus, Pencil, Trash2, LogOut, FileText } from 'lucide-react'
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
  const [workers, setWorkers] = useState([])
  const [customers, setCustomers] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // ── Add sheets ──────────────────────────────────────────────────────
  const [showAddBeam, setShowAddBeam] = useState(false)
  const [showAddWrapColor, setShowAddWrapColor] = useState(false)
  const [showAddConeColor, setShowAddConeColor] = useState(false)
  const [showAddTowelType, setShowAddTowelType] = useState(false)
  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [showEditSettings, setShowEditSettings] = useState(false)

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
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [showEditCustomer, setShowEditCustomer] = useState(false)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  // ── Forms ────────────────────────────────────────────────────────────
  const [beamForm, setBeamForm] = useState({ beamNumber: '', notes: '' })
  const [wrapColorForm, setWrapColorForm] = useState({ name: '', colorSubType: 'both' })
  const [coneColorForm, setConeColorForm] = useState({ name: '' })
  const [towelTypeForm, setTowelTypeForm] = useState({ 
    name: '', requiresWarpNumber: false, usesTwoConColors: false, coneColorGramsPerTowel: '', secondaryConeColorName: 'White', secondaryConeGramsPerTowel: '', meterPerTowel: '' 
  })
  const [customerForm, setCustomerForm] = useState({ name: '', phone: '', address: '', gstNumber: '', rates: [], shipToName: '', shipToAddress: '', state: 'Tamil Nadu', stateCode: '33', pincode: '' })
  const [settingsForm, setSettingsForm] = useState({
    companyName: 'S.P.N TEX', address: '', gstin: '', state: 'Tamil Nadu', stateCode: '33', phone: '', email: '',
    bankName: '', bankAccountHolder: 'SPN TEX', bankAccountNo: '', bankIfsc: '', bankBranch: '',
    declaration: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct'
  })

  // Edit forms
  const [editBeamForm, setEditBeamForm] = useState({ beamNumber: '' })
  const [editTowelTypeForm, setEditTowelTypeForm] = useState({ 
    name: '', requiresWarpNumber: false, usesTwoConColors: false, coneColorGramsPerTowel: '', secondaryConeColorName: 'White', secondaryConeGramsPerTowel: '', meterPerTowel: '' 
  })
  const [editCustomerForm, setEditCustomerForm] = useState({ name: '', phone: '', address: '', gstNumber: '', rates: [], shipToName: '', shipToAddress: '', state: 'Tamil Nadu', stateCode: '33', pincode: '' })
  const [editWrapColorForm, setEditWrapColorForm] = useState({ name: '', colorSubType: 'both' })
  const [editConeColorForm, setEditConeColorForm] = useState({ name: '' })


  const fetchAll = async () => {
    try {
      setLoading(true)
      const [bRes, wcRes, ccRes, wRes, custRes, setRes] = await Promise.all([
        api.get('/beams'),
        api.get('/colors?colorType=warp'),
        api.get('/colors?colorType=cone'),
        api.get('/workers?isActive=true'),
        api.get('/customers'),
        api.get('/settings')
      ])
      setBeams(bRes.data.data)
      setWrapColors(wcRes.data.data)
      setConeColors(ccRes.data.data)
      setWorkers(wRes.data.data)
      setCustomers(custRes.data.data)
      setSettings(setRes.data.data)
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

  const openEditSettings = () => {
    if (settings) {
      setSettingsForm({
        companyName: settings.companyName || 'S.P.N TEX',
        address: settings.address || '',
        gstin: settings.gstin || '',
        state: settings.state || 'Tamil Nadu',
        stateCode: settings.stateCode || '33',
        phone: settings.phone || '',
        email: settings.email || '',
        bankName: settings.bankName || '',
        bankAccountHolder: settings.bankAccountHolder || 'SPN TEX',
        bankAccountNo: settings.bankAccountNo || '',
        bankIfsc: settings.bankIfsc || '',
        bankBranch: settings.bankBranch || '',
        declaration: settings.declaration || 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct',
      })
    }
    setShowEditSettings(true)
  }

  const handleUpdateSettings = async () => {
    setSaving(true)
    try {
      await api.put('/settings', settingsForm)
      toast.success('Company settings updated!')
      setShowEditSettings(false)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const handleAddCustomer = async () => {
    if (!customerForm.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.post('/customers', customerForm)
      toast.success('Customer added!')
      setShowAddCustomer(false)
      setCustomerForm({ name: '', phone: '', address: '', gstNumber: '', rates: [], shipToAddress: '', state: 'Tamil Nadu', stateCode: '33', pincode: '' })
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

  const openEditCustomer = (c) => {
    setEditingCustomer(c)
    setEditCustomerForm({ 
      name: c.name, 
      phone: c.phone || '', 
      address: c.address || '', 
      gstNumber: c.gstNumber || '', 
      rates: c.rates || [],
      shipToName: c.shipToName || '',
      shipToAddress: c.shipToAddress || '',
      state: c.state || 'Tamil Nadu',
      stateCode: c.stateCode || '33',
      pincode: c.pincode || ''
    })
    setShowEditCustomer(true)
  }

  const handleEditCustomer = async () => {
    if (!editCustomerForm.name.trim()) return toast.error(t('required'))
    setSaving(true)
    try {
      await api.patch(`/customers/${editingCustomer._id}`, editCustomerForm)
      toast.success('Customer updated!')
      setShowEditCustomer(false)
      fetchAll()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally { setSaving(false) }
  }

  const handleRateChange = (isEdit, towelTypeName, value) => {
    const setter = isEdit ? setEditCustomerForm : setCustomerForm
    setter(f => {
      const newRates = [...(f.rates || [])]
      const idx = newRates.findIndex(r => r.towelTypeName === towelTypeName)
      if (idx >= 0) {
        newRates[idx].ratePerTowel = value === '' ? '' : Number(value)
      } else if (value !== '') {
        newRates.push({ towelTypeName, ratePerTowel: Number(value) })
      }
      return { ...f, rates: newRates }
    })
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

  const handleDeleteCustomer = async (c) => {
    const ok = window.confirm(`Delete ${c.name}? This cannot be undone.`)
    if (!ok) return
    try {
      await api.delete(`/customers/${c._id}`)
      toast.success('Customer deleted')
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

  const handleCustomerStatusToggle = async (c) => {
    if (c.isActive) {
      const ok = window.confirm(`Deactivate ${c.name}?`)
      if (!ok) return
    }
    try {
      await api.patch(`/customers/${c._id}/status`, { isActive: !c.isActive })
      toast.success(c.isActive ? `${c.name} deactivated` : `${c.name} activated`)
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
    <MainLayout showBack={true} onBack={() => navigate('/more')}>
      <div className="page-content">
        <h1 style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 700, fontSize: '20px', color: '#1A1A1A', marginBottom: '20px', marginTop: '4px' }}>
          Master Data
        </h1>



        {/* ─── COMPANY SETTINGS ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Company Settings</p>
          </div>
          
          <div className="card" style={{ position: 'relative' }}>
            <button
              onClick={openEditSettings}
              style={{ position: 'absolute', top: '16px', right: '16px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
            >
              <Pencil size={14} /> Edit
            </button>
            
            {settings ? (
              <div style={{ fontSize: '14px', color: '#4B5563', paddingRight: '70px' }}>
                <h3 style={{ margin: '0 0 8px', fontSize: '18px', color: '#111827' }}>{settings.companyName || 'S.P.N TEX'}</h3>
                {settings.address && <p style={{ margin: '0 0 4px' }}>{settings.address}</p>}
                {settings.gstin && <p style={{ margin: '0 0 4px' }}>GSTIN: {settings.gstin}</p>}
                {(settings.phone || settings.email) && (
                  <p style={{ margin: '0 0 16px' }}>
                    {settings.phone && `Phone: ${settings.phone}`}
                    {settings.phone && settings.email && ' | '}
                    {settings.email && `Email: ${settings.email}`}
                  </p>
                )}
                
                <h4 style={{ margin: '0 0 8px', fontSize: '15px', color: '#374151', borderTop: '1px solid #E5E7EB', paddingTop: '12px' }}>Bank Details</h4>
                {settings.bankName && <p style={{ margin: '0 0 4px' }}>Bank: {settings.bankName}</p>}
                {(settings.bankAccountNo || settings.bankAccountHolder) && (
                  <p style={{ margin: '0 0 4px' }}>
                    A/C: {settings.bankAccountNo} {settings.bankIfsc ? `(IFSC: ${settings.bankIfsc})` : ''}
                  </p>
                )}
                {settings.bankBranch && <p style={{ margin: '0 0 4px' }}>Branch: {settings.bankBranch}</p>}
              </div>
            ) : (
              <div style={{ padding: '20px 0', color: '#6B7280', fontSize: '14px' }}>
                Company settings not configured. Click Edit to set up your company details.
              </div>
            )}
          </div>
        </div>

        {/* ─── CUSTOMERS ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Customers ({customers.length})</p>
            <button
              onClick={() => setShowAddCustomer(true)}
              style={{ background: 'none', border: 'none', color: 'var(--color-antique-gold)', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} /> Add Customer
            </button>
          </div>

          {loading ? <SkeletonList count={2} /> : (
            <div style={{ display: 'grid', gap: '8px' }}>
              {customers.map(c => (
                <div key={c._id} className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontFamily: "'Poppins', sans-serif", fontWeight: 600, fontSize: '15px', color: '#1A1A1A', margin: '0 0 4px' }}>
                      {c.name}
                    </p>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '12px', color: '#6B7280', marginBottom: '8px' }}>
                      {c.phone && <span>{c.phone}</span>}
                      {c.phone && c.gstNumber && <span>•</span>}
                      {c.gstNumber && <span>GST: {c.gstNumber}</span>}
                    </div>
                    {/* Rates Display */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '13px' }}>
                      {towelTypes.filter(tt => tt.isActive).map(tt => {
                        const rateObj = (c.rates || []).find(r => r.towelTypeName === tt.name)
                        return (
                          <div key={tt._id} style={{ display: 'flex', gap: '8px' }}>
                            <span style={{ color: '#4B5563', width: '80px' }}>{tt.name}:</span>
                            {rateObj && rateObj.ratePerTowel ? (
                              <span style={{ fontWeight: 500, color: '#111827' }}>₹{Number(rateObj.ratePerTowel).toFixed(2)}</span>
                            ) : (
                              <span style={{ color: '#9CA3AF' }}>Not set</span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexShrink: 0, marginLeft: '8px' }}>
                    <button
                      onClick={() => openEditCustomer(c)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#6B7280', borderRadius: '6px' }}
                      title="Edit"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteCustomer(c)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px 6px', color: '#EF4444', borderRadius: '6px' }}
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                    <button
                      onClick={() => handleCustomerStatusToggle(c)}
                      style={{
                        background: 'none',
                        border: `1px solid ${c.isActive ? '#EF4444' : '#16A34A'}`,
                        borderRadius: '8px',
                        padding: '5px 10px',
                        cursor: 'pointer',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: c.isActive ? '#DC2626' : '#15803D',
                      }}
                    >
                      {c.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
              {customers.length === 0 && (
                <p style={{ fontSize: '13px', color: '#9CA3AF', textAlign: 'center', padding: '16px' }}>No customers yet</p>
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
              style={{ background: 'none', border: 'none', color: 'var(--color-antique-gold)', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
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


        {/* ─── WRAP COLORS ─── */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <p className="section-title">Wrap Colors ({wrapColors.length})</p>
            <button
              onClick={() => setShowAddWrapColor(true)}
              style={{ background: 'none', border: 'none', color: 'var(--color-antique-gold)', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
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
              style={{ background: 'none', border: 'none', color: 'var(--color-antique-gold)', fontSize: '13px', cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}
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

      {/* Add Customer Sheet */}
      <BottomSheet isOpen={showAddCustomer} onClose={() => setShowAddCustomer(false)} title="Add Customer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Name *</label>
            <input className="form-input" value={customerForm.name} onChange={e => setCustomerForm(f => ({ ...f, name: e.target.value }))} placeholder="Company Name" />
          </div>
          <div>
            <label className="form-label">Phone</label>
            <input className="form-input" value={customerForm.phone} onChange={e => setCustomerForm(f => ({ ...f, phone: e.target.value }))} placeholder="+91..." />
          </div>
          <div>
            <label className="form-label">GST Number</label>
            <input className="form-input" value={customerForm.gstNumber} onChange={e => setCustomerForm(f => ({ ...f, gstNumber: e.target.value }))} placeholder="22AAAAA0000A1Z5" />
          </div>
          <div>
            <label className="form-label">Address</label>
            <input className="form-input" value={customerForm.address} onChange={e => setCustomerForm(f => ({ ...f, address: e.target.value }))} placeholder="Full Address" />
          </div>

          <div>
            <label className="form-label">Ship To Name</label>
            <input className="form-input" value={customerForm.shipToName} onChange={e => setCustomerForm(f => ({...f, shipToName: e.target.value}))} placeholder="Leave blank if same as customer name" />
          </div>

          <div>
            <label className="form-label">Ship To Address <span style={{fontSize:'12px',color:'#6B7280',marginLeft:'8px'}}>(leave blank if same as billing)</span></label>
            <textarea className="form-input" rows={3} value={customerForm.shipToAddress} onChange={e => setCustomerForm(f => ({ ...f, shipToAddress: e.target.value }))} placeholder="Only if different from billing address" />
          </div>

          <div style={{display:'flex', gap:'12px'}}>
            <div style={{flex:2}}>
              <label className="form-label">State</label>
              <input className="form-input" value={customerForm.state} onChange={e => setCustomerForm(f => ({...f, state: e.target.value}))} placeholder="Tamil Nadu" />
            </div>
            <div style={{flex:1}}>
              <label className="form-label">State Code</label>
              <input className="form-input" value={customerForm.stateCode} onChange={e => setCustomerForm(f => ({...f, stateCode: e.target.value}))} placeholder="33" />
            </div>
          </div>
          <label className="form-label">Pincode (Optional)</label>
          <input className="form-input" value={customerForm.pincode} onChange={e => setCustomerForm(f => ({...f, pincode: e.target.value}))} placeholder="638311" maxLength={6} />

          <div>
            <label className="form-label" style={{ marginBottom: '8px', display: 'block' }}>Rates per Towel Type (₹)</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {towelTypes.filter(tt => tt.isActive).map(tt => {
                const rateObj = (customerForm.rates || []).find(r => r.towelTypeName === tt.name)
                return (
                  <div key={tt._id} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ width: '100px', fontSize: '14px', color: '#374151' }}>{tt.name}</span>
                    <input
                      type="number"
                      className="form-input"
                      style={{ flex: 1, padding: '6px 12px' }}
                      placeholder="Rate"
                      value={rateObj ? rateObj.ratePerTowel : ''}
                      onChange={e => handleRateChange(false, tt.name, e.target.value)}
                    />
                  </div>
                )
              })}
              {towelTypes.filter(tt => tt.isActive).length === 0 && (
                <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No active towel types available.</p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddCustomer(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddCustomer} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Customer Sheet */}
      <BottomSheet isOpen={showEditCustomer} onClose={() => setShowEditCustomer(false)} title="Edit Customer">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Name *</label>
            <input className="form-input" value={editCustomerForm.name} onChange={e => setEditCustomerForm(f => ({ ...f, name: e.target.value }))} placeholder="Company Name" />
          </div>
          <div>
            <label className="form-label">Phone</label>
            <input className="form-input" value={editCustomerForm.phone} onChange={e => setEditCustomerForm(f => ({ ...f, phone: e.target.value }))} placeholder="+91..." />
          </div>
          <div>
            <label className="form-label">GST Number</label>
            <input className="form-input" value={editCustomerForm.gstNumber} onChange={e => setEditCustomerForm(f => ({ ...f, gstNumber: e.target.value }))} placeholder="22AAAAA0000A1Z5" />
          </div>
          <div>
            <label className="form-label">Address</label>
            <input className="form-input" value={editCustomerForm.address} onChange={e => setEditCustomerForm(f => ({ ...f, address: e.target.value }))} placeholder="Full Address" />
          </div>

          <div>
            <label className="form-label">Ship To Name</label>
            <input className="form-input" value={editCustomerForm.shipToName} onChange={e => setEditCustomerForm(f => ({...f, shipToName: e.target.value}))} placeholder="Leave blank if same as customer name" />
          </div>

          <div>
            <label className="form-label">Ship To Address <span style={{fontSize:'12px',color:'#6B7280',marginLeft:'8px'}}>(leave blank if same as billing)</span></label>
            <textarea className="form-input" rows={3} value={editCustomerForm.shipToAddress} onChange={e => setEditCustomerForm(f => ({ ...f, shipToAddress: e.target.value }))} placeholder="Only if different from billing address" />
          </div>

          <div style={{display:'flex', gap:'12px'}}>
            <div style={{flex:2}}>
              <label className="form-label">State</label>
              <input className="form-input" value={editCustomerForm.state} onChange={e => setEditCustomerForm(f => ({...f, state: e.target.value}))} placeholder="Tamil Nadu" />
            </div>
            <div style={{flex:1}}>
              <label className="form-label">State Code</label>
              <input className="form-input" value={editCustomerForm.stateCode} onChange={e => setEditCustomerForm(f => ({...f, stateCode: e.target.value}))} placeholder="33" />
            </div>
          </div>
          <label className="form-label">Pincode (Optional)</label>
          <input className="form-input" value={editCustomerForm.pincode} onChange={e => setEditCustomerForm(f => ({...f, pincode: e.target.value}))} placeholder="638311" maxLength={6} />

          <div>
            <label className="form-label" style={{ marginBottom: '8px', display: 'block' }}>Rates per Towel Type (₹)</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {towelTypes.filter(tt => tt.isActive).map(tt => {
                const rateObj = (editCustomerForm.rates || []).find(r => r.towelTypeName === tt.name)
                return (
                  <div key={tt._id} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ width: '100px', fontSize: '14px', color: '#374151' }}>{tt.name}</span>
                    <input
                      type="number"
                      className="form-input"
                      style={{ flex: 1, padding: '6px 12px' }}
                      placeholder="Rate"
                      value={rateObj ? rateObj.ratePerTowel : ''}
                      onChange={e => handleRateChange(true, tt.name, e.target.value)}
                    />
                  </div>
                )
              })}
              {towelTypes.filter(tt => tt.isActive).length === 0 && (
                <p style={{ fontSize: '12px', color: '#9CA3AF' }}>No active towel types available.</p>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowEditCustomer(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleEditCustomer} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
      {/* Edit Settings Sheet */}
      <BottomSheet isOpen={showEditSettings} onClose={() => setShowEditSettings(false)} title="Edit Company Settings">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#111827', borderBottom: '1px solid #E5E7EB', paddingBottom: '8px' }}>Company Details</h4>
            <div>
              <label className="form-label">Company Name *</label>
              <input className="form-input" value={settingsForm.companyName} onChange={e => setSettingsForm(f => ({ ...f, companyName: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Address</label>
              <textarea className="form-input" rows={2} value={settingsForm.address} onChange={e => setSettingsForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">GSTIN</label>
              <input className="form-input" value={settingsForm.gstin} onChange={e => setSettingsForm(f => ({ ...f, gstin: e.target.value }))} />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label className="form-label">State</label>
                <input className="form-input" value={settingsForm.state} onChange={e => setSettingsForm(f => ({ ...f, state: e.target.value }))} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="form-label">State Code</label>
                <input className="form-input" value={settingsForm.stateCode} onChange={e => setSettingsForm(f => ({ ...f, stateCode: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="form-label">Phone</label>
              <input className="form-input" value={settingsForm.phone} onChange={e => setSettingsForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Email</label>
              <input className="form-input" value={settingsForm.email} onChange={e => setSettingsForm(f => ({ ...f, email: e.target.value }))} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#111827', borderBottom: '1px solid #E5E7EB', paddingBottom: '8px' }}>Bank Details</h4>
            <div>
              <label className="form-label">Bank Name</label>
              <input className="form-input" value={settingsForm.bankName} onChange={e => setSettingsForm(f => ({ ...f, bankName: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">A/C Holder Name</label>
              <input className="form-input" value={settingsForm.bankAccountHolder} onChange={e => setSettingsForm(f => ({ ...f, bankAccountHolder: e.target.value }))} />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1 }}>
                <label className="form-label">A/C Number</label>
                <input className="form-input" value={settingsForm.bankAccountNo} onChange={e => setSettingsForm(f => ({ ...f, bankAccountNo: e.target.value }))} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="form-label">IFSC Code</label>
                <input className="form-input" value={settingsForm.bankIfsc} onChange={e => setSettingsForm(f => ({ ...f, bankIfsc: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="form-label">Branch</label>
              <input className="form-input" value={settingsForm.bankBranch} onChange={e => setSettingsForm(f => ({ ...f, bankBranch: e.target.value }))} />
            </div>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', color: '#111827', borderBottom: '1px solid #E5E7EB', paddingBottom: '8px' }}>Declaration</h4>
            <div>
              <textarea className="form-input" rows={3} value={settingsForm.declaration} onChange={e => setSettingsForm(f => ({ ...f, declaration: e.target.value }))} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowEditSettings(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleUpdateSettings} disabled={saving}>{saving ? t('loading') : t('save')}</button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )
}

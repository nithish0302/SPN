import React, { useState, useEffect } from 'react'
import { AlertTriangle, Plus, TrendingDown, TrendingUp } from 'lucide-react'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'

export default function ConeStock() {
  const { t } = useLang()
  const [stocks, setStocks] = useState([])
  const [workers, setWorkers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showIssue, setShowIssue] = useState(false)
  const [showReceive, setShowReceive] = useState(false)
  const [showAddNew, setShowAddNew] = useState(false)
  const [selectedColor, setSelectedColor] = useState(null)
  const [coneColors, setConeColors] = useState([])
  // Issue form: backend expects workerId + netWeight
  const [issueForm, setIssueForm] = useState({ workerId: '', netWeight: '', override: false, overrideReason: '' })
  // Receive form: backend expects grossWeight + cardboardWeight
  const [receiveForm, setReceiveForm] = useState({ grossWeight: '', cardboardWeight: '' })
  // Add new cone stock form
  const [addNewForm, setAddNewForm] = useState({ colorId: '', grossWeight: '', cardboardWeight: '' })
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState(null)

  const LOW_STOCK = 10

  const fetchStocks = () => {
    api.get('/cone-stocks')
      .then(res => setStocks(res.data.data || []))
      .catch(() => toast.error(t('error')))
      .finally(() => setLoading(false))
  }

  const fetchWorkers = () => {
    api.get('/workers?isActive=true')
      .then(res => setWorkers(res.data.data || []))
      .catch(() => {})
  }

  useEffect(() => {
    fetchStocks()
    fetchWorkers()
  }, [])

  const openIssue = (stock) => {
    setSelectedColor(stock)
    setIssueForm({ workerId: '', netWeight: '', override: false, overrideReason: '' })
    setShowIssue(true)
  }

  const openReceive = (stock) => {
    setSelectedColor(stock)
    setReceiveForm({ grossWeight: '', cardboardWeight: '' })
    setShowReceive(true)
  }

  const openAddNew = async () => {
    setAddNewForm({ colorId: '', grossWeight: '', cardboardWeight: '' })
    try {
      const res = await api.get('/colors?colorType=cone')
      setConeColors(res.data.data || [])
    } catch {
      toast.error('Could not load cone colors')
    }
    setShowAddNew(true)
  }

  // Issue: POST /cone-stocks/:colorId/issue  { workerId, netWeight, override? }
  const handleIssue = async () => {
    if (!issueForm.workerId) return toast.error('Please select a worker')
    if (!issueForm.netWeight || Number(issueForm.netWeight) <= 0) return toast.error('Enter net weight (kg)')
    setSaving(true)
    try {
      const body = {
        workerId: issueForm.workerId,
        netWeight: Number(issueForm.netWeight),
      }
      if (issueForm.override && issueForm.overrideReason) {
        body.override = { reason: issueForm.overrideReason }
      }

      // colorId from populated stock — handle both object and string
      const colorId = typeof selectedColor.colorId === 'object'
        ? selectedColor.colorId._id
        : selectedColor.colorId

      await api.post(`/cone-stocks/${colorId}/issue`, body)
      toast.success('Cones issued successfully!')
      setShowIssue(false)
      fetchStocks()
    } catch (err) {
      const msg = err.response?.data?.message || t('error')
      // If insufficient stock, prompt override
      if (msg.includes('Insufficient') && !issueForm.override) {
        toast.error(msg + ' — Enable override below to proceed.')
        setIssueForm(f => ({ ...f, override: true }))
      } else {
        toast.error(msg)
      }
    } finally {
      setSaving(false)
    }
  }

  // Receive: POST /cone-stocks/:colorId/receipt  { grossWeight, cardboardWeight }
  const handleReceive = async () => {
    if (!receiveForm.grossWeight || Number(receiveForm.grossWeight) <= 0) {
      return toast.error('Enter gross weight (kg)')
    }
    const grossWeight = Number(receiveForm.grossWeight)
    const cardboardWeight = Number(receiveForm.cardboardWeight || 0)
    if (cardboardWeight >= grossWeight) {
      return toast.error('Cardboard weight must be less than gross weight')
    }
    setSaving(true)
    try {
      const colorId = typeof selectedColor.colorId === 'object'
        ? selectedColor.colorId._id
        : selectedColor.colorId

      await api.post(`/cone-stocks/${colorId}/receipt`, {
        grossWeight,
        cardboardWeight,
      })
      toast.success('Cones received! Stock updated.')
      setShowReceive(false)
      fetchStocks()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  // Add new stock for a color with no existing record
  const handleAddNew = async () => {
    if (!addNewForm.colorId) return toast.error('Please select a color')
    if (!addNewForm.grossWeight || Number(addNewForm.grossWeight) <= 0) {
      return toast.error('Enter gross weight (kg)')
    }
    const grossWeight = Number(addNewForm.grossWeight)
    const cardboardWeight = Number(addNewForm.cardboardWeight || 0)
    if (cardboardWeight >= grossWeight) {
      return toast.error('Cardboard weight must be less than gross weight')
    }
    setSaving(true)
    try {
      await api.post(`/cone-stocks/${addNewForm.colorId}/receipt`, {
        grossWeight,
        cardboardWeight,
      })
      toast.success('Cone stock added!')
      setShowAddNew(false)
      setAddNewForm({ colorId: '', grossWeight: '', cardboardWeight: '' })
      fetchStocks()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const addNewNet = Math.max(0, Number(addNewForm.grossWeight || 0) - Number(addNewForm.cardboardWeight || 0))

  const lowStocks = stocks.filter(s => s.netWeightOnHand < LOW_STOCK)
  const normalStocks = stocks.filter(s => s.netWeightOnHand >= LOW_STOCK)

  return (
    <MainLayout showBack title={t('coneStock')}>
      <div className="page-content">
        {/* Add Cone Stock button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
          <button
            className="btn-primary"
            style={{ padding: '8px 16px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={openAddNew}
          >
            <Plus size={15} /> Add Cone Stock
          </button>
        </div>

        {loading ? <SkeletonList count={3} /> : stocks.length === 0 ? (
          <EmptyState icon={TrendingDown} message={t('noData')} subtext="No cone stock recorded yet" />
        ) : (
          <>
            {/* Low Stock Warnings */}
            {lowStocks.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <p className="section-title" style={{ color: '#C05621' }}>⚠️ {t('lowStockWarning')}</p>
                {lowStocks.map(stock => renderCard(stock, true))}
              </div>
            )}

            {/* Normal Stocks */}
            {normalStocks.length > 0 && (
              <div>
                {lowStocks.length > 0 && <p className="section-title">{t('coneStock')}</p>}
                {normalStocks.map(stock => renderCard(stock, false))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ─── Add New Cone Stock Sheet ─────────────────────────────── */}
      <BottomSheet
        isOpen={showAddNew}
        onClose={() => setShowAddNew(false)}
        title="Add Cone Stock"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">Color *</label>
            <select
              className="form-select"
              value={addNewForm.colorId}
              onChange={e => setAddNewForm(f => ({ ...f, colorId: e.target.value }))}
            >
              <option value="">Select cone color...</option>
              {coneColors.map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {coneColors.length === 0 && (
              <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '4px 0 0' }}>
                No cone colors found. Add cone colors in Master Data first.
              </p>
            )}
          </div>

          <div>
            <label className="form-label">{t('grossWeight')} (kg) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={addNewForm.grossWeight}
              onChange={e => setAddNewForm(f => ({ ...f, grossWeight: e.target.value }))}
              placeholder="25.0"
            />
          </div>

          <div>
            <label className="form-label">{t('cardboardWeight')} (kg)</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              value={addNewForm.cardboardWeight}
              onChange={e => setAddNewForm(f => ({ ...f, cardboardWeight: e.target.value }))}
              placeholder="1.5"
            />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>
              Net weight added: <strong>{addNewNet.toFixed(2)} kg</strong>
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowAddNew(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleAddNew} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Issue Cones Sheet ───────────────────────────────────── */}
      <BottomSheet
        isOpen={showIssue}
        onClose={() => setShowIssue(false)}
        title={`${t('issueCones')} — ${selectedColor?.colorName}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Current stock info */}
          {selectedColor && (
            <div style={{ background: '#F1F3F0', borderRadius: '10px', padding: '10px 14px' }}>
              <p style={{ fontSize: '12px', color: '#6B7280', margin: '0 0 2px' }}>Current Stock</p>
              <p style={{ fontWeight: 700, fontSize: '20px', color: '#1B4332', margin: 0 }}>
                {selectedColor.netWeightOnHand?.toFixed(2)} kg
              </p>
            </div>
          )}

          <div>
            <label className="form-label">Issue to Worker *</label>
            <select
              className="form-select"
              value={issueForm.workerId}
              onChange={e => setIssueForm(f => ({ ...f, workerId: e.target.value }))}
            >
              <option value="">Select worker...</option>
              {workers.map(w => (
                <option key={w._id} value={w._id}>{w.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label">Net Weight (kg) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={issueForm.netWeight}
              onChange={e => setIssueForm(f => ({ ...f, netWeight: e.target.value }))}
              placeholder="15.5"
            />
            <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '4px 0 0' }}>
              Net weight = Gross weight − Cardboard weight (enter final net)
            </p>
          </div>

          {/* Override toggle — only shown if stock is low */}
          {issueForm.override && (
            <div style={{ background: '#FDE8D8', border: '1px solid #F4A261', borderRadius: '10px', padding: '12px' }}>
              <p style={{ fontSize: '12px', color: '#7C2D12', margin: '0 0 8px', fontWeight: 600 }}>
                ⚠️ Override: Stock will go negative
              </p>
              <label className="form-label">Override Reason *</label>
              <input
                className="form-input"
                value={issueForm.overrideReason}
                onChange={e => setIssueForm(f => ({ ...f, overrideReason: e.target.value }))}
                placeholder="Urgently needed, will restock tomorrow..."
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowIssue(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleIssue} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ─── Receive Cones Sheet ─────────────────────────────────── */}
      <BottomSheet
        isOpen={showReceive}
        onClose={() => setShowReceive(false)}
        title={`${t('receiveCones')} — ${selectedColor?.colorName}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label className="form-label">{t('grossWeight')} (kg) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={receiveForm.grossWeight}
              onChange={e => setReceiveForm(f => ({ ...f, grossWeight: e.target.value }))}
              placeholder="25.0"
            />
          </div>
          <div>
            <label className="form-label">{t('cardboardWeight')} (kg)</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0"
              value={receiveForm.cardboardWeight}
              onChange={e => setReceiveForm(f => ({ ...f, cardboardWeight: e.target.value }))}
              placeholder="1.5"
            />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>
              Net added = {Math.max(0, Number(receiveForm.grossWeight || 0) - Number(receiveForm.cardboardWeight || 0)).toFixed(2)} kg
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="btn-secondary" onClick={() => setShowReceive(false)}>{t('cancel')}</button>
            <button className="btn-primary" onClick={handleReceive} disabled={saving}>
              {saving ? t('loading') : t('save')}
            </button>
          </div>
        </div>
      </BottomSheet>
    </MainLayout>
  )

  function renderCard(stock, isLow) {
    const isExpanded = expandedId === stock._id
    return (
      <div
        key={stock._id}
        className="card"
        style={{ marginBottom: '10px', border: isLow ? '1px solid #F4A261' : undefined }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isLow && <AlertTriangle size={16} color="#C05621" style={{ flexShrink: 0 }} />}
            <span style={{ fontWeight: 600, fontSize: '15px', color: '#1A1A1A' }}>{stock.colorName}</span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{
              fontFamily: "'Poppins', sans-serif",
              fontWeight: 700,
              fontSize: '20px',
              color: isLow ? '#C05621' : '#1B4332',
              margin: 0,
            }}>
              {stock.netWeightOnHand.toFixed(2)}
            </p>
            <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{t('kg')}</p>
          </div>
        </div>

        {/* Stock detail row */}
        <div style={{ display: 'flex', gap: '16px', marginTop: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', color: '#6B7280' }}>
            Total received: {stock.totalNetReceived?.toFixed(2)} kg
          </span>
          <span style={{ fontSize: '11px', color: '#6B7280' }}>
            Total issued: {stock.totalNetIssued?.toFixed(2)} kg
          </span>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
          <button
            className="btn-secondary"
            style={{ flex: 1, padding: '8px', fontSize: '13px' }}
            onClick={() => openReceive(stock)}
          >
            <TrendingUp size={14} /> {t('receiveCones')}
          </button>
          <button
            className="btn-primary"
            style={{ flex: 1, padding: '8px', fontSize: '13px' }}
            onClick={() => openIssue(stock)}
          >
            <TrendingDown size={14} /> {t('issueCones')}
          </button>
        </div>

        {/* Movement history toggle */}
        {stock.movements?.length > 0 && (
          <>
            <button
              style={{
                background: 'none',
                border: 'none',
                color: '#40916C',
                fontSize: '12px',
                cursor: 'pointer',
                marginTop: '8px',
                padding: 0,
                fontWeight: 500,
              }}
              onClick={() => setExpandedId(isExpanded ? null : stock._id)}
            >
              {isExpanded ? '▲' : '▼'} {t('issueHistory')} ({stock.movements.length})
            </button>
            {isExpanded && (
              <div style={{ marginTop: '8px', borderTop: '1px solid #F3F4F6', paddingTop: '8px' }}>
                {stock.movements.slice(-5).reverse().map((m, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '5px 0',
                      borderBottom: '1px solid #F9FAFB',
                      fontSize: '12px',
                    }}
                  >
                    <span style={{ color: m.type === 'receipt' ? '#16A34A' : '#C05621', fontWeight: 500 }}>
                      {m.type === 'receipt' ? '↑ Received' : '↓ Issued'}
                    </span>
                    <span style={{ color: '#374151', fontWeight: 600 }}>
                      {(m.netWeight ?? m.grossWeight)?.toFixed(2)} kg
                    </span>
                    <span style={{ color: '#9CA3AF' }}>
                      {new Date(m.movementAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    )
  }
}

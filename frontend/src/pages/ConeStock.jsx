import React, { useState, useEffect } from 'react'
import { AlertTriangle, Plus, TrendingDown, TrendingUp, Download } from 'lucide-react'
import * as XLSX from 'xlsx'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useLang } from '../context/LangContext'
import MainLayout from '../layouts/MainLayout'
import BottomSheet from '../components/BottomSheet'
import EmptyState from '../components/EmptyState'
import { SkeletonList } from '../components/SkeletonLoader'
import { formatWeight } from '../utils/format'

export default function ConeStock() {
  const navigate = useNavigate()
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
  const [issueForm, setIssueForm] = useState({ workerId: '', totalWeight: '', numCones: '', cardboardType: 'small', netWeight: 0, override: false, overrideReason: '' })
  const [receiveForm, setReceiveForm] = useState({ netWeight: '' })
  // Add new cone stock form
  const [addNewForm, setAddNewForm] = useState({ colorId: '', netWeight: '' })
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

  const handleExport = () => {
    if (stocks.length === 0) return toast.error('No stock data to export')
    
    // Flatten movements across all cone colors
    const exportData = []
    stocks.forEach(stock => {
      if (stock.movements && stock.movements.length > 0) {
        stock.movements.forEach(m => {
          let workerName = '-'
          if (m.workerId) {
            const w = workers.find(w => w._id === (typeof m.workerId === 'object' ? m.workerId._id : m.workerId))
            if (w) workerName = w.name
            else if (m.workerName) workerName = m.workerName
          }
          
          exportData.push({
            'Date': new Date(m.movementAt).toLocaleDateString(),
            'Color': stock.colorName,
            'Type': m.type === 'receipt' ? 'Receipt' : 'Issue',
            'Worker': workerName,
            'Net Weight': m.netWeight ?? m.grossWeight ?? 0,
            'Balance': m.stockAfter ?? 0
          })
        })
      }
    })

    if (exportData.length === 0) return toast.error('No movements to export')
    
    // Sort by date ascending
    exportData.sort((a, b) => new Date(a.Date) - new Date(b.Date))

    const worksheet = XLSX.utils.json_to_sheet(exportData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ledger")
    XLSX.writeFile(workbook, "Cone_Stock_Ledger.xlsx")
  }

  useEffect(() => {
    const calcNet = (totalStr, numStr, type) => {
      const total = Number(totalStr)
      const num = Number(numStr)
      if (isNaN(total) || isNaN(num)) return 0
      const cardboardKg = type === 'small' ? 0.030 : 0.050
      return Math.max(0, total - (cardboardKg * num))
    }
    
    setIssueForm(f => ({
      ...f,
      netWeight: calcNet(f.totalWeight, f.numCones, f.cardboardType)
    }))
  }, [issueForm.totalWeight, issueForm.numCones, issueForm.cardboardType])

  const openIssue = (stock) => {
    setSelectedColor(stock)
    setIssueForm({ workerId: '', totalWeight: '', numCones: '', cardboardType: 'small', netWeight: 0, override: false, overrideReason: '' })
    setShowIssue(true)
  }

  const openReceive = (stock) => {
    setSelectedColor(stock)
    setReceiveForm({ netWeight: '' })
    setShowReceive(true)
  }

  const openAddNew = async () => {
    setAddNewForm({ colorId: '', netWeight: '' })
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

  const handleReceive = async () => {
    if (!receiveForm.netWeight || Number(receiveForm.netWeight) <= 0) {
      return toast.error('Enter net weight (kg)')
    }
    const netWeight = Number(receiveForm.netWeight)
    setSaving(true)
    try {
      const colorId = typeof selectedColor.colorId === 'object'
        ? selectedColor.colorId._id
        : selectedColor.colorId

      await api.post(`/cone-stocks/${colorId}/receipt`, {
        netWeight,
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
    if (!addNewForm.netWeight || Number(addNewForm.netWeight) <= 0) {
      return toast.error('Enter net weight (kg)')
    }
    const netWeight = Number(addNewForm.netWeight)
    setSaving(true)
    try {
      await api.post(`/cone-stocks/${addNewForm.colorId}/receipt`, {
        netWeight,
      })
      toast.success('Cone stock added!')
      setShowAddNew(false)
      setAddNewForm({ colorId: '', netWeight: '' })
      fetchStocks()
    } catch (err) {
      toast.error(err.response?.data?.message || t('error'))
    } finally {
      setSaving(false)
    }
  }

  const lowStocks = stocks.filter(s => s.netWeightOnHand < LOW_STOCK)
  const normalStocks = stocks.filter(s => s.netWeightOnHand >= LOW_STOCK)

  return (
    <MainLayout showBack={true} onBack={() => navigate('/inventory')} title={t('coneStock')}>
      <div className="page-content">
        {/* Add Cone Stock button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px', gap: '8px' }}>
          <button
            className="btn-secondary"
            style={{ padding: '8px 16px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={handleExport}
          >
            <Download size={15} /> Export Ledger
          </button>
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
            <label className="form-label">Net Weight (KG) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={addNewForm.netWeight}
              onChange={e => setAddNewForm(f => ({ ...f, netWeight: e.target.value }))}
              placeholder="25.0"
            />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>
              Enter actual cone thread weight (weighed without cardboard)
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
            <div style={{ background: 'var(--color-warm-ivory)', borderRadius: '10px', padding: '10px 14px' }}>
              <p style={{ fontSize: '12px', color: 'var(--color-muted-text)', margin: '0 0 2px' }}>Current Stock</p>
              <p style={{ fontWeight: 700, fontSize: '20px', color: 'var(--color-graphite)', margin: 0 }}>
                {formatWeight(selectedColor.netWeightOnHand)}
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
            <label className="form-label">Total Weight (KG) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={issueForm.totalWeight}
              onChange={e => setIssueForm(f => ({ ...f, totalWeight: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">Number of Cones *</label>
            <input
              className="form-input"
              type="number"
              min="1"
              value={issueForm.numCones}
              onChange={e => setIssueForm(f => ({ ...f, numCones: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">Cardboard Type *</label>
            <div className="toggle-group" style={{ display: 'flex', gap: '8px' }}>
              <button 
                className={`toggle-btn ${issueForm.cardboardType === 'small' ? 'active' : ''}`} 
                onClick={() => setIssueForm(f => ({ ...f, cardboardType: 'small' }))}
                style={{ flex: 1, padding: '8px', border: '1px solid #E5E7EB', borderRadius: '6px', background: issueForm.cardboardType === 'small' ? '#E0F2FE' : 'white' }}
              >
                Small 30g
              </button>
              <button 
                className={`toggle-btn ${issueForm.cardboardType === 'large' ? 'active' : ''}`} 
                onClick={() => setIssueForm(f => ({ ...f, cardboardType: 'large' }))}
                style={{ flex: 1, padding: '8px', border: '1px solid #E5E7EB', borderRadius: '6px', background: issueForm.cardboardType === 'large' ? '#E0F2FE' : 'white' }}
              >
                Large 50g
              </button>
            </div>
          </div>
          <div>
            <p style={{ fontSize: '14px', margin: 0, color: '#16A34A', fontWeight: 600 }}>
              Net Weight: {formatWeight(issueForm.netWeight)}
            </p>
          </div>

          {/* Override toggle — only shown if stock is low */}
          {issueForm.override && (
            <div style={{ background: '#fbf5e6', border: '1px solid var(--color-champagne-gold)', borderRadius: '10px', padding: '12px' }}>
              <p style={{ fontSize: '12px', color: 'var(--color-graphite)', margin: '0 0 8px', fontWeight: 600 }}>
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
            <label className="form-label">Net Weight (KG) *</label>
            <input
              className="form-input"
              type="number"
              step="0.1"
              min="0.1"
              value={receiveForm.netWeight}
              onChange={e => setReceiveForm(f => ({ ...f, netWeight: e.target.value }))}
              placeholder="25.0"
            />
            <p style={{ fontSize: '11px', color: '#6B7280', margin: '4px 0 0' }}>
              Enter actual cone thread weight (weighed without cardboard)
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
        style={{ marginBottom: '10px', border: isLow ? '1px solid var(--color-champagne-gold)' : undefined }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isLow && <AlertTriangle size={16} color="var(--color-antique-gold)" style={{ flexShrink: 0 }} />}
            <span style={{ fontWeight: 600, fontSize: '15px', color: 'var(--color-main-text)' }}>{stock.colorName}</span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{
              fontFamily: "'Poppins', sans-serif",
              fontWeight: 700,
              fontSize: '20px',
              color: isLow ? 'var(--color-antique-gold)' : 'var(--color-graphite)',
              margin: 0,
            }}>
              {formatWeight(stock.netWeightOnHand)}
            </p>
          </div>
        </div>

        {/* Stock detail row */}
        <div style={{ display: 'flex', gap: '16px', marginTop: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '11px', color: '#6B7280' }}>
            Total received: {formatWeight(stock.totalNetReceived)}
          </span>
          <span style={{ fontSize: '11px', color: '#6B7280' }}>
            Total issued: {formatWeight(stock.totalNetIssued)}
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
        </div>

        {/* Movement history toggle */}
        {stock.movements?.length > 0 && (
          <>
            <button
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-antique-gold)',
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
                      {formatWeight(m.netWeight ?? m.grossWeight)}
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

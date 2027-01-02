import { billingToday, invoiceTotals } from './billingMath'
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, Save } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'

export default function NewInvoicePage() {
  const submission = useRef(null)
  const navigate = useNavigate()
  const [customers, setCustomers] = useState([])
  const [towelTypes, setTowelTypes] = useState([])
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState('')
  const [saving, setSaving] = useState(false)
  const [updatingRateForCustomer, setUpdatingRateForCustomer] = useState(false)

  const [form, setForm] = useState({
    customerId: '',
    invoiceDate: billingToday(),
    vehicleNumber: '',
    notes: '',
    rows: []
  })

  const selectedCustomer = customers.find(c => c._id === form.customerId)

  // To track if a rate was manually changed and differs from customer profile
  const [rateChanges, setRateChanges] = useState({})

  useEffect(() => {
    Promise.all([
      api.get('/customers?isActive=true'),
      api.get('/towel-types?isActive=true')
    ]).then(([custRes, ttRes]) => {
      setCustomers(custRes.data.data || [])
      setTowelTypes(ttRes.data.data || [])
    }).catch(() => {
      toast.error('Failed to load form data')
    })
  }, [])

  useEffect(() => {
    const invoiceDate = form.invoiceDate
    if (!invoiceDate) return
    const controller = new AbortController()
    api.get('/invoices/next-number', { params: { invoiceDate }, signal: controller.signal })
      .then(res => {
        if (!controller.signal.aborted) setNextInvoiceNumber(res.data.data.nextInvoiceNumber)
      })
      .catch(() => {
        if (!controller.signal.aborted) setNextInvoiceNumber('Assigned on save')
      })
    return () => controller.abort()
  }, [form.invoiceDate])

  const handleAddRow = () => {
    setForm(f => ({
      ...f,
      rows: [...f.rows, { towelTypeId: '', description: '', hsnCode: '520811', quantity: '', rate: '' }]
    }))
  }

  const handleRemoveRow = (index) => {
    setForm(f => {
      const newRows = [...f.rows]
      newRows.splice(index, 1)
      return { ...f, rows: newRows }
    })

    // Cleanup rate changes
    setRateChanges(prev => {
      const updated = { ...prev }
      delete updated[index]
      return updated
    })
  }

  const handleRowChange = (index, field, value) => {
    setForm(f => {
      const newRows = [...f.rows]
      const row = { ...newRows[index] }

      if (field === 'towelTypeId') {
        // Enforce same towel type cannot be added twice
        if (f.rows.some((r, i) => i !== index && r.towelTypeId === value)) {
          toast.error("This Towel Type is already added.")
          return f
        }

        const selectedType = towelTypes.find(t => t._id === value)
        row.towelTypeId = value

        if (selectedType) {
          row.description = selectedType.name
          row.hsnCode = '520811'

          // Lookup rate from customer if selected
          if (f.customerId) {
            const customer = customers.find(c => c._id === f.customerId)
            const rateObj = customer?.rates?.find(r => r.towelTypeName === selectedType.name)
            if (rateObj && rateObj.ratePerTowel !== undefined) {
              row.rate = rateObj.ratePerTowel
            } else {
              row.rate = ''
            }
          }
        } else {
          row.description = ''
          row.rate = ''
        }
      } else {
        row[field] = value

        // Track manual rate changes
        if (field === 'rate' && form.customerId && row.towelTypeId) {
          const customer = customers.find(c => c._id === form.customerId)
          const selectedType = towelTypes.find(t => t._id === row.towelTypeId)
          const rateObj = customer?.rates?.find(r => r.towelTypeName === selectedType?.name)
          const currentSavedRate = rateObj?.ratePerTowel

          if (value !== '' && Number(value) !== currentSavedRate) {
            setRateChanges(prev => ({ ...prev, [index]: true }))
          } else {
            setRateChanges(prev => {
              const updated = { ...prev }
              delete updated[index]
              return updated
            })
          }
        }
      }

      newRows[index] = row
      return { ...f, rows: newRows }
    })
  }

  // Also recalculate rates if customer changes
  const handleCustomerChange = (customerId) => {
    setForm(f => {
      const customer = customers.find(c => c._id === customerId)
      const newRows = f.rows.map(row => {
        if (row.towelTypeId) {
          const selectedType = towelTypes.find(t => t._id === row.towelTypeId)
          const rateObj = customer?.rates?.find(r => r.towelTypeName === selectedType?.name)
          const rate = rateObj && rateObj.ratePerTowel !== undefined ? rateObj.ratePerTowel : ''
          return { ...row, rate }
        }
        return row
      })
      return { ...f, customerId, rows: newRows }
    })
    setRateChanges({})

  }

  const handleUpdateCustomerRate = async (index) => {
    const row = form.rows[index]
    const customer = customers.find(c => c._id === form.customerId)
    if (!customer || !row.towelTypeId || !row.rate) return

    setUpdatingRateForCustomer(true)
    try {
      const selectedType = towelTypes.find(t => t._id === row.towelTypeId)
      const newRates = [...(customer.rates || [])]
      const existingIdx = newRates.findIndex(r => r.towelTypeName === selectedType.name)
      if (existingIdx >= 0) {
        newRates[existingIdx].ratePerTowel = Number(row.rate)
      } else {
        newRates.push({ towelTypeName: selectedType.name, ratePerTowel: Number(row.rate) })
      }

      await api.put(`/customers/${customer._id}`, { rates: newRates })

      // Update local state
      setCustomers(prev => prev.map(c =>
        c._id === customer._id ? { ...c, rates: newRates } : c
      ))

      setRateChanges(prev => {
        const updated = { ...prev }
        delete updated[index]
        return updated
      })
      toast.success('Customer rate updated!')
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update customer rate')
    } finally {
      setUpdatingRateForCustomer(false)
    }
  }

  const totalTowels = form.rows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0)
  const { subTotal, sgstAmount, cgstAmount, totalAmount } = invoiceTotals(form.rows)

  const handleSubmit = async () => {
    if (!form.customerId) return toast.error('Select a customer')
    if (form.rows.length === 0) return toast.error('Add at least one item')
    if (!form.vehicleNumber || !form.vehicleNumber.trim()) return toast.error('Vehicle number is required')

    // validate rows
    for (let i = 0; i < form.rows.length; i++) {
      const row = form.rows[i]
      if (!row.towelTypeId) return toast.error(`Row ${i + 1}: Select a towel type`)
      if (!row.description) return toast.error(`Row ${i + 1}: Description is required`)
      if (!row.hsnCode) return toast.error(`Row ${i + 1}: HSN Code is required`)
      if (!row.quantity || Number(row.quantity) <= 0) return toast.error(`Row ${i + 1}: Enter valid quantity`)
      if (!Number(row.rate) || !/^\d+(\.\d{1,2})?$/.test(String(row.rate))) return toast.error(`Row ${i + 1}: Enter a positive rate with up to two decimals`)
    }

    setSaving(true)
    try {
      const payload = {
        customerId: form.customerId,
        invoiceDate: form.invoiceDate,
        vehicleNumber: form.vehicleNumber || '',
        notes: form.notes,
        rows: form.rows.map(r => ({
          towelTypeId: r.towelTypeId,
          description: r.description,
          hsnCode: r.hsnCode,
          quantity: Number(r.quantity),
          rate: Number(r.rate)
        }))
      }
      const body = JSON.stringify(payload)
      if (submission.current?.body !== body) {
        const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
        submission.current = { body, key }
      }
      const res = await api.post('/invoices', payload, {
        headers: { 'Idempotency-Key': submission.current.key }
      })
      toast.success('Invoice created!')
      navigate(`/billing/${res.data.data._id}`, { replace: true })
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create invoice')
    } finally {
      setSaving(false)
    }
  }

  return (
    <MainLayout title="New Invoice" showBack={true} onBack={() => navigate('/billing')}>
      <div className="page-content new-invoice-content">

        <div className="card" style={{ marginBottom: '16px' }}>
          <div style={{ marginBottom: '16px' }}>
            <label className="form-label">Bill No</label>
            <input
              className="form-input"
              type="text"
              value={nextInvoiceNumber || 'Loading...'}
              readOnly
              disabled
              style={{
                backgroundColor: '#F3F4F6',
                color: '#1F2937',
                fontWeight: 700,
                cursor: 'not-allowed',
                borderColor: '#E5E7EB'
              }}
            />
          </div>
          <div style={{ marginBottom: '16px' }}>
            <label className="form-label">Customer *</label>
            <select
              className="form-input"
              value={form.customerId}
              onChange={e => handleCustomerChange(e.target.value)}
            >
              <option value="">Select Customer</option>
              {customers.map(c => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {selectedCustomer && (
              <div style={{ fontSize: '13px', color: '#6B7280', marginTop: '4px', padding: '8px 12px', background: '#F9FAFB', borderRadius: '6px', border: '1px solid #E5E7EB' }}>
                {selectedCustomer.gstNumber && <div>GST: {selectedCustomer.gstNumber}</div>}
                {selectedCustomer.address && <div>Bill To: {selectedCustomer.address}</div>}
                {selectedCustomer.shipToAddress && selectedCustomer.shipToAddress !== selectedCustomer.address && <div>Ship To: {selectedCustomer.shipToAddress}</div>}
              </div>
            )}
          </div>
          <div>
            <label className="form-label">Invoice Date *</label>
            <input
              className="form-input"
              type="date"
              value={form.invoiceDate}
              onChange={e => {
                const invoiceDate = e.target.value
                setNextInvoiceNumber('')
                setForm(f => ({ ...f, invoiceDate }))
              }}
            />
          </div>
          <div style={{ marginTop: '16px' }}>
            <label className="form-label">Vehicle Number *</label>
            <input
              className="form-input"
              type="text"
              placeholder="e.g. TN33AB1234"
              value={form.vehicleNumber}
              onChange={e => setForm(f => ({ ...f, vehicleNumber: e.target.value }))}
            />
          </div>
        </div>

        <div className="card" style={{ marginBottom: '16px', padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, color: '#111827' }}>Items</span>
            <button
              onClick={handleAddRow}
              style={{ background: '#DCFCE7', color: '#16A34A', border: 'none', borderRadius: '6px', padding: '4px 10px', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <Plus size={14} /> Add
            </button>
          </div>

          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {form.rows.map((row, i) => (
              <div key={i} style={{ border: '1px solid #E5E7EB', borderRadius: '8px', padding: '12px', position: 'relative' }}>
                <button
                  onClick={() => handleRemoveRow(i)}
                  style={{ position: 'absolute', top: '12px', right: '12px', background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', zIndex: 2 }}
                >
                  <Trash2 size={16} />
                </button>

                <div style={{ marginBottom: '12px', paddingRight: '24px' }}>
                  <label className="form-label">Towel Type *</label>
                  <select
                    className="form-input"
                    value={row.towelTypeId}
                    onChange={e => handleRowChange(i, 'towelTypeId', e.target.value)}
                  >
                    <option value="">Select Type</option>
                    {towelTypes.map(t => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <label className="form-label">Description *</label>
                    <input
                      className="form-input"
                      value={row.description}
                      onChange={e => handleRowChange(i, 'description', e.target.value)}
                      placeholder="e.g. Cotton 380 GSM"
                    />
                  </div>
                  <div>
                    <label className="form-label">HSN Code *</label>
                    <input
                      className="form-input"
                      value={row.hsnCode}
                      onChange={e => handleRowChange(i, 'hsnCode', e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '10px' }}>
                  <div>
                    <label className="form-label">Qty *</label>
                    <input
                      className="form-input"
                      type="number"
                      placeholder="0"
                      value={row.quantity}
                      onChange={e => handleRowChange(i, 'quantity', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Rate (₹) *</label>
                    <input
                      className="form-input"
                      type="number"
                      placeholder="0.00"
                      value={row.rate}
                      onChange={e => handleRowChange(i, 'rate', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Subtotal (₹)</label>
                    <div style={{
                      minHeight: '42px',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '0 10px',
                      backgroundColor: '#F9FAFB',
                      border: '1px solid #E5E7EB',
                      borderRadius: '8px',
                      fontWeight: 700,
                      fontSize: '14px',
                      color: '#111827',
                      boxSizing: 'border-box',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      ₹{((Number(row.quantity) || 0) * (Number(row.rate) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                {rateChanges[i] && (
                  <div style={{ marginTop: '12px', padding: '8px 12px', background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '12px', color: '#0369A1' }}>Save this new rate for future invoices?</span>
                    <button
                      onClick={() => handleUpdateCustomerRate(i)}
                      disabled={updatingRateForCustomer}
                      style={{ background: '#0284C7', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Save size={12} /> Save Rate
                    </button>
                  </div>
                )}

              </div>
            ))}
            {form.rows.length === 0 && (
              <div style={{ textAlign: 'center', padding: '20px', color: '#6B7280', fontSize: '13px' }}>
                No items added. Click 'Add' to add an item.
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ marginBottom: '16px' }}>
          <div>
            <label className="form-label">Notes</label>
            <textarea
              className="form-input"
              rows={2}
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Any additional notes..."
            />
          </div>
        </div>

        <div className="card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{
              background: '#F9FAFB',
              border: '1px solid #E5E7EB',
              borderRadius: '10px',
              padding: '12px 14px',
            }}>
              <div style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', marginBottom: '4px' }}>
                Total Towels Billed
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-graphite)', fontFamily: "'Poppins', sans-serif" }}>
                {totalTowels.toLocaleString()}
              </div>
            </div>

            <div style={{
              background: '#F9FAFB',
              border: '1px solid #E5E7EB',
              borderRadius: '10px',
              padding: '12px 14px',
            }}>
              <div style={{ fontSize: '12px', fontWeight: 500, color: '#6B7280', marginBottom: '4px' }}>
                Subtotal (Before GST)
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-graphite)', fontFamily: "'Poppins', sans-serif" }}>
                ₹{subTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ background: '#F8FAFC' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', color: '#4B5563' }}>
            <span>Subtotal</span>
            <span>₹{subTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', color: '#4B5563' }}>
            <span>SGST (2.5%)</span>
            <span>₹{sgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', color: '#4B5563' }}>
            <span>CGST (2.5%)</span>
            <span>₹{cgstAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #E2E8F0', paddingTop: '12px', fontWeight: 700, fontSize: '18px', color: '#111827' }}>
            <span>Total Amount</span>
            <span>₹{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        </div>

      </div>

      <div className="invoice-btn-bar">
        <div style={{ display: 'flex', flexWrap: 'wrap-reverse', gap: '12px', width: '100%' }}>
          <button className="btn-secondary" style={{ flex: '1 1 100px', minWidth: '100px' }} onClick={() => navigate('/billing')}>
            Cancel
          </button>
          <button className="btn-primary" style={{ flex: '2 1 150px', minWidth: '150px' }} onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving...' : 'Create Invoice'}
          </button>
        </div>
      </div>
      <style dangerouslySetInnerHTML={{
        __html: `
        .invoice-btn-bar {
          display: flex;
          gap: 8px;
          padding: 12px 16px;
          border-top: 1px solid #E5E7EB;
          background: #ffffff;
          margin-top: 24px;
        }
        .new-invoice-content { padding-bottom: 40px; }
        
        @media (max-width: 767px) {
          .invoice-btn-bar {
            position: fixed !important;
            bottom: calc(64px + env(safe-area-inset-bottom, 0px)) !important;
            left: 0 !important;
            right: 0 !important;
            margin-top: 0 !important;
            z-index: 50 !important;
          }
          .new-invoice-content { padding-bottom: 230px !important; }
        }
        `
      }} />
    </MainLayout>
  )
}

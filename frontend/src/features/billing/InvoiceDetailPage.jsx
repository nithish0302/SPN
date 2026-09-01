import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Printer, Trash2, Edit, CreditCard } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'
import BottomSheet from '../../components/BottomSheet'
import { format } from 'date-fns'

function numberToWords(num) {
  if (num === 0) return 'Zero';
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if ((num = num.toString()).length > 9) return 'overflow';
  const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
  str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
  str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
  str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
  str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
  return str.trim() + ' Only';
}

// Breaks an address into printable lines, splitting only at comma
// boundaries (never mid-word) and packing comma-separated segments greedily
// so no line runs much past ~48 characters.
function wrapAddressLines(address, maxLineLength = 48) {
  if (!address) return [];
  const parts = address.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length <= 1) {
    // No commas to safely break at — leave as one line; CSS wraps at
    // spaces if it's still too wide for the container.
    return [address.trim()];
  }

  const lines = [];
  let current = '';
  parts.forEach((part) => {
    const candidate = current ? `${current}, ${part}` : part;
    if (current && candidate.length > maxLineLength) {
      lines.push(`${current},`);
      current = part;
    } else {
      current = candidate;
    }
  });
  if (current) lines.push(current);
  return lines;
}

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState(null)
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [voiding, setVoiding] = useState(false)

  // Payment form states
  const [showPaymentSheet, setShowPaymentSheet] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMode: 'NEFT',
    notes: ''
  })
  const [savingPayment, setSavingPayment] = useState(false)

  const fetchData = async () => {
    try {
      const [invRes, setRes] = await Promise.all([
        api.get(`/invoices/${id}`),
        api.get('/settings')
      ])
      setInvoice(invRes.data.data)
      setSettings(setRes.data.data)
    } catch {
      toast.error('Failed to load invoice details')
      navigate('/billing')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [id])

  useEffect(() => {
    if (invoice) {
      const parts = invoice.invoiceNumber.split('/')
      const billNo = parts[parts.length - 1]
      const mon = format(new Date(invoice.date), 'M')
      const yr = format(new Date(invoice.date), 'yy')
      const customer = invoice.customerSnapshot?.name || invoice.customerName
      document.title = `${billNo} ${mon} ${yr} ${customer}`
    }
    return () => {
      document.title = 'SPN TEX Production ERP'
    }
  }, [invoice])

  const handleVoid = async () => {
    const reason = window.prompt("Enter reason for voiding this invoice:")
    if (!reason) return

    setVoiding(true)
    try {
      await api.post(`/invoices/${id}/void`, { reason })
      toast.success('Invoice voided successfully')
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to void invoice')
    } finally {
      setVoiding(false)
    }
  }

  const handleRecordPayment = async () => {
    const amt = Number(paymentForm.amount)
    if (!amt || amt <= 0) return toast.error('Amount must be greater than 0')
    if (!paymentForm.paymentDate) return toast.error('Date is required')

    setSavingPayment(true)
    try {
      await api.post('/payments', {
        customerId: invoice.customerId,
        invoiceId: invoice._id,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMode: paymentForm.paymentMode,
        notes: paymentForm.notes
      })
      toast.success('Payment recorded successfully')
      setShowPaymentSheet(false)
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment')
    } finally {
      setSavingPayment(false)
    }
  }

  const openPaymentSheet = () => {
    const remaining = (invoice.totalAmount || 0) - (invoice.totalPaid || 0)
    setPaymentForm({
      amount: remaining > 0 ? remaining : '',
      paymentDate: new Date().toISOString().split('T')[0],
      paymentMode: 'NEFT',
      notes: ''
    })
    setShowPaymentSheet(true)
  }

  if (loading) return <MainLayout title="Invoice Details"><div className="page-content">Loading...</div></MainLayout>
  if (!invoice) return null

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)

  const handleWhatsAppShare = async () => {
    const { jsPDF } = await import('jspdf')
    const html2canvas = (await import('html2canvas')).default
    
    const element = document.getElementById('printable-invoice')
    
    // Temporarily force print layout styles
    const originalStyle = element.style.cssText
    element.style.cssText = `
      width: 794px !important;
      padding: 16px !important;
      font-size: 15px !important;
      background: white !important;
      position: fixed !important;
      top: -9999px !important;
      left: 0 !important;
      z-index: -1 !important;
    `
    
    // Force all tables to display as table
    const tables = element.querySelectorAll('table')
    const originalTableStyles = []
    tables.forEach((t, i) => {
      originalTableStyles[i] = t.style.cssText
      t.style.display = 'table'
      t.style.width = '100%'
    })
    
    const tds = element.querySelectorAll('td')
    const originalTdStyles = []
    tds.forEach((td, i) => {
      originalTdStyles[i] = td.style.cssText
      td.style.display = 'table-cell'
    })

    const companyHeaderTable = element.querySelector('.company-header-table')
    let originalHeaderTableStyle = ''
    if (companyHeaderTable) {
      originalHeaderTableStyle = companyHeaderTable.style.cssText
      companyHeaderTable.style.cssText = `
        width: 100% !important;
        border-collapse: collapse !important;
        display: table !important;
      `
    }

    const companyLeft = element.querySelector('.company-left')
    let originalCompanyLeftStyle = ''
    if (companyLeft) {
      originalCompanyLeftStyle = companyLeft.style.cssText
      companyLeft.style.borderRight = '1px solid #000'
    }

    await new Promise(r => setTimeout(r, 300))
    
    const canvas = await html2canvas(element, { 
      scale: 2, 
      useCORS: true,
      width: 794,
      windowWidth: 794
    })
    
    // Restore original styles
    element.style.cssText = originalStyle
    tables.forEach((t, i) => t.style.cssText = originalTableStyles[i])
    tds.forEach((td, i) => td.style.cssText = originalTdStyles[i])
    if (companyHeaderTable) companyHeaderTable.style.cssText = originalHeaderTableStyle
    if (companyLeft) companyLeft.style.cssText = originalCompanyLeftStyle
    
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = (canvas.height * pageWidth) / canvas.width
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight)
    
    const parts = invoice.invoiceNumber.split('/')
    const billNo = parts[parts.length - 1]
    const mon = format(new Date(invoice.date), 'M')
    const yr = format(new Date(invoice.date), 'yy')
    const customer = invoice.customerSnapshot?.name || invoice.customerName
    const fileName = `${billNo} ${mon} ${yr} ${customer}.pdf`
    
    const blob = pdf.output('blob')
    const file = new File([blob], fileName, { type: 'application/pdf' })
    
    if (navigator.share && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: fileName })
    } else {
      pdf.save(fileName)
    }
  }

  return (
    <MainLayout title={`Invoice ${invoice.invoiceNumber}`} showBack={true} onBack={() => navigate('/billing')}>
      <div className="page-content invoice-page-content">

        {/* Printable Area — wrapped so wide invoice tables scroll horizontally on narrow phones instead of overflowing the page */}
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div id="printable-invoice" className="card" style={{ padding: '24px', background: '#FFFFFF', color: '#000', minWidth: '600px' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, border: '1px solid #000', padding: '2px 16px', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
              TAX INVOICE
            </span>
          </div>
          <table className="company-divider company-header-table" style={{ width: '100%', marginBottom: '20px', borderBottom: '2px solid #000', paddingBottom: '12px', borderCollapse: 'collapse' }}>
            <tbody>
              <tr>
                <td className="company-left" style={{ verticalAlign: 'top', paddingRight: '16px' }}>
                  <h1 style={{ margin: '0 0 4px', fontSize: '22px', fontWeight: 'bold' }}>{settings?.companyName || 'S.P.N TEX'}</h1>
                  {wrapAddressLines(settings?.address).map((line, i) => (
                    <p key={i} style={{ margin: '2px 0', fontSize: '13px', wordBreak: 'normal', whiteSpace: 'normal' }}>{line}</p>
                  ))}
                  {settings?.gstin && <p style={{ margin: '2px 0', fontSize: '13px' }}>GSTIN: {settings.gstin}</p>}
                  {(settings?.phone || settings?.email) && (
                    <p style={{ margin: '2px 0', fontSize: '13px' }}>
                      {settings?.phone && `Phone: ${settings.phone}`}
                      {settings?.phone && settings?.email && ' | '}
                      {settings?.email && `Email: ${settings.email}`}
                    </p>
                  )}
                </td>
                <td className="company-right" style={{ textAlign: 'left', verticalAlign: 'top', paddingLeft: '24px' }}>
                  <div style={{ marginBottom: '4px' }}>
                    <strong>Date:</strong> {invoice.date ? format(new Date(invoice.date), 'dd/MM/yyyy') : '—'}
                  </div>
                  <div style={{ marginBottom: invoice.vehicleNumber ? '4px' : '0' }}>
                    <strong>Invoice No:</strong> {invoice.invoiceNumber}
                  </div>
                  {invoice.vehicleNumber && (
                    <div style={{ marginBottom: '0' }}>
                      <strong>Vehicle No:</strong> {invoice.vehicleNumber}
                    </div>
                  )}
                  {invoice.status === 'voided' && (
                    <div style={{ marginTop: '8px', border: '2px solid #EF4444', color: '#EF4444', padding: '2px 10px', fontWeight: 'bold', textTransform: 'uppercase', display: 'inline-block', transform: 'rotate(-10deg)' }}>
                      VOIDED
                    </div>
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Meta Row */}
          <div className="invoice-meta-row" style={{ outline: '1px solid #000', marginBottom: '20px', fontSize: '13px' }}>

            {/* Row 2 — Billed To & Ship To Table */}
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                <tr>
                  <td style={{ width: '50%', padding: '10px 14px', borderRight: '1px solid #000', verticalAlign: 'top' }}>
                    <span style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: '11px', color: '#555', display: 'block', marginBottom: '4px' }}>
                      Billed To
                    </span>
                    <p style={{ margin: '0 0 2px', fontWeight: 700, fontSize: '14px' }}>
                      {invoice.customerSnapshot?.name || invoice.customerName}
                    </p>
                    {invoice.customerSnapshot?.address && (
                      <p style={{ margin: '0 0 2px' }}>{invoice.customerSnapshot.address}</p>
                    )}
                    {invoice.customerSnapshot?.gstin && (
                      <p style={{ margin: '0 0 2px' }}>GSTIN: {invoice.customerSnapshot.gstin}</p>
                    )}
                    {invoice.customerSnapshot?.state && (
                      <p style={{ margin: '0 0 2px' }}>State: {invoice.customerSnapshot.state}, Code: {invoice.customerSnapshot.stateCode}</p>
                    )}
                  </td>
                  <td style={{ width: '50%', padding: '10px 14px', verticalAlign: 'top' }}>
                    <span style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: '11px', color: '#555', display: 'block', marginBottom: '4px' }}>
                      Ship To
                    </span>
                    <p style={{ margin: '0 0 2px', fontWeight: 700, fontSize: '14px' }}>
                      {invoice.shipToSnapshot?.name || invoice.customerSnapshot?.name || invoice.customerName}
                    </p>
                    {(invoice.shipToSnapshot?.address || invoice.customerSnapshot?.address) && (
                      <p style={{ margin: '0 0 2px' }}>{invoice.shipToSnapshot?.address || invoice.customerSnapshot?.address}</p>
                    )}
                    {(invoice.shipToSnapshot?.gstin || invoice.customerSnapshot?.gstin) && (
                      <p style={{ margin: '0 0 2px' }}>GSTIN: {invoice.shipToSnapshot?.gstin || invoice.customerSnapshot?.gstin}</p>
                    )}
                    {(invoice.shipToSnapshot?.state || invoice.customerSnapshot?.state) && (
                      <p style={{ margin: '0 0 2px' }}>State: {invoice.shipToSnapshot?.state || invoice.customerSnapshot?.state}, Code: {invoice.shipToSnapshot?.stateCode || invoice.customerSnapshot?.stateCode}</p>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

          </div>

          {/* Table */}
          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '24px', fontSize: '14px', border: '1px solid #000' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #000', borderTop: '1px solid #000' }}>
                <th style={{ padding: '8px 4px', textAlign: 'left', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>S.No</th>
                <th style={{ padding: '8px 4px', textAlign: 'left', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>Description</th>
                <th style={{ padding: '8px 4px', textAlign: 'left', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>HSN Code</th>
                <th style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>Qty</th>
                <th style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>Rate (₹)</th>
                <th style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, i) => (
                <tr key={item._id || i} style={{ borderBottom: '1px solid #E5E7EB' }}>
                  <td style={{ padding: '8px 4px', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{i + 1}</td>
                  <td style={{ padding: '8px 4px', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{item.description || item.towelTypeName}</td>
                  <td style={{ padding: '8px 4px', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{item.hsnCode || '520811'}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{item.quantity}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{Number(item.rate).toFixed(2)}</td>
                  <td style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>{Number(item.amount).toFixed(2)}</td>
                </tr>
              ))}
              <tr style={{ borderTop: '1px solid #000', fontWeight: 600, background: '#F9FAFB' }}>
                <td style={{ padding: '8px 4px', borderLeft: '1px solid #000', borderRight: '1px solid #000' }} colSpan={3}>Total</td>
                <td style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>
                  {invoice.items.reduce((s, i) => s + i.quantity, 0)}
                </td>
                <td style={{ padding: '8px 4px', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}></td>
                <td style={{ padding: '8px 4px', textAlign: 'right', borderLeft: '1px solid #000', borderRight: '1px solid #000' }}>
                  ₹{(invoice.subTotal || 0).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Totals & Bank Details */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '24px', fontSize: '14px' }}>
            {/* Bank Details */}
            <div style={{ width: '50%' }}>
              <p style={{ margin: '0 0 4px', fontWeight: 'bold' }}>Bank Details:</p>
              <p style={{ margin: '0 0 2px' }}>Bank Name: {settings?.bankName || ''}</p>
              <p style={{ margin: '0 0 2px' }}>A/C Name: {settings?.bankAccountHolder || 'SPN TEX'}</p>
              <p style={{ margin: '0 0 2px' }}>A/C No: {settings?.bankAccountNo || ''}</p>
              <p style={{ margin: '0 0 2px' }}>IFSC: {settings?.bankIfsc || ''}</p>
              <p style={{ margin: '0 0 2px' }}>Branch: {settings?.bankBranch || ''}</p>
            </div>

            {/* Totals */}
            <div style={{ width: '40%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Subtotal:</span>
                <span>₹{(invoice.subTotal || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>SGST (2.5%):</span>
                <span>₹{(invoice.sgstAmount || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>CGST (2.5%):</span>
                <span>₹{(invoice.cgstAmount || 0).toFixed(2)}</span>
              </div>
              <div className="grand-total-row" style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #000', paddingTop: '4px', marginTop: '4px', fontWeight: 'bold', fontSize: '16px' }}>
                <span>Grand Total:</span>
                <span>₹{(invoice.totalAmount || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Amount in Words */}
          <div style={{ marginBottom: '24px', fontSize: '14px' }}>
            <p style={{ margin: 0 }}><strong>Amount in Words: </strong> Rupees {numberToWords(Math.round(invoice.totalAmount || 0))}</p>
          </div>

          {/* Declaration & Signature */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '48px', fontSize: '14px' }}>
            <div style={{ width: '50%' }}>
              <p style={{ margin: '0 0 4px', fontWeight: 'bold' }}>Declaration:</p>
              <p style={{ margin: 0, fontSize: '12px', color: '#4B5563' }}>{settings?.declaration || 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.'}</p>
            </div>
            <div style={{ textAlign: 'center', width: '30%' }}>
              <p style={{ margin: '0 0 40px', fontWeight: 'bold' }}>For {settings?.companyName || 'SPN TEX'}</p>
              <p className="signatory-line" style={{ margin: 0, borderTop: '1px solid #000', paddingTop: '4px' }}>Authorized Signatory</p>
            </div>
          </div>
        </div>
        </div>

      </div>

      <div className="no-print fixed-bottom-bar invoice-action-bar">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', padding: '12px 16px', width: '100%' }}>
          {(invoice.status === 'draft' || invoice.status === 'finalized') && (
            <button className="btn-secondary" style={{ flex: 1 }} onClick={() => navigate(`/billing/${invoice._id}/edit`)}>
              <Edit size={18} style={{ marginRight: '6px' }} />
              Edit
            </button>
          )}
          {invoice.status !== 'voided' && invoice.totalPaid < invoice.totalAmount && (
            <button className="btn-secondary" style={{ flex: 1, borderColor: '#10B981', color: '#10B981', background: '#ECFDF5' }} onClick={openPaymentSheet}>
              <CreditCard size={18} style={{ marginRight: '6px' }} />
              Record Receipt
            </button>
          )}
          {invoice.status !== 'voided' && (
            <button className="btn-secondary" style={{ flex: 1, color: '#EF4444', borderColor: '#FECACA', background: '#FEF2F2' }} onClick={handleVoid} disabled={voiding}>
              <Trash2 size={18} style={{ marginRight: '6px' }} />
              {voiding ? 'Voiding...' : 'Void'}
            </button>
          )}
          <button className="btn-primary" style={{ flex: 1 }} onClick={() => {
            const parts = invoice.invoiceNumber.split('/')
            const billNo = parts[parts.length - 1]
            const mon = format(new Date(invoice.date), 'M')
            const yr = format(new Date(invoice.date), 'yy')
            const customer = invoice.customerSnapshot?.name || invoice.customerName
            const fileName = `${billNo} ${mon} ${yr} ${customer}`
            
            const originalTitle = document.title
            const originalPath = window.location.pathname
            
            document.title = fileName
            // Safari/Chrome on mobile sometimes uses the URL for the PDF filename
            window.history.replaceState(null, '', `/${encodeURIComponent(fileName)}`)
            
            window.onafterprint = () => { 
              document.title = originalTitle
              window.history.replaceState(null, '', originalPath)
            }
            window.print()
          }}>
            <Printer size={18} style={{ marginRight: '6px' }} />
            Print / PDF
          </button>
          {isMobile && (
            <button
              onClick={handleWhatsAppShare}
              style={{
                flex: 1,
                background: '#25D366',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              Share via WhatsApp
            </button>
          )}
        </div>
      </div>

      {/* Record Payment Sheet */}
      <BottomSheet isOpen={showPaymentSheet} onClose={() => setShowPaymentSheet(false)} title="Record Payment">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label className="form-label">Amount (₹) *</label>
            <input
              type="number"
              className="form-input"
              value={paymentForm.amount}
              onChange={e => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
              min="0.01"
              step="0.01"
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="form-label">Payment Date *</label>
            <input
              type="date"
              className="form-input"
              value={paymentForm.paymentDate}
              onChange={e => setPaymentForm(prev => ({ ...prev, paymentDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="form-label">Payment Mode</label>
            <select
              className="form-input"
              value={paymentForm.paymentMode}
              onChange={e => setPaymentForm(prev => ({ ...prev, paymentMode: e.target.value }))}
            >
              <option value="NEFT">NEFT</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
              <option value="UPI">UPI</option>
            </select>
          </div>
          <div>
            <label className="form-label">Notes (Optional)</label>
            <input
              type="text"
              className="form-input"
              value={paymentForm.notes}
              onChange={e => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Reference number or details..."
            />
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button className="btn-secondary" onClick={() => setShowPaymentSheet(false)}>Cancel</button>
            <button className="btn-primary" onClick={handleRecordPayment} disabled={savingPayment}>
              {savingPayment ? 'Saving...' : 'Save Payment'}
            </button>
          </div>
        </div>
      </BottomSheet>

      <style dangerouslySetInnerHTML={{
        __html: `
        .invoice-page-content { padding-bottom: 120px; }

        @media (max-width: 767px) {
          .invoice-page-content { padding-bottom: 250px !important; }
          #printable-invoice .company-header-table {
            display: block !important;
          }
          #printable-invoice .company-left {
            display: block !important;
            width: 100% !important;
            border-right: none !important;
          }
          #printable-invoice .company-right {
            display: block !important;
            width: 100% !important;
            text-align: left !important;
            padding-left: 0 !important;
            border-top: 1px solid #000;
            padding-top: 8px !important;
            margin-top: 8px !important;
          }
          .invoice-action-bar {
            bottom: calc(64px + env(safe-area-inset-bottom, 0px)) !important;
            flex-wrap: wrap !important;
          }
          .invoice-action-bar button {
            flex: 1 1 calc(50% - 4px) !important;
            min-width: 0 !important;
          }
          #printable-invoice .invoice-meta-row table {
            display: block !important;
          }
          #printable-invoice .invoice-meta-row td {
            display: block !important;
            width: 100% !important;
            border-right: none !important;
            border-bottom: 1px solid #000;
            padding: 8px !important;
            word-break: break-word !important;
          }
          #printable-invoice .invoice-meta-row td:last-child {
            border-bottom: none !important;
          }
        }

        @page {
          size: A4 portrait;
          margin: 10mm 12mm;
        }

        @media print {
          #printable-invoice .invoice-meta-row table {
            display: table !important;
          }
          #printable-invoice .invoice-meta-row td {
            display: table-cell !important;
            width: 50% !important;
            border-right: 1px solid #000 !important;
            border-bottom: none !important;
            word-break: normal !important;
          }
          #printable-invoice .invoice-meta-row td:last-child {
            border-right: none !important;
          }
          .invoice-action-bar { display: none !important; }
          .invoice-page-content { padding-bottom: 0 !important; }
          #printable-invoice .company-header-table {
            display: table !important;
            width: 100% !important;
          }
          #printable-invoice .company-left {
            display: table-cell !important;
            width: 60% !important;
            border-right: 1px solid #000 !important;
            border-top: none !important;
            margin-top: 0 !important;
            padding-right: 16px !important;
          }
          #printable-invoice .company-right {
            display: table-cell !important;
            width: 40% !important;
            text-align: left !important;
            padding-left: 16px !important;
            border-top: none !important;
            margin-top: 0 !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          .sidebar,
          .topbar,
          .bottom-nav,
          .no-print,
          .fixed-bottom-bar {
            display: none !important;
          }

          .app-wrapper {
            display: block !important;
          }

          .main-area {
            margin-left: 0 !important;
            padding: 0 !important;
          }

          .page-content {
            padding: 0 !important;
            padding-bottom: 0 !important;
          }

          #printable-invoice {
            position: static !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 16px !important;
            border: 1px solid #000 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: white !important;
          }

          #printable-invoice table {
            width: 100% !important;
            border-collapse: collapse !important;
          }

          #printable-invoice thead tr {
            border-top: 1px solid #000 !important;
            border-bottom: 1px solid #000 !important;
          }

          #printable-invoice thead tr th {
            border-top: 1px solid #000 !important;
            border-bottom: 1px solid #000 !important;
          }

          #printable-invoice tbody tr {
            border-bottom: 1px solid #ccc !important;
          }

          #printable-invoice tbody tr:last-child {
            border-top: 2px solid #000 !important;
            border-bottom: none !important;
          }

          #printable-invoice .company-divider {
            border-bottom: 2px solid #000 !important;
          }

          #printable-invoice .company-divider table {
            width: 100% !important;
            border-collapse: collapse !important;
          }

          #printable-invoice .company-divider td.company-left {
            border-right: 1px solid #000 !important;
            padding-right: 16px !important;
          }

          #printable-invoice .company-divider td.company-right {
            padding-left: 16px !important;
          }

          #printable-invoice .grand-total-row {
            border-top: 1px solid #000 !important;
          }

          #printable-invoice .signatory-line {
            border-top: 1px solid #000 !important;
          }

          #printable-invoice .invoice-meta-row {
            outline: 1px solid #000 !important;
            margin-bottom: 20px !important;
            font-size: 13px !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }

          #printable-invoice .invoice-meta-row .meta-row-1 {
            display: flex !important;
            justify-content: space-between !important;
            border-bottom: 1px solid #000 !important;
            padding: 8px 14px !important;
          }

          #printable-invoice .invoice-meta-row table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          #printable-invoice .invoice-meta-row td {
            vertical-align: top !important;
          }

          #printable-invoice {
            font-size: 15px !important;
          }

          #printable-invoice .company-divider h1 {
            font-size: 26px !important;
          }

          #printable-invoice table {
            font-size: 15px !important;
          }

          #printable-invoice .invoice-meta-row {
            font-size: 15px !important;
          }

          #printable-invoice .grand-total-row {
            font-size: 18px !important;
          }
          #printable-invoice table th,
          #printable-invoice table td {
            border-left: 1px solid #000 !important;
            border-right: 1px solid #000 !important;
          }

          #printable-invoice table th:first-child,
          #printable-invoice table td:first-child {
            border-left: none !important;
          }

          #printable-invoice table th:last-child,
          #printable-invoice table td:last-child {
            border-right: none !important;
          }
        }
      `}} />
    </MainLayout>
  )
}

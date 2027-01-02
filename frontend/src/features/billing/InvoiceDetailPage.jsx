import ReceiptHistory from './ReceiptHistory'
import { receiptNotice } from './saveNotice'
import { submitOnce } from './submitOnce'
import { historicalSettings } from './historicalSettings'
import { billingToday, receiptRemainder } from './billingMath'
import { useScreenLoad } from '../../hooks/useScreenLoad'
import { useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Printer, Trash2, Edit, CreditCard, Download } from 'lucide-react'
import api from '../../services/api'
import toast from 'react-hot-toast'
import MainLayout from '../../layouts/MainLayout'
import BottomSheet from '../../components/BottomSheet'
import InvoicePrintTemplate from './InvoicePrintTemplate'
import {
  getIndividualInvoiceTitle,
  getIndividualInvoiceFilename,
  buildInvoicePdfDocument,
  downloadPdfDocument,
  printPdfDocumentOnMobile,
  diagnoseWebShare,
  createShareablePdfFile,
  sharePdfFile,
  isMobileDevice,
  canInlinePreviewPdf,
} from '../../utils/invoicePdf'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState(null)
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [voiding, setVoiding] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [printingMobilePdf, setPrintingMobilePdf] = useState(false)
  const [sharingPdf, setSharingPdf] = useState(false)
  const [readySharePdf, setReadySharePdf] = useState(null) // { file, fileName, title, pdf }
  const [shareFailureReason, setShareFailureReason] = useState('')

  // Payment form states
  const [showPaymentSheet, setShowPaymentSheet] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentDate: billingToday(),
    paymentMode: 'NEFT',
    notes: ''
  })
  const [savingPayment, setSavingPayment] = useState(false)

  const fetchData = useCallback(async (signal) => {
    try {
      const invRes = await api.get('/invoices/' + id, { signal })
      const bill = invRes.data.data
      const company = await historicalSettings([bill], signal)
      if (signal?.aborted) return
      if (!company) return navigate('/billing')
      setReadySharePdf(null)
      setInvoice(bill)
      setSettings(company)
    } catch {
      if (signal?.aborted) return
      toast.error('Failed to load invoice details')
      navigate('/billing')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [id, navigate])

  useScreenLoad(fetchData, id)

  const handleVoid = async () => {
    const reason = window.prompt("Enter reason for voiding this invoice:")
    if (!reason) return

    setVoiding(true)
    try {
      await api.post(`/invoices/${id}/void`, { reason, version: invoice.updatedAt })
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
      const result = await submitOnce('/payments', {
        customerId: invoice.customerId,
        invoiceId: invoice._id,
        amount: amt,
        paymentDate: paymentForm.paymentDate,
        paymentMode: paymentForm.paymentMode,
        notes: paymentForm.notes
      })
      const [level, message] = receiptNotice(result)
      toast[level](message)
      setShowPaymentSheet(false)
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment')
    } finally {
      setSavingPayment(false)
    }
  }

  const openPaymentSheet = () => {
    setPaymentForm({
      amount: receiptRemainder(invoice),
      paymentDate: billingToday(),
      paymentMode: 'NEFT',
      notes: ''
    })
    setShowPaymentSheet(true)
  }

  if (loading) return <MainLayout title="Invoice Details"><div className="page-content">Loading...</div></MainLayout>
  if (!invoice) return null

  const isMobile = isMobileDevice()

  const handleDownloadPdf = async () => {
    if (!invoice || downloadingPdf) return
    setDownloadingPdf(true)
    try {
      const fileName = getIndividualInvoiceFilename(invoice)
      const printableEl = document.getElementById('printable-invoice')
      const pdf = await buildInvoicePdfDocument(invoice, settings, {
        title: fileName,
        sourceElement: printableEl,
      })
      const result = await downloadPdfDocument(pdf, fileName)
      if (result.method === 'open') {
        toast.success(`Opened ${fileName}. Use browser Save/Share to store the file.`)
      } else if (result.method !== 'cancelled') {
        toast.success(`Downloaded ${fileName}`)
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to generate PDF')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handlePrint = async () => {
    if (!invoice) return

    // Preserve exact laptop/desktop Print implementation
    if (!isMobileDevice()) {
      const originalTitle = document.title
      document.title = getIndividualInvoiceTitle(invoice)
      const restoreTitle = () => {
        document.title = originalTitle
      }
      window.addEventListener('afterprint', restoreTitle, { once: true })
      window.print()
      return
    }

    // Mobile-only Print: generate exact invoice PDF (no ERP URL or webpage headers)
    if (printingMobilePdf) return
    setPrintingMobilePdf(true)
    const previewWindow = canInlinePreviewPdf() ? window.open('', '_blank') : null
    try {
      const fileName = getIndividualInvoiceFilename(invoice)
      const printableEl = document.getElementById('printable-invoice')
      const pdf = await buildInvoicePdfDocument(invoice, settings, {
        title: getIndividualInvoiceTitle(invoice),
        sourceElement: printableEl,
      })
      const result = await printPdfDocumentOnMobile(pdf, fileName, { previewWindow })
      if (result.method === 'preview') {
        toast.success(`Opened ${fileName} preview — use the PDF viewer's Print option.`)
      } else if (result.method !== 'cancelled') {
        toast.success(`Saved ${fileName} — open it from Downloads/PDF viewer and tap Print.`)
      }
    } catch (err) {
      if (previewWindow && !previewWindow.closed) {
        previewWindow.close()
      }
      toast.error(err?.message || 'Failed to prepare PDF for printing')
    } finally {
      setPrintingMobilePdf(false)
    }
  }

  const handleWhatsAppShare = async () => {
    if (!invoice || sharingPdf) return

    const diag = diagnoseWebShare()
    if (!diag.secureContext || !diag.hasShare || !diag.hasCanShare) {
      toast('File sharing is unavailable here. Downloading the PDF to share manually.')
      return handleDownloadPdf()
    }

    setSharingPdf(true)
    setShareFailureReason('')
    try {
      const fileName = getIndividualInvoiceFilename(invoice)
      const title = getIndividualInvoiceTitle(invoice)
      const printableEl = document.getElementById('printable-invoice')
      const pdf = await buildInvoicePdfDocument(invoice, settings, {
        title,
        sourceElement: printableEl,
      })
      const file = createShareablePdfFile(pdf, fileName)
      const result = await sharePdfFile(file, { title })

      if (result.status === 'shared' || result.status === 'cancelled') {
        setReadySharePdf(null)
        return
      }

      if (result.status === 'needs-activation') {
        // Two-step fallback: PDF is already built; second tap invokes navigator.share synchronously
        setReadySharePdf({ file, fileName, title, pdf })
        setShareFailureReason('')
        return
      }

      const detail = result.errorName ? `${result.errorName}: ${result.reason}` : result.reason
      setReadySharePdf({ file, fileName, title, pdf })
      setShareFailureReason(detail)
      toast.error(detail)
    } catch (err) {
      toast.error(`${err?.name || 'Error'}: ${err?.message || 'Failed to prepare PDF for sharing'}`)
    } finally {
      setSharingPdf(false)
    }
  }

  const handleConfirmSecondTapShare = async () => {
    if (!readySharePdf) return
    const { file, title } = readySharePdf
    const result = await sharePdfFile(file, { title })
    if (result.status === 'shared' || result.status === 'cancelled') {
      setReadySharePdf(null)
      setShareFailureReason('')
      return
    }
    const detail = result.errorName ? `${result.errorName}: ${result.reason}` : result.reason
    setShareFailureReason(detail)
    toast.error(detail)
  }

  return (
    <MainLayout title={`Invoice ${invoice.invoiceNumber}`} showBack={true} onBack={() => navigate('/billing')}>
      <div className="page-content invoice-page-content">

        <ReceiptHistory key={invoice._id + invoice.updatedAt} invoice={invoice} refresh={fetchData} />
        {/* Printable Area — wrapped so wide invoice tables scroll horizontally on narrow phones instead of overflowing the page */}
        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <InvoicePrintTemplate id="printable-invoice" invoice={invoice} settings={settings} />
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
          <button
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
          >
            <Download size={18} style={{ marginRight: '6px' }} />
            {downloadingPdf ? 'Generating PDF...' : 'Download PDF'}
          </button>
          <button
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={handlePrint}
            disabled={printingMobilePdf}
          >
            <Printer size={18} style={{ marginRight: '6px' }} />
            {printingMobilePdf ? 'Preparing...' : 'Print'}
          </button>
          {isMobile && (
            <button
              onClick={handleWhatsAppShare}
              disabled={sharingPdf}
              style={{
                flex: 1,
                background: '#25D366',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: sharingPdf ? 'not-allowed' : 'pointer',
                opacity: sharingPdf ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {sharingPdf ? 'Preparing...' : 'Share via WhatsApp'}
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

      {/* Two-step Share PDF Sheet (preserves fresh user tap activation for navigator.share) */}
      <BottomSheet
        isOpen={Boolean(readySharePdf)}
        onClose={() => {
          setReadySharePdf(null)
          setShareFailureReason('')
        }}
        title="Share Invoice PDF"
      >
        {readySharePdf && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ padding: '12px', background: '#F9FAFB', borderRadius: '10px', border: '1px solid #E5E7EB' }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#111827', wordBreak: 'break-word' }}>
                {readySharePdf.fileName}
              </div>
              <div style={{ fontSize: '12px', color: '#6B7280', marginTop: '4px' }}>
                PDF ready ({Math.max(1, Math.round(readySharePdf.file.size / 1024))} KB)
              </div>
            </div>

            {shareFailureReason ? (
              <div style={{ fontSize: '13px', color: '#DC2626', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', padding: '10px' }}>
                {shareFailureReason}
              </div>
            ) : (
              <div style={{ fontSize: '13px', color: '#4B5563' }}>
                Tap below to open the device share sheet and choose WhatsApp.
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmSecondTapShare}
              style={{
                width: '100%',
                background: '#25D366',
                color: '#ffffff',
                border: 'none',
                borderRadius: '10px',
                padding: '12px',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Share PDF Now
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                try {
                  await downloadPdfDocument(readySharePdf.pdf, readySharePdf.fileName)
                  toast.success(`Downloaded ${readySharePdf.fileName}`)
                  setReadySharePdf(null)
                } catch (err) {
                  toast.error(err?.message || 'Failed to download PDF')
                }
              }}
            >
              Download PDF Instead
            </button>
          </div>
        )}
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

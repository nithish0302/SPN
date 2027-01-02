import { flushSync } from 'react-dom'
import React from 'react'
import { createRoot } from 'react-dom/client'
import InvoicePrintTemplate from '../features/billing/InvoicePrintTemplate'

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

// Exact @page A4 portrait geometry used by browser Print (InvoiceDetailPage.jsx)
const A4_MARGIN_TOP_MM = 10
const A4_MARGIN_BOTTOM_MM = 10
const A4_MARGIN_LEFT_MM = 12
const A4_MARGIN_RIGHT_MM = 12
const PRINTABLE_WIDTH_PX = 703 // (210mm - 24mm) at 96 DPI = 702.99px

/**
 * Mirrors the exact @media print stylesheet from InvoiceDetailPage.jsx so that
 * offscreen/cloned DOM captures for Download PDF and Monthly Combined PDF
 * render identically to browser Print.
 */
const PRINT_MIRROR_CSS = `
  .pdf-print-host #printable-invoice {
    position: static !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 16px !important;
    border: 1px solid #000 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    background: #ffffff !important;
    color: #000000 !important;
    font-size: 15px !important;
    box-sizing: border-box !important;
  }

  .pdf-print-host #printable-invoice > div:first-child > span {
    display: inline-block !important;
    line-height: 1.2 !important;
    padding: 1px 16px 6px !important;
  }

  .pdf-print-host #printable-invoice table {
    display: table !important;
    width: 100% !important;
    border-collapse: collapse !important;
    font-size: 15px !important;
  }

  .pdf-print-host #printable-invoice td {
    display: table-cell !important;
  }

  .pdf-print-host #printable-invoice .company-header-table {
    display: table !important;
    width: 100% !important;
  }

  .pdf-print-host #printable-invoice .company-divider {
    border-bottom: 2px solid #000 !important;
  }

  .pdf-print-host #printable-invoice .company-left {
    display: table-cell !important;
    width: 60% !important;
    border-right: 1px solid #000 !important;
    border-top: none !important;
    margin-top: 0 !important;
    padding-top: 6px !important;
    padding-bottom: 12px !important;
    padding-right: 16px !important;
  }

  .pdf-print-host #printable-invoice .company-right {
    display: table-cell !important;
    width: 40% !important;
    text-align: left !important;
    padding-left: 16px !important;
    padding-top: 6px !important;
    padding-bottom: 12px !important;
    border-top: none !important;
    margin-top: 0 !important;
  }

  .pdf-print-host #printable-invoice .company-divider h1 {
    font-size: 26px !important;
  }

  /* html2canvas skips CSS outline, so mirror outline: 1px solid #000 with a 1px border */
  .pdf-print-host #printable-invoice .invoice-meta-row {
    outline: none !important;
    border: 1px solid #000 !important;
    margin-bottom: 20px !important;
    font-size: 15px !important;
    width: 100% !important;
    box-sizing: border-box !important;
  }

  .pdf-print-host #printable-invoice .invoice-meta-row table {
    display: table !important;
    width: 100% !important;
    border-collapse: collapse !important;
  }

  .pdf-print-host #printable-invoice .invoice-meta-row td {
    display: table-cell !important;
    width: 50% !important;
    vertical-align: top !important;
    border-right: 1px solid #000 !important;
    border-bottom: none !important;
    word-break: normal !important;
    overflow-wrap: anywhere;
  }

  .pdf-print-host #printable-invoice .invoice-meta-row td:last-child {
    border-right: none !important;
  }

  .pdf-print-host #printable-invoice thead tr,
  .pdf-print-host #printable-invoice thead tr th {
    border-top: 1px solid #000 !important;
    border-bottom: 1px solid #000 !important;
  }

  .pdf-print-host #printable-invoice tbody tr {
    border-bottom: 1px solid #ccc !important;
  }

  .pdf-print-host #printable-invoice tbody tr:last-child {
    border-top: 2px solid #000 !important;
    border-bottom: none !important;
  }

  .pdf-print-host #printable-invoice table th,
  .pdf-print-host #printable-invoice table td {
    border-left: 1px solid #000 !important;
    border-right: 1px solid #000 !important;
  }

  .pdf-print-host #printable-invoice table th:first-child,
  .pdf-print-host #printable-invoice table td:first-child {
    border-left: none !important;
  }

  .pdf-print-host #printable-invoice table th:last-child,
  .pdf-print-host #printable-invoice table td:last-child {
    border-right: none !important;
  }

  .pdf-print-host #printable-invoice .grand-total-row {
    border-top: 1px solid #000 !important;
    font-size: 18px !important;
  }

  .pdf-print-host #printable-invoice .signatory-line {
    border-top: 1px solid #000 !important;
  }
`

/**
 * Returns the previous calendar month (1-12) and 4-digit year relative to `refDate`.
 * Example: Jan 2027 -> { month: 12, year: 2026 }.
 */
export function getPreviousCalendarMonth(refDate = new Date()) {
  const m = refDate.getMonth() // 0..11
  const y = refDate.getFullYear()
  if (m === 0) {
    return { month: 12, year: y - 1 }
  }
  return { month: m, year: y }
}

/**
 * Sanitizes only filename-invalid characters while preserving normal spaces.
 */
export function sanitizeFilenameSegment(value, fallback = 'Customer') {
  if (typeof value !== 'string') return fallback
  const withoutControlChars = Array.from(value, (char) =>
    char.charCodeAt(0) < 32 ? ' ' : char
  ).join('')
  const cleaned = withoutControlChars
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
  return cleaned || fallback
}

export function extractInvoiceBillNumber(invoiceNumber) {
  if (!invoiceNumber || typeof invoiceNumber !== 'string') return 'Invoice'
  const parts = invoiceNumber.split('/').map(s => s.trim()).filter(Boolean)
  const last = parts.length > 0 ? parts[parts.length - 1] : invoiceNumber
  return sanitizeFilenameSegment(last, 'Invoice')
}

export function getInvoiceMonthYearParts(dateInput) {
  if (!dateInput) return { month: '00', year2: '00' }
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return { month: '00', year2: '00' }
  const month = String(d.getUTCMonth() + 1).padStart(2, '0')
  const year2 = String(d.getUTCFullYear()).slice(-2)
  return { month, year2 }
}

/**
 * Original individual invoice title / filename base (no .pdf extension):
 * `<Invoice Number> <MM> <YY> <Customer Company Name>`
 * Example: `36 10 26 MURUGAN TEX`
 */
export function getIndividualInvoiceTitle(invoice) {
  const billNo = extractInvoiceBillNumber(invoice?.invoiceNumber)
  const { month, year2 } = getInvoiceMonthYearParts(invoice?.date)
  const customerRaw = invoice?.customerSnapshot?.name || invoice?.customerName || 'Customer'
  const customer = sanitizeFilenameSegment(customerRaw, 'Customer')
  return `${billNo} ${month} ${year2} ${customer}`
}

/**
 * Individual invoice PDF filename:
 * e.g. `36 10 26 MURUGAN TEX.pdf`
 */
export function getIndividualInvoiceFilename(invoice) {
  return `${getIndividualInvoiceTitle(invoice)}.pdf`
}

/**
 * Monthly combined PDF filename:
 * e.g. `SPN_TEX_Invoices_November_2026.pdf`
 */
export function getMonthlyExportFilename(month, year) {
  const monthName = MONTH_NAMES[Number(month) - 1] || 'Month'
  return `SPN_TEX_Invoices_${monthName}_${year}.pdf`
}

/**
 * Custom range combined PDF filename:
 * e.g. `SPN_TEX_Invoices_2026-11-10_to_2026-12-05.pdf`
 */
export function getCustomRangeExportFilename(fromDate, toDate) {
  const safeFrom = sanitizeFilenameSegment(String(fromDate || ''), 'from').replace(/\s+/g, '_')
  const safeTo = sanitizeFilenameSegment(String(toDate || ''), 'to').replace(/\s+/g, '_')
  return `SPN_TEX_Invoices_${safeFrom}_to_${safeTo}.pdf`
}

async function waitForNextPaint() {
  // Background tabs can suspend animation frames indefinitely.
  await new Promise(resolve => {
    const timer = setTimeout(resolve, 300)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      clearTimeout(timer)
      resolve()
    }))
  })
  if (document.fonts) await document.fonts.ready
}

function collectRowBreakPositionsPx(targetEl, scale = 2) {
  const rootRect = targetEl.getBoundingClientRect()
  const candidates = new Set([0])
  const blocks = targetEl.querySelectorAll('tr, .invoice-meta-row, .grand-total-row')
  blocks.forEach((el) => {
    const rect = el.getBoundingClientRect()
    const bottomPx = Math.round((rect.bottom - rootRect.top) * scale)
    if (bottomPx > 0) candidates.add(bottomPx)
  })
  return Array.from(candidates).sort((a, b) => a - b)
}

async function renderInvoiceToCanvas(invoice, settings, html2canvas, sourceElement = null, onTile) {
  const host = document.createElement('div')
  host.className = 'pdf-print-host'
  host.style.cssText = `
    position: fixed;
    left: -100000px;
    top: 0;
    width: ${PRINTABLE_WIDTH_PX}px;
    background: #FFFFFF;
    z-index: -1;
    pointer-events: none;
  `

  const styleEl = document.createElement('style')
  styleEl.textContent = PRINT_MIRROR_CSS
  host.appendChild(styleEl)

  const mountNode = document.createElement('div')
  host.appendChild(mountNode)
  document.body.appendChild(host)

  let root = null
  try {
    if (sourceElement) {
      const clone = sourceElement.cloneNode(true)
      clone.id = 'printable-invoice'
      mountNode.appendChild(clone)
    } else {
      root = createRoot(mountNode)
      flushSync(() => root.render(
        React.createElement(InvoicePrintTemplate, {
          id: 'printable-invoice',
          invoice,
          settings,
          className: 'card',
        })
      ))
    }

    await waitForNextPaint()
    const target = mountNode.querySelector('#printable-invoice') || mountNode.firstElementChild
    if (!target) {
      throw new Error('Failed to mount printable invoice DOM')
    }

    // Keep unusually long invoices under mobile canvas limits.
    const height = Math.ceil(target.getBoundingClientRect().height)
    if (!height) throw new Error('Invoice did not finish rendering. Retry PDF export.')
    const scale = height > 5000 ? 1.5 : Math.min(2, Math.sqrt(15000000 / (PRINTABLE_WIDTH_PX * height)))
    const breaks = collectRowBreakPositionsPx(target, scale)
    const tileLimit = 5000
    for (let y = 0; y < height;) {
      const limit = Math.min(y + tileLimit, height)
      const rowEnd = breaks.filter(bp => bp > (y + 100) * scale && bp <= limit * scale).pop()
      const end = limit < height && rowEnd ? Math.ceil(rowEnd / scale) : limit
      const canvas = await html2canvas(target, {
        scale, y, height: end - y, useCORS: true, width: PRINTABLE_WIDTH_PX,
        windowWidth: PRINTABLE_WIDTH_PX, backgroundColor: '#FFFFFF',
      })
      try {
        if (!canvas.width || !canvas.height) throw new Error('Could not render invoice. Retry PDF export.')
        onTile(canvas, breaks.map(bp => bp - Math.round(y * scale)))
      } finally {
        canvas.width = 0
        canvas.height = 0
      }
      y = end
    }
  } finally {
    if (root) root.unmount()
    if (host.parentNode) {
      host.parentNode.removeChild(host)
    }
  }
}

/**
 * Appends a single invoice canvas inside A4 portrait printable bounds (10mm top/bottom,
 * 12mm left/right) matching @page { size: A4 portrait; margin: 10mm 12mm; }.
 * For multi-page invoices, splits cleanly at table row boundaries so lines aren't clipped.
 */
function appendInvoiceCanvasToPdf(pdf, canvas, breakPointsPx, isFirstDocument) {
  const pageWidthMm = pdf.internal.pageSize.getWidth()
  const pageHeightMm = pdf.internal.pageSize.getHeight()
  const contentWidthMm = pageWidthMm - A4_MARGIN_LEFT_MM - A4_MARGIN_RIGHT_MM
  const contentHeightMm = pageHeightMm - A4_MARGIN_TOP_MM - A4_MARGIN_BOTTOM_MM

  const pxPerMm = canvas.width / contentWidthMm
  const maxSliceHeightPx = Math.max(1, Math.floor(contentHeightMm * pxPerMm))

  if (canvas.height <= maxSliceHeightPx + 2) {
    if (!isFirstDocument) {
      pdf.addPage()
    }
    const imgData = canvas.toDataURL('image/png')
    const renderedHeightMm = Math.min(contentHeightMm, (canvas.height * contentWidthMm) / canvas.width)
    pdf.addImage(
      imgData,
      'PNG',
      A4_MARGIN_LEFT_MM,
      A4_MARGIN_TOP_MM,
      contentWidthMm,
      renderedHeightMm,
      undefined,
      'FAST'
    )
    return
  }

  let offsetY = 0
  let sliceIndex = 0
  while (offsetY < canvas.height) {
    if (!isFirstDocument || sliceIndex > 0) {
      pdf.addPage()
    }

    const maxEnd = Math.min(canvas.height, offsetY + maxSliceHeightPx)
    let sliceEnd = maxEnd
    if (maxEnd < canvas.height && Array.isArray(breakPointsPx) && breakPointsPx.length > 0) {
      const cleanBreak = breakPointsPx.filter((bp) => bp > offsetY + 80 && bp <= maxEnd).pop()
      if (cleanBreak) {
        sliceEnd = cleanBreak
      }
    }

    const sliceHeightPx = Math.max(1, sliceEnd - offsetY)
    const sliceCanvas = document.createElement('canvas')
    sliceCanvas.width = canvas.width
    sliceCanvas.height = sliceHeightPx

    const ctx = sliceCanvas.getContext('2d')
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height)
    ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx)

    const sliceImgData = sliceCanvas.toDataURL('image/png')
    const sliceHeightMm = (sliceHeightPx * contentWidthMm) / canvas.width
    pdf.addImage(
      sliceImgData,
      'PNG',
      A4_MARGIN_LEFT_MM,
      A4_MARGIN_TOP_MM,
      contentWidthMm,
      sliceHeightMm,
      undefined,
      'FAST'
    )

    sliceCanvas.width = 0
    sliceCanvas.height = 0
    offsetY = sliceEnd
    sliceIndex += 1
  }
}

export async function buildInvoicePdfDocument(invoices, settings, { title, onProgress, sourceElement } = {}) {
  const list = Array.isArray(invoices) ? invoices : [invoices]
  if (list.length === 0) {
    throw new Error('No invoices to export')
  }

  const [{ jsPDF }, html2canvasModule] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ])
  const html2canvas = html2canvasModule.default

  const pdf = new jsPDF('p', 'mm', 'a4')
  if (title) {
    pdf.setProperties({ title: title.replace(/\.pdf$/i, '') })
  }

  for (let i = 0; i < list.length; i++) {
    if (onProgress) onProgress(i + 1, list.length)
    const activeSource = i === 0 && list.length === 1 ? sourceElement : null
    const startPage = i === 0 ? 1 : pdf.getNumberOfPages() + 1
    let first = i === 0
    await renderInvoiceToCanvas(list[i], settings, html2canvas, activeSource, (canvas, breaks) => {
      appendInvoiceCanvasToPdf(pdf, canvas, breaks, first)
      first = false
    })
    const endPage = pdf.getNumberOfPages()
    for (let page = startPage + 1; page <= endPage; page++) {
      pdf.setPage(page)
      pdf.setFontSize(9)
      const stamp = list[i].status === 'voided' ? 'VOIDED ' : ''
      pdf.text(stamp + 'Invoice ' + list[i].invoiceNumber + '   |   ' +
        (page - startPage + 1) + ' / ' + (endPage - startPage + 1), A4_MARGIN_LEFT_MM, 7)
    }
    if (i % 5 === 4) await new Promise(resolve => setTimeout(resolve, 0))
  }

  return pdf
}

function toPdfBlob(pdf) {
  const raw = pdf.output('blob')
  return raw.type === 'application/pdf' ? raw : new Blob([raw], { type: 'application/pdf' })
}

export function isAndroidDevice() {
  if (typeof navigator === 'undefined') return false
  return /\bAndroid\b/i.test(navigator.userAgent)
}

export function isIosDevice() {
  if (typeof navigator === 'undefined') return false
  return /iP(ad|hone|od)/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/**
 * Detects actual mobile/tablet devices (never using viewport width alone so
 * resizing a laptop/desktop browser preserves desktop Print behavior).
 */
export function isMobileDevice() {
  if (typeof navigator === 'undefined') return false
  if (navigator.userAgentData?.mobile === true) return true
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    isIosDevice()
}

/**
 * Android Chrome displays generic "document" titles when previewing unnamed
 * `blob:` URLs inside its inline PDF viewer / print spooler, so avoid
 * inline blob previews on Android and instead trigger a named download.
 */
export function canInlinePreviewPdf() {
  return isIosDevice() && !isAndroidDevice()
}

/**
 * Mobile-only Print handler:
 * - On Android Chrome: downloads the explicitly named PDF file so the Downloads
 *   notification and PDF viewer show the real invoice filename instead of "document".
 * - On iOS Safari: opens the generated PDF in Safari's viewer for printing.
 */
export async function printPdfDocumentOnMobile(pdf, filename, { previewWindow } = {}) {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`
  const titleWithoutExt = safeName.replace(/\.pdf$/i, '')
  const pdfBlob = toPdfBlob(pdf)

  if (canInlinePreviewPdf()) {
    const targetWin = previewWindow && !previewWindow.closed ? previewWindow : window.open('', '_blank')
    if (targetWin && !targetWin.closed) {
      const blobUrl = URL.createObjectURL(pdfBlob)
      try {
        targetWin.document.title = titleWithoutExt
      } catch {
        // Ignore cross-context title assignment failures
      }
      targetWin.location.replace(blobUrl)
      setTimeout(() => URL.revokeObjectURL(blobUrl), 180000)
      return { method: 'preview', filename: safeName }
    }
  }

  if (previewWindow && !previewWindow.closed) {
    previewWindow.close()
  }

  return await downloadPdfDocument(pdf, safeName)
}

/**
 * Triggers a direct PDF download using an explicit `application/pdf` Blob and
 * anchor `download` attribute, deferring `URL.revokeObjectURL` so mobile
 * browsers retain the intended filename instead of `temp-xxxxx.pdf`.
 */
export async function downloadPdfDocument(pdf, filename) {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`
  const pdfBlob = toPdfBlob(pdf)
  const supportsAnchorDownload =
    typeof document !== 'undefined' && 'download' in HTMLAnchorElement.prototype

  if (supportsAnchorDownload && !isIosDevice()) {
    const blobUrl = URL.createObjectURL(pdfBlob)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = safeName
    anchor.rel = 'noopener'
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000)
    return { method: 'anchor', filename: safeName }
  }

  if (typeof File !== 'undefined' && navigator.share) {
    const file = new File([pdfBlob], safeName, { type: 'application/pdf' })
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: safeName })
        return { method: 'share', filename: safeName }
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { method: 'cancelled', filename: safeName }
        }
      }
    }
  }

  if (supportsAnchorDownload) {
    const blobUrl = URL.createObjectURL(pdfBlob)
    const anchor = document.createElement('a')
    anchor.href = blobUrl
    anchor.download = safeName
    anchor.rel = 'noopener'
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000)
    return { method: 'anchor', filename: safeName }
  }

  const fallbackUrl = URL.createObjectURL(pdfBlob)
  const opened = window.open(fallbackUrl, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(fallbackUrl), 60000)
  if (!opened) {
    throw new Error('This browser blocked the PDF download popup. Please allow popups or use Share.')
  }
  return { method: 'open', filename: safeName }
}

export function diagnoseWebShare() {
  const secureContext = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false
  const hasShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  const hasCanShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
  const hasFileCtor = typeof File !== 'undefined'
  return { secureContext, hasShare, hasCanShare, hasFileCtor }
}

export function createShareablePdfFile(pdf, filename) {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`
  const pdfBlob = toPdfBlob(pdf)
  if (!pdfBlob || pdfBlob.size <= 0) {
    throw new Error('Generated PDF is empty (0 bytes)')
  }
  if (typeof File === 'undefined') {
    throw new Error('File constructor is unsupported in this browser')
  }
  const file = new File([pdfBlob], safeName, { type: 'application/pdf' })
  if (!file || file.size <= 0) {
    throw new Error('Failed to create non-empty PDF File object')
  }
  return file
}

/**
 * Invokes navigator.share({ files: [file], title }) with explicit diagnostics
 * and typed failure classification so errors or expired user activations are
 * never silently swallowed.
 */
export async function sharePdfFile(file, { title } = {}) {
  const diag = diagnoseWebShare()

  if (!diag.secureContext) {
    return {
      status: 'insecure-context',
      diagnostics: diag,
      reason: 'Web Share API requires HTTPS (or localhost). Open this app over HTTPS to share PDFs.',
    }
  }

  if (!diag.hasShare) {
    return {
      status: 'unsupported',
      diagnostics: diag,
      reason: 'navigator.share is unavailable in this browser.',
    }
  }

  if (!diag.hasCanShare) {
    return {
      status: 'unsupported',
      diagnostics: diag,
      reason: 'navigator.canShare is unavailable in this browser.',
    }
  }

  try {
    const canShareFiles = navigator.canShare({ files: [file] })
    if (!canShareFiles) {
      return {
        status: 'files-unsupported',
        diagnostics: diag,
        reason: 'This browser reported navigator.canShare({ files }) === false for PDF attachments.',
      }
    }
  } catch (err) {
    return {
      status: 'error',
      errorName: err?.name || 'Error',
      diagnostics: diag,
      reason: err?.message || 'navigator.canShare({ files }) threw an error.',
    }
  }

  if (typeof navigator.userActivation !== 'undefined' && navigator.userActivation.isActive === false) {
    return {
      status: 'needs-activation',
      diagnostics: diag,
      reason: 'User tap activation expired while building the PDF.',
    }
  }

  const shareTitle = (title || file.name).replace(/\.pdf$/i, '')
  try {
    await navigator.share({ files: [file], title: shareTitle })
    return { status: 'shared', filename: file.name, diagnostics: diag }
  } catch (err) {
    const errorName = err?.name || 'Error'
    if (errorName === 'AbortError') {
      return { status: 'cancelled', filename: file.name, diagnostics: diag }
    }
    if (errorName === 'NotAllowedError') {
      return {
        status: 'needs-activation',
        errorName,
        diagnostics: diag,
        reason: err?.message || 'Share permission / user gesture expired.',
      }
    }
    return {
      status: 'error',
      errorName,
      diagnostics: diag,
      reason: err?.message || `${errorName} while calling navigator.share()`,
    }
  }
}

/**
 * Convenience wrapper used by callers that have a jsPDF instance and want direct
 * Web Share handling without silently hiding failures.
 */
export async function sharePdfDocument(pdf, filename) {
  const file = createShareablePdfFile(pdf, filename)
  return await sharePdfFile(file, { title: filename.replace(/\.pdf$/i, '') })
}

function numberToWords(num) {
  if (num === 0) return 'Zero'
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ']
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  if ((num = num.toString()).length > 9) return 'overflow'
  const n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/)
  if (!n) return ''
  let str = ''
  str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : ''
  str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : ''
  str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : ''
  str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : ''
  str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : ''
  return str.trim() + ' Only'
}

// Breaks an address into printable lines, splitting only at comma
// boundaries (never mid-word) and packing comma-separated segments greedily
// so no line runs much past ~48 characters.
function wrapAddressLines(address, maxLineLength = 48) {
  if (!address) return []
  const parts = address.split(',').map(s => s.trim()).filter(Boolean)
  if (parts.length <= 1) {
    return [address.trim()]
  }

  const lines = []
  let current = ''
  parts.forEach((part) => {
    const candidate = current ? `${current}, ${part}` : part
    if (current && candidate.length > maxLineLength) {
      lines.push(`${current},`)
      current = part
    } else {
      current = candidate
    }
  })
  if (current) lines.push(current)
  return lines
}

function formatUtcSlashDate(dateInput) {
  if (!dateInput) return '—'
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return '—'
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const yyyy = d.getUTCFullYear()
  return `${dd}/${mm}/${yyyy}`
}

/**
 * Pure invoice document component preserving the exact A4 printable layout,
 * typography, black/white styling, calculations, and VOIDED stamp.
 * Unaffected by the application theme.
 */
export default function InvoicePrintTemplate({ invoice, settings, id, className = 'card', style = {} }) {
  if (!invoice) return null

  const items = invoice.items || []

  return (
    <div
      id={id}
      className={className}
      style={{
        padding: '24px',
        background: '#FFFFFF',
        color: '#000',
        minWidth: '600px',
        ...style,
      }}
    >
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
                <strong>Date:</strong> {formatUtcSlashDate(invoice.date)}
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
          {items.map((item, i) => (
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
              {items.reduce((s, i) => s + i.quantity, 0)}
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
        <div style={{ width: '50%' }}>
          <p style={{ margin: '0 0 4px', fontWeight: 'bold' }}>Bank Details:</p>
          <p style={{ margin: '0 0 2px' }}>Bank Name: {settings?.bankName || ''}</p>
          <p style={{ margin: '0 0 2px' }}>A/C Name: {settings?.bankAccountHolder || 'SPN TEX'}</p>
          <p style={{ margin: '0 0 2px' }}>A/C No: {settings?.bankAccountNo || ''}</p>
          <p style={{ margin: '0 0 2px' }}>IFSC: {settings?.bankIfsc || ''}</p>
          <p style={{ margin: '0 0 2px' }}>Branch: {settings?.bankBranch || ''}</p>
        </div>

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
  )
}

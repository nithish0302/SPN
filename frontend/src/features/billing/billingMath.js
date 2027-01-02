function numberToWords(num) {
  if (num === 0) return 'Zero'
  const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ']
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  if (num >= 1e9) {
    const crores = numberToWords(Math.floor(num / 1e7)).replace(/ Only$/, '')
    return crores + ' Crore ' + (num % 1e7 ? numberToWords(num % 1e7) : 'Only')
  }
  num = num.toString()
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

export function amountInWords(total) {
  const minor = Math.round(total * 100)
  const words = numberToWords(Math.floor(minor / 100)).replace(/ Only$/, '')
  const paise = minor % 100
  if (!paise) return words + ' Only'
  return words + ' and ' + numberToWords(paise).replace(/ Only$/, '') +
    (paise === 1 ? ' Paisa Only' : ' Paise Only')
}

// Match invoice.service.js: round each component before summing.
export function invoiceTotals(rows) {
  const subtotal = rows.reduce((sum, row) =>
    sum + Number(row.quantity || 0) * Math.round(Number(row.rate || 0) * 100), 0)
  // 2.5% = 1/40. Round each tax half up to one paisa.
  const tax = Math.floor((subtotal + 20) / 40)
  return { subTotal: subtotal / 100, sgstAmount: tax / 100,
    cgstAmount: tax / 100, totalAmount: (subtotal + 2 * tax) / 100 }
}

export function billingToday(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(now)
}

export function invoiceLineError(row) {
  if (!row.towelTypeId) return 'Select a towel type'
  if (typeof row.description !== 'string' || !row.description.trim()) return 'Description is required'
  if (typeof row.hsnCode !== 'string' || !row.hsnCode.trim()) return 'HSN Code is required'
  const quantity = Number(row.quantity)
  if (!/^\d+$/.test(String(row.quantity)) || !Number.isSafeInteger(quantity) || quantity <= 0) {
    return 'Quantity must be a positive whole number'
  }
  const rate = Number(row.rate)
  if (!/^\d+(\.\d{1,2})?$/.test(String(row.rate)) || rate <= 0) {
    return 'Enter a positive rate with up to two decimals'
  }
  if (!Number.isSafeInteger(quantity * Math.round(rate * 100))) return 'Line amount is too large'
  return null
}

// Subtract integer paise so the receipt input always satisfies its 0.01 step.
export function receiptRemainder({ totalAmount, totalPaid = 0 }) {
  const due = Math.round(totalAmount * 100) - Math.round(totalPaid * 100)
  return Number.isSafeInteger(due) && due > 0 ? (due / 100).toFixed(2) : ''
}

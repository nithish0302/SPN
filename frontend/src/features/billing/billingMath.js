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
  const subTotal = Number(rows.reduce((sum, row) =>
    sum + Number(row.quantity || 0) * Number(row.rate || 0), 0).toFixed(2))
  const sgstAmount = Number((subTotal * 0.025).toFixed(2))
  const cgstAmount = sgstAmount
  const totalAmount = Number((subTotal + sgstAmount + cgstAmount).toFixed(2))
  return { subTotal, sgstAmount, cgstAmount, totalAmount }
}

export function billingToday(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(now)
}

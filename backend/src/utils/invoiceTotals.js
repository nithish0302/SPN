function invoiceTotals(rows) {
  const subtotal = rows.reduce((sum, row) =>
    sum + Number(row.quantity || 0) * Math.round(Number(row.rate || 0) * 100), 0)
  // 2.5% = 1/40. Round each tax half up to one paisa.
  const tax = Math.floor((subtotal + 20) / 40)
  return { subTotal: subtotal / 100, sgstAmount: tax / 100,
    cgstAmount: tax / 100, totalAmount: (subtotal + 2 * tax) / 100 }
}
module.exports = invoiceTotals

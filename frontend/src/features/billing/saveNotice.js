// A successful retry may return a record changed by another operator.
export function receiptNotice({ data, retried }) {
  const receipt = data?.data
  if (receipt?.status === 'voided') {
    return ['error', 'This receipt was reversed. No new payment was recorded. Check receipt history.']
  }
  if (!receipt?._id || receipt.status !== 'active') {
    return ['error', 'Payment status is unclear. Check receipt history before trying again.']
  }
  return ['success', retried ? 'Payment confirmed. Check receipt history for details.' : 'Payment recorded successfully']
}

export function invoiceNotice({ data, retried }) {
  const invoice = data?.data
  if (invoice?.status === 'voided') {
    return ['error', 'This invoice was voided. No new invoice was created.']
  }
  if (!invoice?._id || !['finalized', 'paid'].includes(invoice.status)) {
    return ['error', 'Invoice status is unclear. Check billing history before trying again.']
  }
  return ['success', retried ? 'Invoice confirmed. Opening the saved bill.' : 'Invoice created!']
}

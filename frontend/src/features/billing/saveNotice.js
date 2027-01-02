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

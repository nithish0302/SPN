import api from './api'

export async function allWorkerPayments(workerId) {
  const payments = []
  let page = 1
  while (true) {
    const res = await api.get('/worker-payments', { params: { workerId, page, limit: 100 } })
    const data = res.data.data
    if (!Array.isArray(data?.payments)) throw new Error('Invalid payment history')
    payments.push(...data.payments)
    if (page >= data.totalPages) {
      if (payments.length !== data.total || new Set(payments.map(p => p._id)).size !== data.total) {
        throw new Error('Payment history changed. Refresh and retry.')
      }
      return payments
    }
    page++
  }
}

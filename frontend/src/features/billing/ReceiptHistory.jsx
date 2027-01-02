import { useState } from 'react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../store/authStore'
import api from '../../services/api'

export default function ReceiptHistory({ invoice, refresh }) {
  const admin = useAuthStore(s => s.user?.role === 'admin')
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  async function load() {
    setBusy(true)
    try {
      const result = await api.get('/customer-payments', { params: { invoiceId: invoice._id } })
      setRows(result.data.data)
    } catch { toast.error('Could not load receipts') }
    finally { setBusy(false) }
  }
  async function reverse(row) {
    const reason = window.prompt('Reverse this receipt only (' + row.amount + ')? Enter a reason:')?.trim()
    if (!reason) return
    setBusy(true)
    try {
      await api.post('/customer-payments/' + row._id + '/void', { reason })
      toast.success('Receipt reversed')
      await refresh()
    } catch (err) { toast.error(err.response?.data?.message || 'Check receipt history before retrying') }
    finally { setBusy(false) }
  }
  return <details className="no-print" onToggle={e => { if (e.currentTarget.open) load() }}>
    <summary>Receipt history</summary>
    {busy && <p>Loading…</p>}
    {rows?.length === 0 && <p>No receipts</p>}
    {rows?.map(row => <p key={row._id} style={{ overflowWrap: 'anywhere' }}>
      {row.paymentDate.slice(0, 10)} · {row.paymentMode} · ₹{row.amount.toFixed(2)} · {row.status}
      {' · '}{row.groupId || row._id} {row.voidReason}
      {admin && row.status === 'active' && <button type="button" disabled={busy}
        onClick={() => reverse(row)}>Reverse receipt</button>}
    </p>)}
  </details>
}

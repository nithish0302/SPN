import api from '../../services/api'

const pending = new Map()
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  n => n.toString(16).padStart(2, '0')).join('')

// Persist only a digest and a random ID. On plain HTTP or with browser
// storage disabled, retries in the same page still share the request ID.
export async function submitOnce(path, payload) {
  const body = JSON.stringify(payload)
  const digest = crypto.subtle && await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
  const slot = 'pending:' + path + ':' + (digest ? Array.from(new Uint8Array(digest)).join('-') : body)
  let key = pending.get(slot)
  try {
    if (digest && !key) key = sessionStorage.getItem(slot)
  } catch { /* Storage may be disabled. */ }
  const retried = Boolean(key)
  key ||= newKey()
  pending.set(slot, key)
  try {
    if (digest) sessionStorage.setItem(slot, key)
  } catch { /* Continue with the in-memory key. */ }
  try {
    const response = await api.post(path, payload, { headers: { 'Idempotency-Key': key } })
    pending.delete(slot)
    try {
      if (digest) sessionStorage.removeItem(slot)
    } catch { /* A confirmed save must stay successful. */ }
    return { ...response, retried }
  } catch (error) {
    if (!error.response || error.response.status >= 500) {
      throw Object.assign(new Error('Check the latest record before retrying.'), {
        response: { data: { message: 'Confirmation missing. Check history before retrying the same details.' } }
      })
    }
    throw error
  }
}

import api from '../../services/api'

// Store only the digest and a random request ID, never a bill or receipt.
export async function submitOnce(path, payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const slot = 'pending:' + path + ':' + Array.from(new Uint8Array(digest)).join('-')
  const key = sessionStorage.getItem(slot) || crypto.randomUUID()
  sessionStorage.setItem(slot, key)
  try {
    const response = await api.post(path, payload, { headers: { 'Idempotency-Key': key } })
    sessionStorage.removeItem(slot)
    return response
  } catch (error) {
    if (!error.response || error.response.status >= 500) {
      throw Object.assign(new Error('Check the latest record before retrying.'), {
        response: { data: { message: 'Confirmation missing. Check history before retrying the same details.' } }
      })
    }
    throw error
  }
}

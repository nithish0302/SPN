import api from '../../services/api'

export async function historicalSettings(bills, signal) {
  const legacy = bills.filter(bill => !bill.companySnapshot)
  if (!legacy.length) return bills[0]?.companySnapshot
  const { data } = await api.get('/settings', { signal })
  if (signal?.aborted) return
  const settings = data.data
  const numbers = legacy.map(b => b.invoiceNumber).join(', ')
  const account = [settings.bankName, settings.bankAccountNo, settings.bankIfsc].join(' ')
  const confirmed = window.confirm(
    'Original company details are missing for ' + numbers +
    '. Compare the current bank details with the original bills before proceeding.\n' +
    account + '\nContinue only if these details match every listed original.'
  )
  return confirmed ? settings : null
}

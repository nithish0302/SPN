// Run in its own node --test process. No application startup or database driver.
const test = require('node:test')
const assert = require('node:assert/strict')
const address = require('../src/utils/billingAddress')
const mock = (path, exports) => {
  const id = require.resolve(path)
  require.cache[id] = { id, filename: id, loaded: true, exports }
}
const customer = {
  _id: 'a', isActive: true, name: 'Example', address: 'Town', pincode: '638501',
  totalInvoiced: 0, totalPaid: 0, save() {}, session() { return this }
}
const numbers = ['25-26/10', '25-26/9', '25-26/2']
let saved
const Invoice = {
  async aggregate([match, group]) {
    const pattern = new RegExp(match.$match.invoiceNumber.$regex)
    const list = numbers.filter(n => pattern.test(n))
    assert.ok(group.$group.highest.$max.$toLong)
    return list.length ? [{ highest: Math.max(...list.map(n => Number(n.split('/')[1]))) }] : []
  },
  async create([doc]) {
    saved = doc
    return [doc]
  },
  findById() { return { ...saved, populate: () => saved } }
}
mock('../src/models', { Invoice, Customer: { findById: () => customer }, TowelType: { find: () => [{ _id: "t", name: "Test" }] } })
mock('../src/services/settings.service', { getSettings: () => ({ toObject: () => ({ bankName: 'Original' }) }) })
mock('../src/models/CompanySettings', {
  findOne: () => ({ session: () => ({ lean: () => ({ bankName: 'Original' }) }) })
})
mock('../src/utils/mongooseHelpers', { toObjectId: id => id })
mock('mongoose', { startSession: () => ({
  startTransaction() {}, commitTransaction() {}, abortTransaction() {}, endSession() {}
}) })
const service = require('../src/services/invoice.service')

test('PIN is complete, not duplicated or guessed', () => {
  for (const text of ['Town', 'Town 63850', 'Town 638501']) {
    assert.equal(address({ address: text, pincode: '638501' }), 'Town 638501')
  }
  assert.equal(address({ address: 'Town 63850' }), 'Town 63850')
})
test('number preview uses date and highest numeric suffix', async () => {
  assert.equal(await service.getNextInvoiceNumber('2026-03-31'), '25-26/11')
  assert.equal(await service.getNextInvoiceNumber('2026-04-01'), '26-27/1')
  await assert.rejects(service.getNextInvoiceNumber('2026-02-30'), /Invalid invoice date/)
})
test('create captures company, PIN, total and year; cross-year edits rejected', async () => {
  const data = { invoiceDate: new Date('2026-04-01'), customerId: 'a',
    rows: [{ quantity: 25, rate: 5, towelTypeId: 't' }] }
  const bill = await service.createInvoice(data, 'user')
  assert.equal(bill.invoiceNumber, '26-27/1')
  assert.equal(bill.companySnapshot.bankName, 'Original')
  assert.equal(bill.customerSnapshot.address, 'Town 638501')
  assert.equal(bill.totalAmount, 131.26)
  await assert.rejects(service.editInvoice('i', { ...data, invoiceDate: new Date('2026-03-31') }, 'user'),
    /financial year/)
})

for (const visible of [true, false]) {
  test('uncertain commit never repeats the write, saved invoice visible = ' + visible, async t => {
    const driver = require('mongoose')
    const start = driver.startSession
    const previous = { ...customer }
    const oldBill = saved
    t.after(() => {
      Object.assign(customer, previous)
      if (!('pendingBalance' in previous)) delete customer.pendingBalance
      saved = oldBill
      delete Invoice.findOne
    })
    let commits = 0
    t.mock.method(driver, 'startSession', () => ({
      ...start(),
      inTransaction: () => false,
      commitTransaction() {
        commits++
        throw Object.assign(new Error('lost confirmation'), {
          code: 112, hasErrorLabel: label => label === 'UnknownTransactionCommitResult'
        })
      }
    }))
    Invoice.findOne = ({ submissionKey }) => ({
      select: () => visible && commits && saved.submissionKey === submissionKey
        ? { ...saved, _id: 'saved-bill' } : null
    })
    const create = t.mock.method(Invoice, 'create')
    const result = service.createInvoice({
      invoiceDate: new Date('2026-04-01'), customerId: 'a',
      rows: [{ quantity: 1, rate: 5, towelTypeId: 't' }]
    }, 'user', 'qa-uncertain-commit-01')
    if (visible) assert.equal((await result).invoiceNumber, '26-27/1')
    else await assert.rejects(result, { statusCode: 503 })
    assert.equal(create.mock.callCount(), 1)
    assert.equal(commits, 1)
  })
}

test('billing search treats punctuation literally', async () => {
  let pattern
  Invoice.aggregate=async pipeline=>{pattern=pipeline[0].$match.$or[0].invoiceNumber.$regex;return []}
  Invoice.countDocuments=async()=>0
  Invoice.populate=async()=>[]
  await service.listInvoices({search:'A.B [sample]'})
  assert.equal(new RegExp(pattern).test('A.B [sample]'),true)
  assert.equal(new RegExp(pattern).test('AxB s'),false)
})

test('unrelated edit retains issued addresses, rate labels and bank', async () => {
  const original = {
    date:new Date('2026-04-01'),customerId:'a',status:'finalized',
    customerSnapshot:{address:'Original'},shipToSnapshot:{address:'Dispatch'},
    companySnapshot:{bankName:'Original'},totalAmount:131.26,
    items:[{towelTypeId:'t',quantity:25,rate:5}]
  }
  const before = JSON.stringify([original.customerSnapshot,original.shipToSnapshot,original.companySnapshot])
  customer.address = 'Updated address'
  original.save = async () => {}
  original.session = () => original
  original.populate = () => original
  original.items[0].towelTypeName = 'Original type'
  Invoice.findById = () => original
  await service.editInvoice('i', {customerId:'a',invoiceDate:original.date,rows:[{
    towelTypeId:'t',quantity:10,rate:5
  }]},'user')
  assert.equal(original.items[0].towelTypeName,'Original type')
  assert.equal(JSON.stringify([original.customerSnapshot,original.shipToSnapshot,original.companySnapshot]),before)
  assert.equal(original.totalAmount,52.5)
})

test('only retry confirmed transaction conflicts', () => {
  const conflict = require('../src/utils/writeConflict')
  assert.ok(conflict({ code:112 }))
  assert.ok(conflict({ hasErrorLabel:label => label === 'TransientTransactionError' }))
  assert.ok(!conflict({ code:112, hasErrorLabel:label => label === 'UnknownTransactionCommitResult' }))
  assert.ok(!conflict({ code:121 }))
})

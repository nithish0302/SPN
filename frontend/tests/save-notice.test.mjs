import test from 'node:test'
import assert from 'node:assert/strict'
import { invoiceNotice, receiptNotice } from '../src/features/billing/saveNotice.js'

const response = (status, retried = true) => ({ data: { data: { _id: 'test', status } }, retried })

test('only active receipts can confirm payment', () => {
  assert.match(receiptNotice(response('voided'))[1], /reversed/)
  assert.equal(receiptNotice(response('voided', false))[0], 'error')
  assert.equal(receiptNotice({})[0], 'error')
  assert.equal(receiptNotice(response('active'))[0], 'success')
  assert.match(receiptNotice(response('active', false))[1], /recorded successfully/)
})

test('a recovered invoice is never announced as a new invoice', () => {
  assert.match(invoiceNotice(response('voided'))[1], /voided/)
  assert.equal(invoiceNotice(response('voided', false))[0], 'error')
  assert.equal(invoiceNotice({})[0], 'error')
  assert.match(invoiceNotice(response('finalized'))[1], /confirmed/)
  assert.match(invoiceNotice(response('paid'))[1], /confirmed/)
  assert.equal(invoiceNotice(response('finalized', false))[1], 'Invoice created!')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { receiptNotice } from '../src/features/billing/saveNotice.js'

const response = (status, retried = true) => ({ data: { data: { _id: 'test', status } }, retried })

test('only active receipts can confirm payment', () => {
  assert.match(receiptNotice(response('voided'))[1], /reversed/)
  assert.equal(receiptNotice(response('voided', false))[0], 'error')
  assert.equal(receiptNotice({})[0], 'error')
  assert.equal(receiptNotice(response('active'))[0], 'success')
  assert.match(receiptNotice(response('active', false))[1], /recorded successfully/)
})

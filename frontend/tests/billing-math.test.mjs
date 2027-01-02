import test from 'node:test'
import assert from 'node:assert/strict'
import { receiptRemainder, amountInWords, billingToday, invoiceLineError, invoiceTotals } from '../src/features/billing/billingMath.js'

test('rounded totals', () => {
  assert.equal(invoiceTotals([{quantity:25, rate:5}]).totalAmount, 131.26)
  assert.equal(invoiceTotals([{quantity:1, rate:101}]).totalAmount, 106.06)
})
test('amount words retain paise', () => {
  assert.equal(amountInWords(1250.75), 'One Thousand Two Hundred and Fifty and Seventy Five Paise Only')
  assert.equal(amountInWords(1e9), 'One Hundred Crore Only')
  assert.equal(amountInWords(100), 'One Hundred Only')
  assert.equal(amountInWords(1.01), 'One and One Paisa Only')
})
test('Indian midnight', () => {
  assert.equal(billingToday(new Date('2026-03-31T18:30Z')), '2026-04-01')
})

import { netConeWeight } from '../src/utils/coneWeight.js'
test('net cone weight follows the selected core and cannot be negative', () => {
  assert.equal(netConeWeight('2', '10', 'small'), 1.7)
  assert.equal(netConeWeight('2', '10', 'large'), 1.5)
  assert.equal(netConeWeight('0.1', '10', 'large'), 0)
})

test('new and edit forms validate the same line fields before sending', () => {
  const row = { towelTypeId:'id', description:'Towel', hsnCode:'520811', quantity:'1', rate:'0.01' }
  assert.equal(invoiceLineError(row),null)
  for (const quantity of ['1.5','0','-1',true,'9007199254740992','1e3'])
    assert.match(invoiceLineError({...row, quantity}),/Quantity/)
  for (const field of ['description','hsnCode'])
    assert.ok(invoiceLineError({...row,[field]:'   '}))
  assert.ok(invoiceLineError({...row,quantity:Number.MAX_SAFE_INTEGER,rate:10}))
})

test('receipt remainder is an exact monetary input after partial payments', () => {
  for (const [totalAmount, totalPaid, expected] of [
    [157.50, 157.49, '0.01'], [131.26, 10.5, '120.76'], [100, 99.99, '0.01'],
    [0.30, 0.1, '0.20'], [500, 250, '250.00'], [20, undefined, '20.00'],
    [5, 5, ''], [5, 6, ''],
  ]) assert.equal(receiptRemainder({ totalAmount, totalPaid }), expected)
})

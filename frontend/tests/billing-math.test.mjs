import test from 'node:test'
import assert from 'node:assert/strict'
import { amountInWords, billingToday, invoiceTotals } from '../src/features/billing/billingMath.js'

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

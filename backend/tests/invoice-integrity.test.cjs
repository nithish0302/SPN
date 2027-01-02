const test = require('node:test')
const assert = require('node:assert/strict')
const { validateCreateInvoice, validateEditInvoice } = require('../src/validators/invoice.validator')
const totals = require('../src/utils/invoiceTotals')
const address = require('../src/utils/billingAddress')
const id = 'a'.repeat(24)
const row = { towelTypeId:id, description:'Sample', quantity:1, rate:91.8 }
const data = { customerId:id, invoiceDate:'2024-02-29', vehicleNumber:'QA', rows:[row] }
for (const validate of [validateCreateInvoice,validateEditInvoice]) {
  test(validate.name + ' calendar, prices and optional fields', () => {
    assert.ok(validate(data).valid)
    for (const rate of [undefined,null,'',0,-1,1.234,true,' '])
      assert.ok(!validate({...data,rows:[{...row,rate}]}).valid)
    for (const invoiceDate of ['2025-02-29','2026-04-31'])
      assert.ok(!validate({...data,invoiceDate}).valid)
    assert.ok(!validate({...data,consigneeAddress:null}).valid)
  })
}
test('preview and server agree at every paisa through 100 rupees',async()=>{
  const {invoiceTotals} = await import('../../frontend/src/features/billing/billingMath.js')
  for (let n=0;n<=10000;n++) {
    const input = [{quantity:1,rate:n/100}]
    assert.deepEqual(totals(input),invoiceTotals(input))
    assert.equal(totals(input).totalAmount,(n+2*Math.round(n/40))/100)
  }
  assert.equal(address({address:'Unit 123456 Town',pincode:'638501'}),'Unit 123456 Town 638501')
})

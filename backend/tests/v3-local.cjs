// Opt-in only. Uses dedicated local fixtures and leaves the dummy bill voided.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')
const uri = 'mongodb://127.0.0.1:27017/spntex_test?replicaSet=spnLocal&directConnection=true'
const base = 'http://127.0.0.1:5059/api'
let token = ''
async function api(path, method = 'GET', data, status = 200, key) {
  const response = await fetch(base + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(key && { 'Idempotency-Key': key }) },
    body: JSON.stringify(data)
  })
  const result = await response.json()
  if (Array.isArray(status)) {
    assert.ok(status.includes(response.status), path + " unexpected status " + response.status)
    return response.status
  }
  assert.equal(response.status, status, path + ': ' + (result.message || response.status))
  return result.data
}
async function main() {
  assert.ok(process.env.SPN_QA_PASSWORD)
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false })
  const db = mongoose.connection.db
  assert.equal(db.databaseName,'spntex_test')
  assert.equal((await db.command({hello:1})).setName,'spnLocal')
  const customer = await db.collection('customers').findOne({name:'V3 QA Dummy Customer',address:'QA Sample Street'})
  const towel = await db.collection('towelTypes').findOne({name:'V3 QA Towel'})
  assert.ok(customer && towel)
  await api('/dashboard','GET',undefined,401)
  await api('/auth/login','POST',{username:123,password:123},400)
  const login = await api('/auth/login','POST',{username:'test',password:process.env.SPN_QA_PASSWORD})
  token = login.token
  assert.equal(String((await db.collection('users').findOne({username:'test'}))._id),login.user._id)
  console.log('PASS login, validation, dashboard session')
  const body = {customerId:customer._id, invoiceDate:'2026-04-02', vehicleNumber:'QA-V3',
    rows:[{towelTypeId:towel._id,description:'QA dummy towel',quantity:25,rate:5}]}
  const key = randomUUID()
  const [bill, duplicate] = await Promise.all([1,2].map(()=>api('/invoices','POST',body,201,key)))
  assert.equal(bill._id,duplicate._id)
  assert.equal(bill.totalAmount,131.26)
  const id = '/invoices/'+bill._id
  await api(id,'PUT',{...body,invoiceDate:'2026-03-31'},400)
  const edited = await api(id,'PUT',{...body,notes:'QA edited'})
  assert.deepEqual(edited.companySnapshot,bill.companySnapshot)
  const editResults = await Promise.all(['a','b'].map(notes =>
    api(id,'PUT',{...body,version:edited.updatedAt,notes},[200,409])))
  assert.deepEqual(editResults.sort(),[200,409])
  console.log('PASS concurrent duplicate, edit, snapshot, financial year')
  const pay = {customerId:customer._id,invoiceId:bill._id,amount:131.26,paymentDate:body.invoiceDate,paymentMode:'Cash'}
  await api(id,'PUT',{...body,version:bill.updatedAt},409)
  await api('/invoices','POST',{...body,notes:'Changed'},409,key)
  await api('/payments','POST',{...pay,invoiceId:null},400)
  const partial = {...pay,amount:10}
  const attempt = randomUUID()
  const [one,two] = await Promise.all([1,2].map(()=>api('/payments','POST',partial,201,attempt)))
  assert.equal(one._id,two._id)
  assert.equal((await api(id)).totalPaid,10)
  await api('/payments','POST',{...partial,amount:11},409,attempt)
  for(const state of ['paid','partial','unpaid']){
    const list = await api('/invoices?paymentStatus='+state+'&search='+encodeURIComponent(bill.invoiceNumber))
    assert.equal(list.invoices.some(r=>r._id===bill._id),state==='partial')
  }
  const reversals = await Promise.all([1,2].map(() =>
    api('/customer-payments/'+one._id+'/void','POST',{reason:'QA partial reversal'},[200,409])))
  assert.deepEqual(reversals.sort(),[200,409])
  assert.equal((await api(id)).totalPaid,0)
  console.log('PASS stale saves, retry conflicts, simultaneous partial payment and payment filters')
  const receipt = await api('/payments','POST',pay,201)
  assert.equal(receipt.paymentMode,'Cash')
  assert.equal((await api(id)).status,'paid')
  await api('/payments','POST',pay,400)
  await api(id+'/void','POST',{reason:'Test reversal first'},400)
  const reverse = receipt => api('/customer-payments/'+receipt._id+'/void','POST',{reason:'QA reversal'})
  await reverse(receipt)
  assert.equal((await api(id)).totalPaid,0)
  const allocation = await api('/customer-payments','POST',{...pay,paymentMethod:'upi',totalAmount:20,
    allocations:[{invoiceId:bill._id,allocatedAmount:20}]},201)
  assert.equal(allocation.paymentMode,'UPI')
  await reverse(allocation)
  await api(id+'/void','POST',{reason:'Completed QA checks'})
  const after=await db.collection('customers').findOne({_id:customer._id})
  for(const field of ['totalPaid','pendingBalance','totalInvoiced']) assert.ok(Math.abs(after[field]-customer[field])<0.001)
  console.log('PASS both payment formats, overpayment rejection, void, balance reconciliation')
}
main().catch(e=>{console.error(e.message,e.stack.split('\n')[1]);process.exitCode=1}).finally(()=>mongoose.disconnect())

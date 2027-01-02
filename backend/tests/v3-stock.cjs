// Single rollback-only transaction. All fixtures are generated inside this process.
const mongoose = require('mongoose')
const assert = require('node:assert/strict')
const uri='mongodb://127.0.0.1:27017/spntex_test?directConnection=true&replicaSet=spnLocal'
const id=()=>new mongoose.Types.ObjectId()
async function main(){
  mongoose.set('transactionAsyncLocalStorage',true)
  await mongoose.connect(uri,{autoCreate:false,autoIndex:false})
  const db=mongoose.connection
  assert.equal(db.name,'spntex_test')
  assert.equal((await db.db.command({hello:1})).setName,'spnLocal')
  const {Color,TowelType,Worker,WorkerPayment,ProductionEntry,ConeStock,WrapStock,Warp}=require('../src/models')
  const {createWarp,completeWarp}=require('../src/services/warp.service')
  const {returnConeForWarp}=require('../src/services/cone.service')
  const {getWorkerEarnings}=require('../src/services/worker.service')
  const {listWorkerPayments}=require('../src/services/worker-payment.service')
  const {createManualTowelStock}=require('../src/services/towel-stocks.service')
  const uid=id(), name='QA'+id(), now=new Date()
  const rollback=new Error('Expected test rollback')
  const transaction=db.transaction.bind(db)
  try {
    await transaction(async session=>{
      // Join nested service transactions to the same disposable test transaction.
      db.transaction=fn=>fn(session)
      const type=await TowelType.create({name,createdBy:uid})
      const color=await Color.create({name,colorType:'warp',createdBy:uid})
      const ref={colorId:color._id,towelTypeId:type._id}
      const stock=await createManualTowelStock({...ref,quantity:20},uid)
      assert.equal(stock.quantity,20)
      assert.equal(stock.totalProduced,0)
      const wrap=await WrapStock.create({...ref,colorName:name,towelTypeName:name,meter:30,weight:2,beamNumber:name,createdBy:uid})
      const one=await createWarp({...ref,targetTowels:20,wrapStockId:wrap._id},uid)
      assert.equal((await WrapStock.findById(wrap._id)).status,'in-use')
      const two=await Warp.create({...ref,colorName:name,towelTypeName:name,targetTowels:20,weight:1,length:30,createdBy:uid})
      await ConeStock.create({colorId:id(),colorName:name,netWeightOnHand:2,totalNetIssued:5,
        movements:[{type:'issue',workerId:id(),netWeight:5,warpId:one._id,stockBefore:7,stockAfter:2,movementAt:now,createdBy:uid}],createdBy:uid})
      const move={warpId:one._id,colorName:name,quantityKg:3}
      const transferred=await returnConeForWarp({...move,targetWarpId:two._id},uid)
      assert.equal(transferred.netWeightOnHand,2)
      assert.equal(transferred.movements.length,3)
      await assert.rejects(returnConeForWarp({...move,returnToStock:true},uid),/exceeds/)
      assert.equal((await returnConeForWarp({...move,returnToStock:true,quantityKg:2},uid)).netWeightOnHand,4)
      const {Machine,WorkerRate,TowelStock}=require('../src/models')
      const {recordProduction,editProduction,voidProduction}=require('../src/services/production.service')
      const maker=await Worker.create({name:name+' Maker',createdBy:uid})
      const machine=await Machine.create({workerId:maker._id,machineNumber:name,createdBy:uid})
      const rate=await WorkerRate.create({workerId:maker._id,towelTypeId:type._id,perTowelRate:2,effectiveFrom:now,createdBy:uid})
      const assignment={assignedMachineId:machine._id,assignedWorkerId:maker._id,assignedMachineNumber:name}
      await Warp.updateOne({_id:one._id},assignment)
      const {recordPair}=require('../src/services/cone.service')
      const pair=[]
      for (const suffix of ['a','b']) {
        const c=await Color.create({name:name+suffix,colorType:'cone',createdBy:uid})
        await ConeStock.create({colorId:c._id,colorName:c.name,netWeightOnHand:3,createdBy:uid})
        pair.push({colorId:String(c._id),workerId:String(maker._id),warpId:String(one._id),netWeight:1})
      }
      const key=String(id())
      await recordPair(pair,uid,key)
      await recordPair(pair,uid,key)
      for (const row of pair) assert.equal((await ConeStock.findOne({colorId:row.colorId})).netWeightOnHand,2)
      console.log('PASS two color issue and safe retry')
      const rows=[{towelTypeId:type._id,goodQuantity:10,defectiveQuantity:1}]
      const record=await recordProduction({machineId:machine._id,rows,productionDate:now},uid)
      assert.equal(record.totalQuantity,11)
      assert.equal((await TowelStock.findById(stock._id)).quantity,30)
      assert.equal(record.totalEarningsAmount,20)
      await completeWarp(one._id,{completedDate:now},uid)
      assert.equal((await WrapStock.findById(wrap._id)).status,'consumed')
      await Warp.updateOne({_id:two._id},assignment)
      await WorkerRate.updateOne({_id:rate._id},{perTowelRate:4})
      rows[0].goodQuantity=12
      const edited=await editProduction(record._id,{rows},uid)
      assert.equal(edited.totalEarningsAmount,24)
      assert.equal((await Warp.findById(one._id)).goodProduced,12)
      assert.equal((await Warp.findById(two._id)).goodProduced,0)
      await voidProduction(record._id,'QA rollback',uid)
      assert.equal((await Warp.findById(one._id)).goodProduced,0)
      assert.equal((await TowelStock.findById(stock._id)).quantity,20)
      console.log('PASS historical production, wage snapshot, edit and void')
      console.log('PASS manual addition, assignment, cone transfer and return, wrap consumption')
      const worker=await Worker.create({name,createdBy:uid})
      const workerId=worker._id
      await WorkerPayment.collection.insertMany(Array.from({length:101},()=>({workerId,paymentDate:now,amount:1,status:'active'})),{session})
      await ProductionEntry.collection.insertOne({workerId,productionDate:now,status:'active',totalEarningsAmount:110,
        rows:[{goodQuantity:55,defectiveQuantity:1,rateSnapshot:{perTowelRate:2},earningsAmount:110,towelTypeName:name}]},{session})
      const summary=await getWorkerEarnings(workerId)
      assert.equal(summary.balanceDue,9)
      assert.equal(summary.rateDetails[0].ratePerTowel,2)
      assert.equal(summary.rateDetails[0].goodQuantity,55)
      const page=await listWorkerPayments({workerId},{page:2,limit:100})
      assert.equal(page.total,101)
      assert.equal(page.payments.length,1)
      console.log('PASS payroll ledger, per-row earnings and 101 payments')
      throw rollback
    })
  }catch(e){if(e!==rollback)throw e}
  assert.equal(await TowelType.exists({name}),null)
  console.log('PASS fixture rollback')
}
main().catch(e=>{console.error(e.message,e.stack.split('\n').slice(1,4));process.exitCode=1}).finally(()=>mongoose.disconnect())

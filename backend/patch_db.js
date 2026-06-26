const mongoose = require('mongoose');

async function patch() {
  await mongoose.connect('mongodb://127.0.0.1:27017/spn-text-erp');
  const db = mongoose.connection.db;
  
  await db.collection('warps').updateMany({}, { 
    $set: { targetTowels: 5000, goodProduced: 0, defectiveProduced: 0 }
  });
  
  await db.collection('productionEntries').updateMany({}, { 
    $set: { 'rows.$[].goodQuantity': 0, 'rows.$[].defectiveQuantity': 0 }
  });
  
  const entries = await db.collection('productionEntries').find({}).toArray();
  for (const entry of entries) {
    let modified = false;
    for (const row of entry.rows) {
      if (row.quantity) {
        row.goodQuantity = row.quantity;
        row.defectiveQuantity = 0;
        modified = true;
      }
    }
    if (modified) {
      await db.collection('productionEntries').updateOne(
        { _id: entry._id },
        { $set: { rows: entry.rows } }
      );
    }
  }

  // Recalculate warp produced totals
  const activeWarps = await db.collection('warps').find({ status: 'active' }).toArray();
  for (const warp of activeWarps) {
     if (!warp.assignedMachineId) continue;
     const productions = await db.collection('productionEntries').find({ machineId: warp.assignedMachineId, status: 'active' }).toArray();
     let good = 0;
     let defective = 0;
     for (const p of productions) {
        for (const r of p.rows) {
           good += r.goodQuantity || 0;
           defective += r.defectiveQuantity || 0;
        }
     }
     await db.collection('warps').updateOne(
       { _id: warp._id },
       { $set: { goodProduced: good, defectiveProduced: defective } }
     );
  }

  console.log('Patch complete.');
  process.exit(0);
}

patch().catch(console.error);

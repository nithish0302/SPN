require('dotenv').config();
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);
const mongoose = require('mongoose');

async function run() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI not set in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  const collection = db.collection('invoices');

  // List all indexes so we can see what's there
  const indexes = await collection.indexes();
  console.log('Current indexes on invoices collection:');
  indexes.forEach(idx => console.log(' -', idx.name, JSON.stringify(idx.key)));

  // Drop the stale financialYear index if it exists
  const staleIndex = indexes.find(idx => idx.key && idx.key.financialYear !== undefined);
  if (staleIndex) {
    await collection.dropIndex(staleIndex.name);
    console.log(`Dropped stale index: ${staleIndex.name}`);
  } else {
    console.log('No stale financialYear index found — nothing to drop.');
  }

  await mongoose.disconnect();
  console.log('Done.');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

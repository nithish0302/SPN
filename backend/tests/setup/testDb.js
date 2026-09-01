// In-memory MongoDB (replica set, single node) so every test file gets an
// isolated, disposable database — never the real MONGO_URI from .env — and
// still supports the multi-document transactions the services rely on
// (mongoose.startSession()/startTransaction() requires a replica set).
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const mongoose = require("mongoose");

let replSet;

const connect = async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const uri = replSet.getUri();
  process.env.MONGO_URI = uri; // in case any code path reads it directly
  await mongoose.connect(uri);

  // A freshly-elected single-node replset can still be settling internally
  // right after connect — an immediate transactional write can spuriously
  // WriteConflict against that startup activity. Do one harmless
  // insert+delete outside a transaction so the first real test doesn't
  // eat that flakiness.
  const warmup = mongoose.connection.collection("__warmup__");
  await warmup.insertOne({ ready: true });
  await warmup.deleteMany({});
};

const closeDatabase = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (replSet) await replSet.stop();
};

const clearDatabase = async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

module.exports = { connect, closeDatabase, clearDatabase };

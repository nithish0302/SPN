// In-memory MongoDB (replica set, single node) so every test file gets an
// isolated, disposable database — never the real MONGO_URI from .env — and
// still supports the multi-document transactions the services rely on
// (mongoose.startSession()/startTransaction() requires a replica set).
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const mongoose = require("mongoose");

let replSet;
let disposableClient;
function assertDisposable() {
  if (!replSet || !disposableClient || mongoose.connection.getClient() !== disposableClient ||
      mongoose.connection.port === 27017 || mongoose.connection.name === "spntex_test") {
    throw new Error("Refusing to clear persistent data");
  }
}

const connect = async () => {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  const uri = replSet.getUri();
  process.env.MONGO_URI = uri; // in case any code path reads it directly
  if (mongoose.connection.readyState !== 0) throw new Error("Expected a disconnected test client");
  await mongoose.connect(uri);
  disposableClient = mongoose.connection.getClient();
  assertDisposable();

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
  assertDisposable();
  disposableClient = null;
  await mongoose.connection.close();
  if (replSet) await replSet.stop();
};

const clearDatabase = async () => {
  assertDisposable();
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
};

module.exports = { connect, closeDatabase, clearDatabase };

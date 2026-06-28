require('dotenv').config();
const mongoose = require('mongoose');

const {
  WorkerPayment,
  ProductionEntry,
  TowelStock,
  ConeStock,
  WrapStock,
  Warp,
  Machine,
  WorkerRate,
  Worker,
  Beam,
  Color,
  TowelType
} = require('../models');

async function cleanData() {
  try {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      console.error("MONGO_URI not found in .env");
      process.exit(1);
    }
    await mongoose.connect(mongoUri);

    console.log("Connected to MongoDB. Cleaning collections...");

    await WorkerPayment.deleteMany({});
    await ProductionEntry.deleteMany({});
    await TowelStock.deleteMany({});
    await ConeStock.deleteMany({});
    await WrapStock.deleteMany({});
    await Warp.deleteMany({});
    await Machine.deleteMany({});
    await WorkerRate.deleteMany({});
    await Beam.deleteMany({});
    await Color.deleteMany({});
    await TowelType.deleteMany({});

    console.log("✅ All assignment data cleared");
    console.log("✅ All inventory data cleared");

    const deleteResult = await Worker.deleteOne({ name: 'Nithish' });
    if (deleteResult.deletedCount > 0) {
      console.log("✅ Worker \"Nithish\" deleted");
    } else {
      console.log("⚠️ Worker \"Nithish\" not found, but continuing");
    }
    console.log("✅ Remaining workers kept intact");

    console.log("✅ Database ready for real data");

    const remainingWorkers = await Worker.find({}, 'name');
    console.log("\nRemaining workers:", remainingWorkers.length);
    remainingWorkers.forEach(w => console.log(`- ${w.name}`));

    process.exit(0);
  } catch (err) {
    console.error("Clean data script error:", err);
    process.exit(1);
  }
}

cleanData();

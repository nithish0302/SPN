require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const {
  User,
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

async function resetDB() {
  try {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      console.error("MONGO_URI not found in .env");
      process.exit(1);
    }
    await mongoose.connect(mongoUri);

    console.log("Connected to MongoDB. Resetting collections...");

    await WorkerPayment.deleteMany({});
    await ProductionEntry.deleteMany({});
    await TowelStock.deleteMany({});
    await ConeStock.deleteMany({});
    await WrapStock.deleteMany({});
    await Warp.deleteMany({});
    await Machine.deleteMany({});
    await WorkerRate.deleteMany({});
    await Worker.deleteMany({});
    await Beam.deleteMany({});
    await Color.deleteMany({});
    await TowelType.deleteMany({});

    console.log("✅ All collections cleared");

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash("spn2021", salt);

    const adminUser = await User.findOne();
    if (adminUser) {
      adminUser.name = "SPN TEX Admin";
      adminUser.username = "spntex";
      adminUser.password = hashedPassword;
      adminUser.role = "admin";
      adminUser.isActive = true;
      await adminUser.save();
      console.log("✅ Admin credentials updated");
      console.log("✅ Username: spntex");
      console.log("✅ Password: spn2021");
    } else {
      console.log("⚠️ No admin user found to update");
    }

    console.log("✅ Database ready for real data");

    process.exit(0);
  } catch (err) {
    console.error("Reset script error:", err);
    process.exit(1);
  }
}

resetDB();

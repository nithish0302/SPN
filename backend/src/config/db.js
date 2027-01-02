const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI;
    if (process.env.SPN_LOCAL_QA === "1" || process.env.NODE_ENV === "test") {
      const allowed = "mongodb://127.0.0.1:27017/spntex_test?replicaSet=spnLocal&directConnection=true";
      if (uri !== allowed) throw new Error("Local QA database mismatch");
    }
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    mongoose.connection.on('error', err => {
      console.error('MongoDB error:', err);
    });
    console.log("✅ MongoDB Connected");
  } catch (error) {
    console.error("Database connection failed", error.name, error.code);
    process.exit(1);
  }
};

module.exports = connectDB;
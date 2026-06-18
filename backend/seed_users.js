const mongoose = require("mongoose");
require("dotenv").config();
const { User } = require("./src/models");
const { hashPassword } = require("./src/utils/auth");

const seedUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/spn-tex-erp");
    console.log("Connected to MongoDB for seeding.");

    const users = [
      { name: "Nithish", username: "nithish", role: "admin", password: "password123" },
      { name: "Father", username: "father", role: "admin", password: "password123" },
      { name: "Mother", username: "mother", role: "admin", password: "password123" },
    ];

    for (const u of users) {
      const existing = await User.findOne({ username: u.username });
      if (!existing) {
        const hashedPassword = await hashPassword(u.password);
        await User.create({
          name: u.name,
          username: u.username,
          passwordHash: hashedPassword,
          role: u.role,
        });
        console.log(`Created user: ${u.username}`);
      } else {
        console.log(`User ${u.username} already exists.`);
      }
    }

    console.log("Seeding complete.");
    process.exit(0);
  } catch (error) {
    console.error("Error seeding users:", error);
    process.exit(1);
  }
};

seedUsers();

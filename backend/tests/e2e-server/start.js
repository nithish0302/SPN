// Standalone real backend server for Playwright E2E tests.
//
// Boots an isolated in-memory MongoDB (never the real MONGO_URI from .env),
// seeds deterministic fixture data (admin login, one customer, one towel
// type), then requires src/app.js exactly as `npm start` would — so the
// frontend E2E suite is exercised against the real app entrypoint, real
// routes, real middleware. Intended to be launched by Playwright's
// `webServer` config, not run manually against production data.
const path = require("path");

process.env.JWT_SECRET = "e2e-test-secret-not-for-production";
process.env.NODE_ENV = "test";
process.env.PORT = process.env.E2E_BACKEND_PORT || "5057";

async function main() {
  const { MongoMemoryReplSet } = require("mongodb-memory-server");
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  process.env.MONGO_URI = replSet.getUri("e2e");

  // Requiring app.js triggers connectDB() + app.listen() as a side effect.
  const app = require(path.join(__dirname, "..", "..", "src", "app.js"));

  const mongoose = require("mongoose");
  await new Promise((resolve) => {
    if (mongoose.connection.readyState === 1) return resolve();
    mongoose.connection.once("connected", resolve);
  });

  const bcrypt = require("bcryptjs");
  const { User, Customer, TowelType, Color } = require(
    path.join(__dirname, "..", "..", "src", "models")
  );

  const passwordHash = await bcrypt.hash("Password123!", 10);
  const admin = await User.create({
    name: "E2E Admin",
    username: "e2eadmin",
    passwordHash,
    role: "admin",
    isActive: true,
  });

  await TowelType.create({
    name: "Cotton",
    requiresWarpNumber: false,
    isActive: true,
    createdBy: admin._id,
    updatedBy: admin._id,
  });

  await Color.create({
    name: "White",
    colorType: "cone",
    isActive: true,
    createdBy: admin._id,
    updatedBy: admin._id,
  });

  await Customer.create({
    name: "E2E Test Customer",
    isActive: true,
    createdBy: admin._id,
    updatedBy: admin._id,
  });

  // app.js opens its HTTP port the moment it's require()'d — well before
  // connectDB()/seeding above finish — so Playwright's webServer readiness
  // poll (which only checks "does this URL respond") would see a healthy
  // port and start running tests against a database with no fixtures yet.
  // A second, tiny listener that only binds once seeding is truly done
  // gives Playwright an honest readiness signal to poll instead.
  const readyPort = process.env.E2E_READY_PORT || "5058";
  require("http")
    .createServer((req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("ready");
    })
    .listen(readyPort);

  // eslint-disable-next-line no-console
  console.log(
    `[e2e-server] app ready on port ${process.env.PORT}, readiness signal on ${readyPort}`
  );
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[e2e-server] failed to start", err);
  process.exit(1);
});

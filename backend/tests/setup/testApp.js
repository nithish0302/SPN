// Builds the same Express app as src/app.js (same routes, same middleware)
// WITHOUT calling connectDB()/app.listen() — app.js does both unconditionally
// at import time, which would try to hit the real MONGO_URI and bind a real
// port. Supertest doesn't need a listening server; it binds an ephemeral
// port itself against the exported app instance.
const express = require("express");
const cors = require("cors");
const apiRoutes = require("../../src/routes");
const notFound = require("../../src/middleware/notFound");
const errorHandler = require("../../src/middleware/errorHandler");

function createTestApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use("/api", apiRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createTestApp;

#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────
// "Live" E2E test runner — npm run test:e2e:live (from frontend/).
//
// Unlike the isolated suite (npx playwright test / test:e2e), this runs the
// REAL backend (`npm run dev` — nodemon + src/app.js) and REAL frontend
// (`npm run dev` — vite) as actual local dev servers, connected to a real
// MongoDB database, then points the same Playwright spec files
// (tests/e2e/*.spec.js) at them.
//
// SAFETY: this script refuses to start unless it can positively confirm the
// target database is a test/staging database — see assertSafeToRun() below.
// It reads connection details ONLY from backend/.env.e2e-live (gitignored,
// never committed), and never falls back to backend/.env (the real dev/prod
// config) for the Mongo URI.
// ─────────────────────────────────────────────────────────────────────────

const path = require("path");
const fs = require("fs");
const net = require("net");
const { spawn } = require("child_process");
const treeKill = require("tree-kill");

const REPO_ROOT = path.join(__dirname, "..", "..", "..");
const BACKEND_DIR = path.join(REPO_ROOT, "backend");
const FRONTEND_DIR = path.join(REPO_ROOT, "frontend");

const LIVE_ENV_PATH = path.join(BACKEND_DIR, ".env.e2e-live");
const REAL_ENV_PATH = path.join(BACKEND_DIR, ".env");

const BACKEND_PORT = process.env.E2E_LIVE_BACKEND_PORT || "5000";
const FRONTEND_PORT = process.env.E2E_LIVE_FRONTEND_PORT || "5173";
const BACKEND_URL = `http://localhost:${BACKEND_PORT}`;
const FRONTEND_URL = `http://localhost:${FRONTEND_PORT}`;

// backend/src/app.js hardcodes its CORS allowlist to localhost:5173/5174
// (plus prod origins) — any other frontend port gets every API call
// rejected with "Not allowed by CORS", which looks like a login failure
// with no obvious cause. Fail fast instead of burning ~9 minutes of
// doomed test timeouts.
const ALLOWED_FRONTEND_PORTS = ["5173", "5174"];
if (!ALLOWED_FRONTEND_PORTS.includes(FRONTEND_PORT)) {
  console.error(
    `\n[test:e2e:live] REFUSING TO START: E2E_LIVE_FRONTEND_PORT=${FRONTEND_PORT} is not in ` +
      `backend/src/app.js's CORS allowlist (${ALLOWED_FRONTEND_PORTS.join(", ")}). Every API ` +
      `call from the frontend would be rejected. Use one of those ports, or add your port to ` +
      `the allowlist in app.js if you really need a different one.\n`
  );
  process.exit(1);
}

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const out = {};
  for (const rawLine of fs.readFileSync(filePath, "utf8").split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

// Refuse to run unless the target database is unambiguously a test/staging
// database. This is deliberately paranoid: this mode runs a real dev server
// (which can create, edit, void invoices; issue stock; delete workers) —
// there is no in-memory sandbox backstopping it here.
function assertSafeToRun(liveEnv) {
  const fail = (msg) => {
    console.error(`\n[test:e2e:live] REFUSING TO START: ${msg}\n`);
    process.exit(1);
  };

  if (!fs.existsSync(LIVE_ENV_PATH)) {
    fail(
      `backend/.env.e2e-live not found. Copy backend/.env.e2e-live.example to ` +
        `backend/.env.e2e-live and point MONGO_URI at a TEST/STAGING database ` +
        `(never production).`
    );
  }

  const mongoUri = liveEnv.MONGO_URI;
  if (!mongoUri) {
    fail("backend/.env.e2e-live has no MONGO_URI set.");
  }

  let dbName;
  try {
    dbName = new URL(mongoUri).pathname.replace(/^\//, "");
  } catch {
    fail(`MONGO_URI in backend/.env.e2e-live is not a valid URI.`);
  }

  if (!dbName) {
    fail(
      `Could not determine a database name from MONGO_URI in backend/.env.e2e-live ` +
        `(no /<dbname> path segment). Refusing to run against an unnamed/default database.`
    );
  }

  if (!/test|staging|e2e/i.test(dbName)) {
    fail(
      `Database name "${dbName}" (from backend/.env.e2e-live) doesn't look like a ` +
        `test database — it must contain "test", "staging", or "e2e". This check exists ` +
        `so a copy-paste of the real MONGO_URI can never silently run live E2E tests ` +
        `against production data.`
    );
  }

  if (dbName.toLowerCase() === "spn-text") {
    fail(`Database name "${dbName}" matches the known production database name.`);
  }

  const realEnv = parseEnvFile(REAL_ENV_PATH);
  if (realEnv && realEnv.MONGO_URI && realEnv.MONGO_URI === mongoUri) {
    fail(
      `MONGO_URI in backend/.env.e2e-live is identical to backend/.env's MONGO_URI. ` +
        `Live E2E tests must use a separate database from your normal dev/production one.`
    );
  }

  console.log(`[test:e2e:live] Safety check passed — target database: "${dbName}"`);
  return { mongoUri, dbName };
}

// waitForUrl() below only checks "does something answer this URL" — if a
// server (e.g. a leftover dev process from an earlier session, possibly
// pointed at the REAL database) is already listening on the target port,
// that check would pass immediately against THAT server, and every test
// would silently run against it instead of the one this script spawns.
// Refuse to even try if the port is already taken.
function assertPortFree(port, label) {
  return new Promise((resolve, reject) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      reject(
        new Error(
          `Port ${port} (${label}) is already in use by another process. ` +
            `Refusing to start — Playwright would silently end up testing against ` +
            `whatever is already running there instead of this run's servers, which ` +
            `may be pointed at a different (possibly real) database. Stop whatever is ` +
            `on port ${port} first, or set E2E_LIVE_${label.toUpperCase()}_PORT to a free one.`
        )
      );
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(); // connection refused/timed out — nothing listening, port is free
    });
  });
}

async function waitForUrl(url, { label, timeoutMs = 60000 }) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

function spawnServer(command, args, cwd, env, label) {
  const child = spawn(command, args, {
    cwd,
    env,
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => process.stdout.write(`[${label}] ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`[${label}] ${d}`));
  return child;
}

function killTree(child, label) {
  return new Promise((resolve) => {
    if (!child || child.killed || child.exitCode !== null) return resolve();
    treeKill(child.pid, "SIGTERM", (err) => {
      if (err) console.error(`[test:e2e:live] failed to kill ${label}:`, err.message);
      resolve();
    });
  });
}

async function seedFixtures(mongoUri) {
  // Idempotent upserts only — never deletes or touches unrelated data in
  // the target database. Mirrors the fixtures the isolated suite seeds,
  // since the same spec files (tests/e2e/*.spec.js) run unmodified here.
  const mongoose = require(path.join(BACKEND_DIR, "node_modules", "mongoose"));
  const bcrypt = require(path.join(BACKEND_DIR, "node_modules", "bcryptjs"));

  const conn = await mongoose.createConnection(mongoUri).asPromise();
  try {
    const { User, Customer, TowelType, Color } = require(
      path.join(BACKEND_DIR, "src", "models")
    );
    // Bind the shared model schemas to our own connection instead of the
    // default mongoose connection (which this script never connects).
    const UserModel = conn.model("User", User.schema);
    const CustomerModel = conn.model("Customer", Customer.schema);
    const TowelTypeModel = conn.model("TowelType", TowelType.schema);
    const ColorModel = conn.model("Color", Color.schema);

    let admin = await UserModel.findOne({ username: "e2eadmin" });
    if (!admin) {
      const passwordHash = await bcrypt.hash("Password123!", 10);
      admin = await UserModel.create({
        name: "E2E Live Admin",
        username: "e2eadmin",
        passwordHash,
        role: "admin",
        isActive: true,
      });
      console.log("[test:e2e:live] seeded e2eadmin user");
    } else if (!admin.isActive) {
      admin.isActive = true;
      await admin.save();
    }

    await TowelTypeModel.findOneAndUpdate(
      { name: "Cotton" },
      {
        $setOnInsert: {
          name: "Cotton",
          requiresWarpNumber: false,
          isActive: true,
          createdBy: admin._id,
          updatedBy: admin._id,
        },
      },
      { upsert: true }
    );

    await ColorModel.findOneAndUpdate(
      { name: "White", colorType: "cone" },
      {
        $setOnInsert: {
          name: "White",
          colorType: "cone",
          isActive: true,
          createdBy: admin._id,
          updatedBy: admin._id,
        },
      },
      { upsert: true }
    );

    await CustomerModel.findOneAndUpdate(
      { name: "E2E Test Customer" },
      {
        $setOnInsert: {
          name: "E2E Test Customer",
          isActive: true,
          createdBy: admin._id,
          updatedBy: admin._id,
        },
      },
      { upsert: true }
    );

    console.log("[test:e2e:live] fixtures ready");
  } finally {
    await conn.close();
  }
}

// Hoisted so the SIGINT handler can tear these down too — Ctrl+C must not
// leave the spawned dev servers orphaned and still connected to the test DB.
let backend, frontend;

async function main() {
  const liveEnv = parseEnvFile(LIVE_ENV_PATH) || {};
  const { mongoUri } = assertSafeToRun(liveEnv);

  await assertPortFree(Number(BACKEND_PORT), "backend");
  await assertPortFree(Number(FRONTEND_PORT), "frontend");

  await seedFixtures(mongoUri);

  const backendEnv = {
    ...process.env,
    ...liveEnv,
    PORT: BACKEND_PORT,
  };
  const frontendEnv = {
    ...process.env,
    VITE_API_URL: `${BACKEND_URL}/api`,
  };

  let playwrightExitCode = 1;

  try {
    console.log(`[test:e2e:live] starting backend (npm run dev) on ${BACKEND_URL} ...`);
    backend = spawnServer("npm", ["run", "dev"], BACKEND_DIR, backendEnv, "backend");
    await waitForUrl(BACKEND_URL, { label: "backend" });
    console.log("[test:e2e:live] backend is up");

    console.log(
      `[test:e2e:live] starting frontend (npm run dev) on ${FRONTEND_URL} ...`
    );
    frontend = spawnServer(
      "npm",
      ["run", "dev", "--", "--port", FRONTEND_PORT, "--strictPort"],
      FRONTEND_DIR,
      frontendEnv,
      "frontend"
    );
    await waitForUrl(FRONTEND_URL, { label: "frontend" });
    console.log("[test:e2e:live] frontend is up");

    console.log("[test:e2e:live] running Playwright against the live stack...");
    playwrightExitCode = await new Promise((resolve) => {
      const pw = spawn(
        "npx",
        [
          "playwright",
          "test",
          "--config",
          path.join(__dirname, "playwright.live.config.js"),
        ],
        {
          cwd: FRONTEND_DIR,
          env: { ...process.env, E2E_LIVE_FRONTEND_URL: FRONTEND_URL },
          shell: true,
          stdio: "inherit",
        }
      );
      pw.on("close", (code) => resolve(code ?? 1));
    });
  } finally {
    console.log("[test:e2e:live] shutting down backend/frontend...");
    await Promise.all([killTree(backend, "backend"), killTree(frontend, "frontend")]);
  }

  process.exit(playwrightExitCode);
}

let shuttingDownFromSignal = false;
process.on("SIGINT", async () => {
  if (shuttingDownFromSignal) return; // second Ctrl+C — don't double-run
  shuttingDownFromSignal = true;
  console.log("\n[test:e2e:live] interrupted — shutting down backend/frontend...");
  await Promise.all([killTree(backend, "backend"), killTree(frontend, "frontend")]);
  process.exit(130);
});

main().catch((err) => {
  console.error("[test:e2e:live] failed:", err);
  process.exit(1);
});

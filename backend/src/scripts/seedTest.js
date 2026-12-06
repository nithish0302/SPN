/* eslint-disable no-console */
/**
 * SPN TEX Production ERP — Idempotent Local Test Seed Script
 *
 * Strictly restricted to: mongodb://127.0.0.1:27017/spntex_test
 * Never connects to MongoDB Atlas or remote hosts, never drops the database,
 * and never duplicates records when executed multiple times.
 *
 * Usage:
 *   npm run seed:test        (from backend directory)
 *   node src/scripts/seedTest.js
 */

const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const mongoose = require("mongoose");
const { hashPassword, comparePassword } = require("../utils/auth");
const CompanySettings = require("../models/CompanySettings");
const {
  User,
  TowelType,
  Color,
  Beam,
  Worker,
  Machine,
  WorkerRate,
  ConeStock,
  WrapStock,
  Warp,
  ProductionEntry,
  TowelStock,
  WorkerPayment,
  Customer,
  Invoice,
  CustomerPayment,
} = require("../models");

const APPROVED_DB_NAME = "spntex_test";

function verifyLocalTestUri(uri) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run seedTest when NODE_ENV=production.");
  }
  if (!uri || typeof uri !== "string") {
    throw new Error(
      "MONGO_URI is not set. Set MONGO_URI=mongodb://127.0.0.1:27017/spntex_test in backend/.env"
    );
  }
  const trimmed = uri.trim();
  if (trimmed.startsWith("mongodb+srv://")) {
    throw new Error(
      "Refusing to run seedTest against mongodb+srv:// (Atlas/remote URIs are blocked)."
    );
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid MONGO_URI format.");
  }

  const dbName = parsed.pathname.replace(/^\/+/, "").split("/")[0];
  const port = parsed.port || "27017";

  if (
    parsed.protocol !== "mongodb:" ||
    parsed.hostname !== "127.0.0.1" ||
    port !== "27017" ||
    dbName !== APPROVED_DB_NAME
  ) {
    throw new Error(
      `Refusing to seed unapproved target (${parsed.protocol}//${parsed.hostname}:${port}/${dbName}). Only mongodb://127.0.0.1:27017/spntex_test is permitted.`
    );
  }

  return `${parsed.protocol}//${parsed.hostname}:${port}/${dbName}`;
}

const utcDate = (y, m, d, hour = 6) => new Date(Date.UTC(y, m - 1, d, hour, 0, 0, 0));
const round2 = (n) => Number(Number(n || 0).toFixed(2));

function createTracker() {
  const stats = {};
  const bump = (col, kind) => {
    if (!stats[col]) stats[col] = { created: 0, updated: 0, skipped: 0 };
    stats[col][kind] += 1;
  };
  return { stats, bump };
}

function valuesEqual(actual, expected) {
  if (expected === undefined) return true;
  if (actual === null || actual === undefined || expected === null) {
    return (actual ?? null) === (expected ?? null);
  }
  if (expected instanceof Date) {
    const actualDate = actual instanceof Date ? actual : new Date(actual);
    return !Number.isNaN(actualDate.getTime()) && actualDate.toISOString() === expected.toISOString();
  }
  if (mongoose.isValidObjectId(expected) && (typeof actual === "object" || typeof actual === "string")) {
    if (expected._bsontype === "ObjectId" || expected instanceof mongoose.Types.ObjectId) {
      return actual.toString() === expected.toString();
    }
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return false;
    return expected.every((item, idx) => valuesEqual(actual[idx], item));
  }
  if (typeof expected === "object") {
    const plainActual = typeof actual.toObject === "function" ? actual.toObject() : actual;
    if (typeof plainActual !== "object" || plainActual === null) return false;
    return Object.entries(expected).every(([k, v]) => valuesEqual(plainActual[k], v));
  }
  return actual === expected;
}

async function upsertByFilter(Model, collectionName, filter, data, tracker, { alwaysUpdate = false } = {}) {
  const existing = await Model.findOne(filter);
  if (!existing) {
    const doc = await Model.create({ ...filter, ...data });
    tracker.bump(collectionName, "created");
    return doc;
  }

  let changed = alwaysUpdate;
  if (!changed) {
    const plain = existing.toObject();
    for (const [key, val] of Object.entries(data)) {
      if (!valuesEqual(plain[key], val)) {
        changed = true;
        break;
      }
    }
  }

  if (changed) {
    Object.assign(existing, data);
    await existing.save();
    tracker.bump(collectionName, "updated");
  } else {
    tracker.bump(collectionName, "skipped");
  }
  return existing;
}

async function seedTest() {
  const verifiedUri = verifyLocalTestUri(process.env.MONGO_URI);
  console.log(`🔒 Verified local test MongoDB URI: ${verifiedUri}`);

  await mongoose.connect(verifiedUri, { serverSelectionTimeoutMS: 10000 });
  if (mongoose.connection.name !== APPROVED_DB_NAME) {
    throw new Error(`Connected to unexpected database "${mongoose.connection.name}". Aborting.`);
  }
  console.log(`✅ Connected to local database: ${mongoose.connection.name}`);

  const tracker = createTracker();

  // ── 1. TEST ADMIN USER (spntex / spn1111) ──────────────────────────────────
  let adminUser = await User.findOne({ username: "spntex" }).select("+passwordHash");
  if (!adminUser) {
    const passwordHash = await hashPassword("spn1111");
    adminUser = await User.create({
      name: "SPN TEX Admin",
      username: "spntex",
      passwordHash,
      role: "admin",
      isActive: true,
    });
    tracker.bump("users", "created");
  } else {
    const passwordValid = adminUser.passwordHash
      ? await comparePassword("spn1111", adminUser.passwordHash)
      : false;
    const needsUpdate =
      !passwordValid ||
      adminUser.role !== "admin" ||
      adminUser.isActive !== true ||
      adminUser.name !== "SPN TEX Admin";

    if (needsUpdate) {
      if (!passwordValid) {
        adminUser.passwordHash = await hashPassword("spn1111");
      }
      adminUser.name = "SPN TEX Admin";
      adminUser.role = "admin";
      adminUser.isActive = true;
      await adminUser.save();
      tracker.bump("users", "updated");
    } else {
      tracker.bump("users", "skipped");
    }
  }
  const adminId = adminUser._id;

  // ── 2. COMPANY SETTINGS ────────────────────────────────────────────────────
  await upsertByFilter(
    CompanySettings,
    "companysettings",
    { companyName: "S.P.N TEX" },
    {
      address: "42, Weaver Colony, Bhavani Main Road, Komarapalayam, Namakkal, Tamil Nadu - 638183",
      gstin: "33AABCS1429B1Z5",
      state: "Tamil Nadu",
      stateCode: "33",
      phone: "9842711223",
      email: "accounts@spntex.in",
      bankName: "Tamilnad Mercantile Bank",
      bankAccountHolder: "S.P.N TEX",
      bankAccountNo: "145100050304821",
      bankIfsc: "TMBL0000145",
      bankBranch: "Komarapalayam",
      declaration:
        "We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct",
      createdBy: adminId,
      updatedBy: adminId,
    },
    tracker
  );

  // ── 3. TOWEL TYPES ─────────────────────────────────────────────────────────
  const towelTypeDefs = [
    {
      name: "Cotton",
      requiresWarpNumber: true,
      usesTwoConColors: false,
      coneColorGramsPerTowel: 12,
      meterPerTowel: 0.25,
      isActive: true,
    },
    {
      name: "Catlook",
      requiresWarpNumber: false,
      usesTwoConColors: true,
      coneColorGramsPerTowel: 8,
      secondaryConeColorName: "White",
      secondaryConeGramsPerTowel: 4,
      meterPerTowel: 0.28,
      isActive: true,
    },
    {
      name: "Jacquard Dobby",
      requiresWarpNumber: true,
      usesTwoConColors: false,
      coneColorGramsPerTowel: 15,
      meterPerTowel: 0.3,
      isActive: true,
    },
  ];
  const towelTypesByName = {};
  for (const tt of towelTypeDefs) {
    towelTypesByName[tt.name] = await upsertByFilter(
      TowelType,
      "towelTypes",
      { name: tt.name },
      { ...tt, createdBy: adminId, updatedBy: adminId },
      tracker
    );
  }
  const ttCotton = towelTypesByName.Cotton;
  const ttCatlook = towelTypesByName.Catlook;
  const ttJacquard = towelTypesByName["Jacquard Dobby"];

  // ── 4. COLORS ──────────────────────────────────────────────────────────────
  const colorDefs = [
    { name: "White", colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Blue", colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Yellow", colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Green", colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Orange", colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Red", colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Pink", colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Purple", colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Black", colorType: "warp", colorSubType: "both", isActive: true },
    { name: "Grey", colorType: "warp", colorSubType: "both", isActive: true },
    { name: "White", colorType: "cone", isActive: true },
    { name: "Orange", colorType: "cone", isActive: true },
    { name: "Blue", colorType: "cone", isActive: true },
    { name: "Red", colorType: "cone", isActive: true },
    { name: "Yellow", colorType: "cone", isActive: true },
  ];
  const colorMap = {};
  for (const c of colorDefs) {
    colorMap[`${c.colorType}:${c.name}`] = await upsertByFilter(
      Color,
      "colors",
      { name: c.name, colorType: c.colorType },
      { ...c, createdBy: adminId, updatedBy: adminId },
      tracker
    );
  }
  const wcWhite = colorMap["warp:White"];
  const wcBlue = colorMap["warp:Blue"];
  const wcYellow = colorMap["warp:Yellow"];
  const wcGreen = colorMap["warp:Green"];
  const wcOrange = colorMap["warp:Orange"];
  const wcRed = colorMap["warp:Red"];
  const wcPink = colorMap["warp:Pink"];
  const wcBlack = colorMap["warp:Black"];

  // ── 5. BEAMS ───────────────────────────────────────────────────────────────
  const inUseBeams = new Set(["BM-001", "BM-002", "BM-003"]);
  for (let i = 1; i <= 10; i++) {
    const beamNumber = `BM-${String(i).padStart(3, "0")}`;
    await upsertByFilter(
      Beam,
      "beams",
      { beamNumber },
      {
        status: inUseBeams.has(beamNumber) ? "in-use" : "available",
        notes: inUseBeams.has(beamNumber) ? "Assigned to active loom warp" : "Ready in beam yard",
      },
      tracker
    );
  }

  // ── 6. WORKERS, MACHINES & RATES ───────────────────────────────────────────
  const workerDefs = [
    {
      name: "Mani",
      phone: "9876543210",
      isActive: true,
      capableTowelTypeIds: [ttCotton._id, ttCatlook._id, ttJacquard._id],
      rate: 2.5,
      machines: [
        { machineNumber: "M-01", label: "Loom 1 - Cotton/Dobby" },
        { machineNumber: "M-02", label: "Loom 2 - Catlook" },
        { machineNumber: "M-03", label: "Loom 3 - Standby" },
      ],
    },
    {
      name: "Ramesh",
      phone: "9876543211",
      isActive: true,
      capableTowelTypeIds: [ttCotton._id, ttCatlook._id],
      rate: 2.25,
      machines: [
        { machineNumber: "M-01", label: "Loom 4 - Cotton" },
        { machineNumber: "M-02", label: "Loom 5 - Mixed" },
      ],
    },
    {
      name: "Suresh",
      phone: "9876543212",
      isActive: true,
      capableTowelTypeIds: [ttCotton._id, ttCatlook._id, ttJacquard._id],
      rate: 2.0,
      machines: [
        { machineNumber: "M-01", label: "Loom 6 - Catlook" },
        { machineNumber: "M-02", label: "Loom 7 - Cotton" },
      ],
    },
    {
      name: "Karthik",
      phone: "9876543213",
      isActive: true,
      capableTowelTypeIds: [ttCotton._id, ttJacquard._id],
      rate: 2.75,
      machines: [
        { machineNumber: "M-01", label: "Loom 8 - Jacquard" },
        { machineNumber: "M-02", label: "Loom 9 - Cotton" },
      ],
    },
  ];

  const workersByName = {};
  const machinesByKey = {};
  const rateByKey = {};
  const rateEffectiveFrom = utcDate(2026, 10, 1, 0);

  for (const wDef of workerDefs) {
    const worker = await upsertByFilter(
      Worker,
      "workers",
      { name: wDef.name },
      {
        phone: wDef.phone,
        isActive: wDef.isActive,
        capableTowelTypeIds: wDef.capableTowelTypeIds,
        notes: "Local test loom operator",
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
    workersByName[wDef.name] = worker;

    for (const mDef of wDef.machines) {
      const machine = await upsertByFilter(
        Machine,
        "machines",
        { workerId: worker._id, machineNumber: mDef.machineNumber },
        { label: mDef.label, isActive: true, createdBy: adminId, updatedBy: adminId },
        tracker
      );
      machinesByKey[`${wDef.name}:${mDef.machineNumber}`] = machine;
    }

    for (const ttId of wDef.capableTowelTypeIds) {
      const ttName =
        Object.values(towelTypesByName).find((t) => t._id.equals(ttId))?.name || "";
      const rate = await upsertByFilter(
        WorkerRate,
        "workerRates",
        {
          workerId: worker._id,
          towelTypeId: ttId,
          effectiveFrom: rateEffectiveFrom,
        },
        {
          perTowelRate: wDef.rate,
          towelTypeName: ttName,
          effectiveTo: null,
          createdBy: adminId,
        },
        tracker
      );
      rateByKey[`${wDef.name}:${ttName}`] = rate;
    }
  }

  // ── 7. CONE STOCK (RAW MATERIALS) ──────────────────────────────────────────
  const coneStockDefs = [
    { name: "White", onHand: 120, received: 160, issued: 40 },
    { name: "Orange", onHand: 85, received: 105, issued: 20 },
    { name: "Blue", onHand: 60, received: 75, issued: 15 },
    { name: "Red", onHand: 45, received: 55, issued: 10 },
    { name: "Yellow", onHand: 7.5, received: 20, issued: 12.5 }, // Low stock alert (< 10kg)
  ];

  for (const cs of coneStockDefs) {
    const color = colorMap[`cone:${cs.name}`];
    await upsertByFilter(
      ConeStock,
      "coneStocks",
      { colorId: color._id },
      {
        colorName: cs.name,
        netWeightOnHand: cs.onHand,
        totalNetReceived: cs.received,
        totalNetIssued: cs.issued,
        movements: [
          {
            type: "receipt",
            grossWeight: round2(cs.received + 3),
            cardboardWeight: 3,
            netWeight: cs.received,
            notes: `Opening cone yarn purchase (${cs.name})`,
            stockBefore: 0,
            stockAfter: cs.received,
            movementAt: utcDate(2026, 10, 28, 9),
            createdBy: adminId,
          },
          {
            type: "issue",
            netWeight: cs.issued,
            notes: `Weft yarn issued for November loom runs (${cs.name})`,
            workerId: workersByName.Mani._id,
            stockBefore: cs.received,
            stockAfter: cs.onHand,
            movementAt: utcDate(2026, 11, 4, 10),
            createdBy: adminId,
          },
        ],
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
  }

  // ── 8. WRAP STOCKS & WARPS ─────────────────────────────────────────────────
  const wrapDefs = [
    { tag: "[SEED:WRAP-01]", towel: ttCotton, color: wcWhite, beamNumber: "BM-001", meter: 1200, weight: 2.5, status: "in-use" },
    { tag: "[SEED:WRAP-02]", towel: ttCotton, color: wcBlue, beamNumber: "BM-002", meter: 1000, weight: 2.2, status: "in-use" },
    { tag: "[SEED:WRAP-03]", towel: ttJacquard, color: wcBlack, beamNumber: "BM-003", meter: 1400, weight: 3.1, status: "in-use" },
    { tag: "[SEED:WRAP-04]", towel: ttCatlook, color: wcOrange, beamNumber: null, meter: 1200, weight: 2.0, status: "in-use" },
    { tag: "[SEED:WRAP-05]", towel: ttCatlook, color: wcRed, beamNumber: null, meter: 1000, weight: 1.8, status: "in-use" },
    { tag: "[SEED:WRAP-06]", towel: ttCotton, color: wcGreen, beamNumber: "BM-004", meter: 1100, weight: 2.3, status: "consumed" },
    { tag: "[SEED:WRAP-07]", towel: ttCotton, color: wcYellow, beamNumber: "BM-005", meter: 1600, weight: 3.4, status: "available" },
    { tag: "[SEED:WRAP-08]", towel: ttCotton, color: wcWhite, beamNumber: "BM-006", meter: 1500, weight: 3.0, status: "available" },
    { tag: "[SEED:WRAP-09]", towel: ttCatlook, color: wcPink, beamNumber: null, meter: 1300, weight: 2.1, status: "available" },
    { tag: "[SEED:WRAP-10]", towel: ttJacquard, color: wcBlue, beamNumber: "BM-007", meter: 1250, weight: 2.7, status: "available" },
  ];

  const wrapsByTag = {};
  for (const wd of wrapDefs) {
    wrapsByTag[wd.tag] = await upsertByFilter(
      WrapStock,
      "wrapstocks",
      { notes: wd.tag },
      {
        towelTypeId: wd.towel._id,
        towelTypeName: wd.towel.name,
        colorId: wd.color._id,
        colorName: wd.color.name,
        beamNumber: wd.beamNumber,
        meter: wd.meter,
        weight: wd.weight,
        status: wd.status,
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
  }

  const warpDefs = [
    {
      tag: "[SEED:WARP-01]",
      wrapTag: "[SEED:WRAP-01]",
      towel: ttCotton,
      color: wcWhite,
      warpNumber: "WP-101",
      beamNumber: "BM-001",
      weight: 2.5,
      length: 1200,
      targetTowels: 4800,
      goodProduced: 3100,
      defectiveProduced: 45,
      status: "active",
      worker: workersByName.Mani,
      machine: machinesByKey["Mani:M-01"],
      assignedAt: utcDate(2026, 11, 2, 8),
      completedAt: null,
      transferHistory: [],
    },
    {
      tag: "[SEED:WARP-02]",
      wrapTag: "[SEED:WRAP-04]",
      towel: ttCatlook,
      color: wcOrange,
      warpNumber: null,
      beamNumber: null,
      weight: 2.0,
      length: 1200,
      targetTowels: 4000,
      goodProduced: 1900,
      defectiveProduced: 25,
      status: "active",
      worker: workersByName.Mani,
      machine: machinesByKey["Mani:M-02"],
      assignedAt: utcDate(2026, 11, 5, 8),
      completedAt: null,
      transferHistory: [],
    },
    {
      tag: "[SEED:WARP-03]",
      wrapTag: "[SEED:WRAP-02]",
      towel: ttCotton,
      color: wcBlue,
      warpNumber: "WP-102",
      beamNumber: "BM-002",
      weight: 2.2,
      length: 1000,
      targetTowels: 3800,
      goodProduced: 2200,
      defectiveProduced: 30,
      status: "active",
      worker: workersByName.Ramesh,
      machine: machinesByKey["Ramesh:M-01"],
      assignedAt: utcDate(2026, 11, 4, 9),
      completedAt: null,
      transferHistory: [],
    },
    {
      tag: "[SEED:WARP-04]",
      wrapTag: "[SEED:WRAP-05]",
      towel: ttCatlook,
      color: wcRed,
      warpNumber: null,
      beamNumber: null,
      weight: 1.8,
      length: 1000,
      targetTowels: 3600,
      goodProduced: 2400,
      defectiveProduced: 20,
      status: "active",
      worker: workersByName.Suresh,
      machine: machinesByKey["Suresh:M-01"],
      assignedAt: utcDate(2026, 11, 6, 9),
      completedAt: null,
      transferHistory: [],
    },
    {
      tag: "[SEED:WARP-05]",
      wrapTag: "[SEED:WRAP-03]",
      towel: ttJacquard,
      color: wcBlack,
      warpNumber: "WP-103",
      beamNumber: "BM-003",
      weight: 3.1,
      length: 1400,
      targetTowels: 4200,
      goodProduced: 1800,
      defectiveProduced: 15,
      status: "active",
      worker: workersByName.Karthik,
      machine: machinesByKey["Karthik:M-01"],
      assignedAt: utcDate(2026, 11, 8, 9),
      completedAt: null,
      transferHistory: [
        {
          fromWorkerId: workersByName.Ramesh._id,
          fromMachineId: machinesByKey["Ramesh:M-02"]._id,
          fromMachineNumber: "M-02",
          toWorkerId: workersByName.Karthik._id,
          toMachineId: machinesByKey["Karthik:M-01"]._id,
          toMachineNumber: "M-01",
          reason: "Reassigned to Jacquard Dobby specialist loom",
          transferredAt: utcDate(2026, 11, 10, 14),
          transferredBy: adminId,
        },
      ],
    },
    {
      tag: "[SEED:WARP-06]",
      wrapTag: "[SEED:WRAP-06]",
      towel: ttCotton,
      color: wcGreen,
      warpNumber: "WP-100",
      beamNumber: "BM-004",
      weight: 2.3,
      length: 1100,
      targetTowels: 3200,
      goodProduced: 3200,
      defectiveProduced: 40,
      status: "completed",
      worker: workersByName.Mani,
      machine: machinesByKey["Mani:M-03"],
      assignedAt: utcDate(2026, 10, 15, 8),
      completedAt: utcDate(2026, 10, 30, 18),
      transferHistory: [],
    },
  ];

  const warpsByTag = {};
  for (const w of warpDefs) {
    const assignmentHistory = [
      {
        workerId: w.transferHistory.length ? workersByName.Ramesh._id : w.worker._id,
        machineId: w.transferHistory.length ? machinesByKey["Ramesh:M-02"]._id : w.machine._id,
        machineNumber: w.transferHistory.length ? "M-02" : w.machine.machineNumber,
        action: "assigned",
        assignedAt: w.assignedAt,
        assignedBy: adminId,
      },
      ...(w.transferHistory.length
        ? [
            {
              workerId: w.worker._id,
              machineId: w.machine._id,
              machineNumber: w.machine.machineNumber,
              action: "transferred",
              assignedAt: w.transferHistory[0].transferredAt,
              assignedBy: adminId,
            },
          ]
        : []),
    ];

    const isCompleted = w.status === "completed";
    const warpDoc = await upsertByFilter(
      Warp,
      "warps",
      { notes: w.tag },
      {
        towelTypeId: w.towel._id,
        towelTypeName: w.towel.name,
        warpNumber: w.warpNumber,
        beamNumber: w.beamNumber,
        colorId: w.color._id,
        colorName: w.color.name,
        weight: w.weight,
        length: w.length,
        targetTowels: w.targetTowels,
        goodProduced: w.goodProduced,
        defectiveProduced: w.defectiveProduced,
        status: w.status,
        assignedWorkerId: isCompleted ? null : w.worker._id,
        assignedMachineId: isCompleted ? null : w.machine._id,
        assignedMachineNumber: isCompleted ? null : w.machine.machineNumber,
        assignedAt: isCompleted ? null : w.assignedAt,
        completedAt: w.completedAt,
        completionReason: isCompleted ? "Target fulfilled" : null,
        assignmentHistory,
        transferHistory: w.transferHistory,
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
    warpsByTag[w.tag] = { doc: warpDoc, def: w };

    const linkedWrap = wrapsByTag[w.wrapTag];
    if (linkedWrap && (!linkedWrap.assignedWarpId || !linkedWrap.assignedWarpId.equals(warpDoc._id))) {
      linkedWrap.assignedWarpId = warpDoc._id;
      await linkedWrap.save();
    }
  }

  // ── 9. PRODUCTION ENTRIES ──────────────────────────────────────────────────
  const prodSpecs = [
    { tag: "[SEED:PROD-01]", warpTag: "[SEED:WARP-01]", date: utcDate(2026, 11, 7), good: 1100, def: 15 },
    { tag: "[SEED:PROD-02]", warpTag: "[SEED:WARP-01]", date: utcDate(2026, 11, 18), good: 1100, def: 15 },
    { tag: "[SEED:PROD-03]", warpTag: "[SEED:WARP-01]", date: utcDate(2026, 12, 2), good: 900, def: 15 },
    { tag: "[SEED:PROD-04]", warpTag: "[SEED:WARP-02]", date: utcDate(2026, 11, 11), good: 1000, def: 10 },
    { tag: "[SEED:PROD-05]", warpTag: "[SEED:WARP-02]", date: utcDate(2026, 11, 24), good: 900, def: 15 },
    { tag: "[SEED:PROD-06]", warpTag: "[SEED:WARP-03]", date: utcDate(2026, 11, 12), good: 1200, def: 15 },
    { tag: "[SEED:PROD-07]", warpTag: "[SEED:WARP-03]", date: utcDate(2026, 11, 27), good: 1000, def: 15 },
    { tag: "[SEED:PROD-08]", warpTag: "[SEED:WARP-04]", date: utcDate(2026, 11, 14), good: 1300, def: 10 },
    { tag: "[SEED:PROD-09]", warpTag: "[SEED:WARP-04]", date: utcDate(2026, 12, 1), good: 1100, def: 10 },
    { tag: "[SEED:PROD-10]", warpTag: "[SEED:WARP-05]", date: utcDate(2026, 11, 21), good: 1800, def: 15 },
    { tag: "[SEED:PROD-11]", warpTag: "[SEED:WARP-06]", date: utcDate(2026, 10, 22), good: 1700, def: 20 },
    { tag: "[SEED:PROD-12]", warpTag: "[SEED:WARP-06]", date: utcDate(2026, 10, 30), good: 1500, def: 20 },
  ];

  const prodDocsByTag = {};
  for (const ps of prodSpecs) {
    const { doc: warp, def: warpDef } = warpsByTag[ps.warpTag];
    const workerDoc = warpDef.worker;
    const machineDoc = warpDef.machine;
    const rateDoc = rateByKey[`${workerDoc.name}:${warp.towelTypeName}`];
    const qty = ps.good + ps.def;
    const earnings = round2(ps.good * rateDoc.perTowelRate);

    prodDocsByTag[ps.tag] = await upsertByFilter(
      ProductionEntry,
      "productionentries",
      { notes: ps.tag },
      {
        warpId: warp._id,
        machineId: machineDoc._id,
        machineNumber: machineDoc.machineNumber,
        workerId: workerDoc._id,
        workerName: workerDoc.name,
        productionDate: ps.date,
        rows: [
          {
            towelTypeId: warp.towelTypeId,
            towelTypeName: warp.towelTypeName,
            colorId: warp.colorId,
            colorName: warp.colorName,
            quantity: qty,
            goodQuantity: ps.good,
            defectiveQuantity: ps.def,
            rateSnapshot: {
              perTowelRate: rateDoc.perTowelRate,
              workerRateId: rateDoc._id,
              effectiveFrom: rateDoc.effectiveFrom,
            },
            earningsAmount: earnings,
          },
        ],
        totalQuantity: qty,
        totalEarningsAmount: earnings,
        status: "active",
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
  }

  // ── 10. WORKER PAYMENTS & EARNINGS RECONCILIATION ──────────────────────────
  const wPayDefs = [
    { tag: "[SEED:WPAY-01]", worker: "Mani", amount: 5000, date: utcDate(2026, 11, 10), method: "bank_transfer" },
    { tag: "[SEED:WPAY-02]", worker: "Mani", amount: 4500, date: utcDate(2026, 11, 25), method: "upi" },
    { tag: "[SEED:WPAY-03]", worker: "Ramesh", amount: 2500, date: utcDate(2026, 11, 16), method: "cash" },
    { tag: "[SEED:WPAY-04]", worker: "Suresh", amount: 2200, date: utcDate(2026, 11, 20), method: "upi" },
    { tag: "[SEED:WPAY-05]", worker: "Karthik", amount: 3000, date: utcDate(2026, 11, 28), method: "bank_transfer" },
    { tag: "[SEED:WPAY-06]", worker: "Ramesh", amount: 1200, date: utcDate(2026, 12, 3), method: "cash" },
  ];

  for (const wp of wPayDefs) {
    const wDoc = workersByName[wp.worker];
    await upsertByFilter(
      WorkerPayment,
      "workerPayments",
      { notes: wp.tag },
      {
        workerId: wDoc._id,
        workerName: wDoc.name,
        amount: wp.amount,
        paymentDate: wp.date,
        paymentMethod: wp.method,
        status: "active",
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );
  }

  for (const worker of Object.values(workersByName)) {
    const [earnAgg, payAgg] = await Promise.all([
      ProductionEntry.aggregate([
        { $match: { workerId: worker._id, status: "active" } },
        { $group: { _id: null, total: { $sum: "$totalEarningsAmount" } } },
      ]),
      WorkerPayment.aggregate([
        { $match: { workerId: worker._id, status: "active" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);
    const totalEarnings = round2(earnAgg[0]?.total || 0);
    const totalPaid = round2(payAgg[0]?.total || 0);
    await Worker.updateOne(
      { _id: worker._id },
      {
        totalEarnings,
        totalPaid,
        pendingBalance: round2(Math.max(0, totalEarnings - totalPaid)),
      }
    );
  }

  // ── 11. CUSTOMERS ──────────────────────────────────────────────────────────
  const customerDefs = [
    {
      name: "Sri Murugan Textiles",
      gstNumber: "33AAACS4123D1Z1",
      phone: "9842211001",
      address: "118, Oppanakara Street, Town Hall, Coimbatore - 641001",
      shipToName: "Sri Murugan Textiles (Central Godown)",
      shipToAddress: "Plot 19, SIDCO Industrial Estate, Kurichi, Coimbatore - 641021",
      state: "Tamil Nadu",
      stateCode: "33",
      pincode: "641001",
      rates: [
        { towelTypeName: "Cotton", ratePerTowel: 92 },
        { towelTypeName: "Catlook", ratePerTowel: 110 },
        { towelTypeName: "Jacquard Dobby", ratePerTowel: 145 },
      ],
    },
    {
      name: "Kaveri Handlooms & Exports",
      gstNumber: "33AABCK7890E1Z2",
      phone: "9842322002",
      address: "45, Brough Road, Near Textile Market, Erode - 638001",
      shipToName: "Kaveri Exports Dispatch Hub",
      shipToAddress: "NH-47 Logistics Park, Perundurai, Erode - 638052",
      state: "Tamil Nadu",
      stateCode: "33",
      pincode: "638001",
      rates: [
        { towelTypeName: "Cotton", ratePerTowel: 90 },
        { towelTypeName: "Catlook", ratePerTowel: 108 },
        { towelTypeName: "Jacquard Dobby", ratePerTowel: 142 },
      ],
    },
    {
      name: "Lakshmi Bath Linen Co.",
      gstNumber: "33AADCL5512F1Z9",
      phone: "9842433003",
      address: "74, Kovai Road, Sengunthapuram, Karur - 639002",
      shipToName: "Lakshmi Bath Linen Co.",
      shipToAddress: "74, Kovai Road, Sengunthapuram, Karur - 639002",
      state: "Tamil Nadu",
      stateCode: "33",
      pincode: "639002",
      rates: [
        { towelTypeName: "Cotton", ratePerTowel: 95 },
        { towelTypeName: "Catlook", ratePerTowel: 112 },
        { towelTypeName: "Jacquard Dobby", ratePerTowel: 148 },
      ],
    },
    {
      name: "Vigneshwara Wholesale Mart",
      gstNumber: "33AAEFV9021G1Z4",
      phone: "9842544004",
      address: "212, Avinashi Road, Khaderpet, Tiruppur - 641601",
      shipToName: "Vigneshwara Wholesale Mart",
      shipToAddress: "212, Avinashi Road, Khaderpet, Tiruppur - 641601",
      state: "Tamil Nadu",
      stateCode: "33",
      pincode: "641601",
      rates: [
        { towelTypeName: "Cotton", ratePerTowel: 88 },
        { towelTypeName: "Catlook", ratePerTowel: 105 },
        { towelTypeName: "Jacquard Dobby", ratePerTowel: 138 },
      ],
    },
    {
      name: "Sri Balaji Traders & Co.",
      gstNumber: "33AAGCS3310H1Z7",
      phone: "9842655005",
      address: "15, Five Roads, Fairlands, Salem - 636004",
      shipToName: "Sri Balaji Traders & Co.",
      shipToAddress: "15, Five Roads, Fairlands, Salem - 636004",
      state: "Tamil Nadu",
      stateCode: "33",
      pincode: "636004",
      rates: [
        { towelTypeName: "Cotton", ratePerTowel: 91 },
        { towelTypeName: "Catlook", ratePerTowel: 109 },
        { towelTypeName: "Jacquard Dobby", ratePerTowel: 144 },
      ],
    },
  ];

  const customersByName = {};
  for (const cDef of customerDefs) {
    customersByName[cDef.name] = await upsertByFilter(
      Customer,
      "customers",
      { name: cDef.name },
      { ...cDef, isActive: true, createdBy: adminId, updatedBy: adminId },
      tracker
    );
  }

  // ── 12. INVOICES (20 invoices; 13 in Nov 2026) & CUSTOMER PAYMENTS ─────────
  const longInvoiceRows = [
    { towel: ttCotton, desc: "30x60 Bleached White Cotton Bath Towel (600 GSM)", qty: 40, rate: 92 },
    { towel: ttCotton, desc: "30x60 Royal Blue Cotton Bath Towel (550 GSM)", qty: 35, rate: 92 },
    { towel: ttCotton, desc: "27x54 Sunshine Yellow Cotton Bath Towel", qty: 30, rate: 84 },
    { towel: ttCotton, desc: "27x54 Leaf Green Cotton Bath Towel", qty: 25, rate: 84 },
    { towel: ttCatlook, desc: "30x60 Sunset Orange Catlook Border Towel", qty: 30, rate: 110 },
    { towel: ttCatlook, desc: "30x60 Crimson Red Catlook Stripe Towel", qty: 25, rate: 110 },
    { towel: ttCatlook, desc: "27x54 Rose Pink Catlook Towel", qty: 20, rate: 102 },
    { towel: ttJacquard, desc: "32x64 Charcoal Black Jacquard Dobby Hotel Towel", qty: 25, rate: 145 },
    { towel: ttJacquard, desc: "32x64 Silver Grey Jacquard Dobby Spa Towel", qty: 20, rate: 145 },
    { towel: ttCotton, desc: "16x24 White Cotton Face Towel Pack", qty: 60, rate: 45 },
    { towel: ttCotton, desc: "16x24 Blue Cotton Gym Towel Pack", qty: 50, rate: 48 },
    { towel: ttCatlook, desc: "20x40 Orange Catlook Hand Towel", qty: 40, rate: 68 },
    { towel: ttCatlook, desc: "20x40 Red Catlook Hand Towel", qty: 40, rate: 68 },
    { towel: ttJacquard, desc: "24x48 Jacquard Poolside Bath Sheet", qty: 20, rate: 155 },
    { towel: ttCotton, desc: "30x60 Natural Unbleached Cotton Loom Towel", qty: 30, rate: 86 },
    { towel: ttCotton, desc: "27x54 Temple Border Cotton Towel", qty: 35, rate: 94 },
    { towel: ttCatlook, desc: "30x60 Peacock Catlook Export Grade Towel", qty: 25, rate: 115 },
    { towel: ttJacquard, desc: "34x68 Executive Resort Bath Sheet (700 GSM)", qty: 18, rate: 175 },
    { towel: ttCotton, desc: "18x36 Salon Absorbent White Towel", qty: 45, rate: 58 },
    { towel: ttCatlook, desc: "28x58 Checkered Catlook Salon Towel", qty: 30, rate: 98 },
  ];

  const invoiceSpecs = [
    {
      invoiceNumber: "25-26/27",
      date: utcDate(2025, 12, 31),
      customer: "Sri Murugan Textiles",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "NEFT",
      vehicleNumber: "TN34AB1101",
      notes: "Year-end December 2025 dispatch batch",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 120, rate: 92 },
        { towel: ttCatlook, desc: "30x60 Orange Catlook Towel", qty: 80, rate: 110 },
      ],
    },
    {
      invoiceNumber: "26-27/27",
      date: utcDate(2026, 10, 31),
      customer: "Kaveri Handlooms & Exports",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "NEFT",
      vehicleNumber: "TN33CD2202",
      notes: "October 31 closing lot — boundary check",
      rows: [
        { towel: ttCotton, desc: "30x60 Blue Cotton Bath Towel", qty: 150, rate: 90 },
      ],
    },
    {
      invoiceNumber: "26-27/28",
      date: utcDate(2026, 11, 1),
      customer: "Lakshmi Bath Linen Co.",
      status: "finalized",
      paymentFraction: 0,
      vehicleNumber: "TN47EF3303",
      notes: "November 1 opening monthly dispatch",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 100, rate: 95 },
        { towel: ttJacquard, desc: "32x64 Black Jacquard Dobby Towel", qty: 50, rate: 148 },
      ],
    },
    {
      invoiceNumber: "26-27/29",
      date: utcDate(2026, 11, 3),
      customer: "Vigneshwara Wholesale Mart",
      status: "draft",
      paymentFraction: 0,
      vehicleNumber: "TN39GH4404",
      notes: "Draft packing list awaiting transport confirmation",
      rows: [
        { towel: ttCatlook, desc: "30x60 Red Catlook Towel", qty: 90, rate: 105 },
      ],
    },
    {
      invoiceNumber: "26-27/30",
      date: utcDate(2026, 11, 6),
      customer: "Sri Balaji Traders & Co.",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "UPI",
      vehicleNumber: "TN30JK5505",
      notes: "Festival retail supply lot",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Towel", qty: 140, rate: 91 },
        { towel: ttCatlook, desc: "30x60 Orange Catlook Towel", qty: 60, rate: 109 },
      ],
    },
    {
      invoiceNumber: "26-27/31",
      date: utcDate(2026, 11, 8),
      customer: "Sri Murugan Textiles",
      status: "voided",
      paymentFraction: 0,
      voidReason: "Cancelled — duplicate truck indent",
      vehicleNumber: "TN34LM6606",
      notes: "Voided invoice retained for audit sequence",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 60, rate: 92 },
      ],
    },
    {
      invoiceNumber: "26-27/32",
      date: utcDate(2026, 11, 10),
      customer: "Kaveri Handlooms & Exports",
      status: "finalized",
      paymentFraction: 0.5,
      paymentMode: "NEFT",
      vehicleNumber: "TN33NP7707",
      notes: "November 10 export lot — custom range start boundary (50% advance paid)",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Export Bale", qty: 180, rate: 90 },
        { towel: ttCatlook, desc: "30x60 Red Catlook Export Bale", qty: 120, rate: 108 },
      ],
    },
    {
      invoiceNumber: "26-27/33",
      date: utcDate(2026, 11, 12),
      customer: "Lakshmi Bath Linen Co.",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "Cheque",
      vehicleNumber: "TN47QR8808",
      notes: "Karur showroom replenishment",
      rows: [
        { towel: ttJacquard, desc: "32x64 Black Jacquard Dobby Hotel Towel", qty: 85, rate: 148 },
      ],
    },
    {
      invoiceNumber: "26-27/34",
      date: utcDate(2026, 11, 15),
      customer: "Sri Murugan Textiles",
      status: "finalized",
      paymentFraction: 0,
      vehicleNumber: "TN34ST9909",
      notes: "Multi-page consolidated mid-November assortment across Cotton, Catlook, and Jacquard Dobby lines for regional hotel & retail distribution.",
      rows: longInvoiceRows,
    },
    {
      invoiceNumber: "26-27/35",
      date: utcDate(2026, 11, 18),
      customer: "Vigneshwara Wholesale Mart",
      status: "draft",
      paymentFraction: 0,
      vehicleNumber: "TN39UV1010",
      notes: "Draft order pending dye shade check",
      rows: [
        { towel: ttCotton, desc: "27x54 Blue Cotton Towel", qty: 110, rate: 88 },
      ],
    },
    {
      invoiceNumber: "26-27/36",
      date: utcDate(2026, 11, 20),
      customer: "Sri Balaji Traders & Co.",
      status: "finalized",
      paymentFraction: 0.4,
      paymentMode: "Cash",
      vehicleNumber: "TN30WX1111",
      notes: "40% partial cash receipt recorded",
      rows: [
        { towel: ttCatlook, desc: "30x60 Orange Catlook Bath Towel", qty: 130, rate: 109 },
      ],
    },
    {
      invoiceNumber: "26-27/37",
      date: utcDate(2026, 11, 23),
      customer: "Kaveri Handlooms & Exports",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "NEFT",
      vehicleNumber: "TN33YZ1212",
      notes: "Port container consignment #2",
      rows: [
        { towel: ttJacquard, desc: "32x64 Jacquard Dobby Resort Towel", qty: 95, rate: 142 },
      ],
    },
    {
      invoiceNumber: "26-27/38",
      date: utcDate(2026, 11, 25),
      customer: "Lakshmi Bath Linen Co.",
      status: "voided",
      paymentFraction: 0,
      voidReason: "Customer revised quantities to next bill",
      vehicleNumber: "TN47AA1313",
      notes: "Voided order",
      rows: [
        { towel: ttCatlook, desc: "30x60 Red Catlook Towel", qty: 50, rate: 112 },
      ],
    },
    {
      invoiceNumber: "26-27/39",
      date: utcDate(2026, 11, 28),
      customer: "Vigneshwara Wholesale Mart",
      status: "finalized",
      paymentFraction: 0,
      vehicleNumber: "TN39BB1414",
      notes: "Credit 15 days wholesale billing",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bulk Bundle", qty: 220, rate: 88 },
      ],
    },
    {
      invoiceNumber: "26-27/40",
      date: utcDate(2026, 11, 30),
      customer: "Sri Murugan Textiles",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "NEFT",
      vehicleNumber: "TN34CC1515",
      notes: "November 30 closing monthly dispatch — end boundary",
      rows: [
        { towel: ttCotton, desc: "30x60 Blue Cotton Bath Towel", qty: 160, rate: 92 },
        { towel: ttCatlook, desc: "30x60 Red Catlook Towel", qty: 75, rate: 110 },
      ],
    },
    {
      invoiceNumber: "26-27/41",
      date: utcDate(2026, 12, 1),
      customer: "Sri Balaji Traders & Co.",
      status: "finalized",
      paymentFraction: 0,
      vehicleNumber: "TN30DD1616",
      notes: "December 1 opening batch",
      rows: [
        { towel: ttJacquard, desc: "32x64 Black Jacquard Dobby Towel", qty: 70, rate: 144 },
      ],
    },
    {
      invoiceNumber: "26-27/42",
      date: utcDate(2026, 12, 3),
      customer: "Kaveri Handlooms & Exports",
      status: "draft",
      paymentFraction: 0,
      vehicleNumber: "TN33EE1717",
      notes: "Draft proforma for December export dispatch",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 140, rate: 90 },
      ],
    },
    {
      invoiceNumber: "26-27/43",
      date: utcDate(2026, 12, 4),
      customer: "Lakshmi Bath Linen Co.",
      status: "paid",
      paymentFraction: 1,
      paymentMode: "UPI",
      vehicleNumber: "TN47FF1818",
      notes: "Settled on delivery",
      rows: [
        { towel: ttCatlook, desc: "30x60 Orange Catlook Towel", qty: 100, rate: 112 },
      ],
    },
    {
      invoiceNumber: "26-27/44",
      date: utcDate(2026, 12, 5),
      customer: "Vigneshwara Wholesale Mart",
      status: "finalized",
      paymentFraction: 0.6,
      paymentMode: "NEFT",
      vehicleNumber: "TN39GG1919",
      notes: "December 5 dispatch — custom range end boundary",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 150, rate: 88 },
        { towel: ttJacquard, desc: "32x64 Black Jacquard Dobby Towel", qty: 40, rate: 138 },
      ],
    },
    {
      invoiceNumber: "26-27/45",
      date: utcDate(2027, 1, 1),
      customer: "Sri Murugan Textiles",
      status: "finalized",
      paymentFraction: 0,
      vehicleNumber: "TN34HH2020",
      notes: "January 1, 2027 calendar year rollover batch (FY 26-27)",
      rows: [
        { towel: ttCotton, desc: "30x60 White Cotton Bath Towel", qty: 130, rate: 92 },
        { towel: ttCatlook, desc: "30x60 Orange Catlook Towel", qty: 65, rate: 110 },
      ],
    },
  ];

  const invoicedQtyByTowel = { Cotton: 0, Catlook: 0, "Jacquard Dobby": 0 };

  for (const spec of invoiceSpecs) {
    const cust = customersByName[spec.customer];
    const items = spec.rows.map((r) => ({
      towelTypeId: r.towel._id,
      towelTypeName: r.towel.name,
      description: r.desc,
      hsnCode: "520811",
      quantity: r.qty,
      rate: r.rate,
      amount: round2(r.qty * r.rate),
    }));

    const subTotal = round2(items.reduce((s, it) => s + it.amount, 0));
    const sgstAmount = round2(subTotal * 0.025);
    const cgstAmount = round2(subTotal * 0.025);
    const totalAmount = round2(subTotal + sgstAmount + cgstAmount);
    const expectedPaid =
      spec.status === "voided"
        ? 0
        : spec.status === "paid"
        ? totalAmount
        : spec.paymentFraction > 0
        ? round2(totalAmount * spec.paymentFraction)
        : 0;

    if (spec.status !== "voided") {
      items.forEach((it) => {
        invoicedQtyByTowel[it.towelTypeName] =
          (invoicedQtyByTowel[it.towelTypeName] || 0) + it.quantity;
      });
    }

    const invoiceDoc = await upsertByFilter(
      Invoice,
      "invoices",
      { invoiceNumber: spec.invoiceNumber },
      {
        date: spec.date,
        customerId: cust._id,
        customerName: cust.name,
        customerSnapshot: {
          name: cust.name,
          address: cust.address || "",
          gstin: cust.gstNumber || "",
          state: cust.state || "Tamil Nadu",
          stateCode: cust.stateCode || "33",
        },
        shipToSnapshot: {
          name: cust.shipToName || cust.name,
          address: cust.shipToAddress || cust.address || "",
          state: cust.state || "Tamil Nadu",
          stateCode: cust.stateCode || "33",
        },
        items,
        subTotal,
        sgstAmount,
        cgstAmount,
        totalAmount,
        totalPaid: expectedPaid,
        vehicleNumber: spec.vehicleNumber || "",
        notes: spec.notes || "",
        status: spec.status,
        voidedAt: spec.status === "voided" ? new Date(spec.date.getTime() + 3600000) : null,
        voidedBy: spec.status === "voided" ? adminId : null,
        voidReason: spec.status === "voided" ? spec.voidReason || "Voided" : null,
        createdBy: adminId,
        updatedBy: adminId,
      },
      tracker
    );

    if (expectedPaid > 0) {
      await upsertByFilter(
        CustomerPayment,
        "customerPayments",
        { referenceNumber: `PAY-${spec.invoiceNumber}` },
        {
          customerId: cust._id,
          customerName: cust.name,
          invoiceId: invoiceDoc._id,
          amount: expectedPaid,
          paymentDate: new Date(spec.date.getTime() + 2 * 3600000),
          paymentMode: spec.paymentMode || "NEFT",
          notes:
            expectedPaid >= totalAmount
              ? `Full settlement for ${spec.invoiceNumber}`
              : `Partial receipt for ${spec.invoiceNumber}`,
          status: "active",
          createdBy: adminId,
          updatedBy: adminId,
        },
        tracker
      );
    }
  }

  // Reconcile Customer totals from persisted Invoices + CustomerPayments
  for (const cust of Object.values(customersByName)) {
    const [invAgg, payAgg] = await Promise.all([
      Invoice.aggregate([
        { $match: { customerId: cust._id, status: { $ne: "voided" } } },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      CustomerPayment.aggregate([
        { $match: { customerId: cust._id, status: "active" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);
    const totalInvoiced = round2(invAgg[0]?.total || 0);
    const totalPaid = round2(payAgg[0]?.total || 0);
    await Customer.updateOne(
      { _id: cust._id },
      {
        totalInvoiced,
        totalPaid,
        pendingBalance: round2(totalInvoiced - totalPaid),
      }
    );
  }

  // ── 13. TOWEL STOCK (INTERCONNECTED PRODUCTION + INVOICE DISPATCH) ─────────
  const cottonInvoiced = invoicedQtyByTowel.Cotton || 0;
  const catlookInvoiced = invoicedQtyByTowel.Catlook || 0;
  const jacquardInvoiced = invoicedQtyByTowel["Jacquard Dobby"] || 0;

  const towelStockDefs = [
    {
      towel: ttCotton,
      color: wcWhite,
      opening: 4500,
      produced: 3100,
      invoiced: cottonInvoiced,
      prodRef: prodDocsByTag["[SEED:PROD-01]"]._id,
    },
    {
      towel: ttCotton,
      color: wcBlue,
      opening: 1800,
      produced: 2200,
      invoiced: 0,
      prodRef: prodDocsByTag["[SEED:PROD-06]"]._id,
    },
    {
      towel: ttCotton,
      color: wcGreen,
      opening: 600,
      produced: 3200,
      invoiced: 0,
      prodRef: prodDocsByTag["[SEED:PROD-11]"]._id,
    },
    {
      towel: ttCatlook,
      color: wcOrange,
      opening: 2500,
      produced: 1900,
      invoiced: catlookInvoiced,
      prodRef: prodDocsByTag["[SEED:PROD-04]"]._id,
    },
    {
      towel: ttCatlook,
      color: wcRed,
      opening: 1200,
      produced: 2400,
      invoiced: 0,
      prodRef: prodDocsByTag["[SEED:PROD-08]"]._id,
    },
    {
      towel: ttJacquard,
      color: wcBlack,
      opening: 1500,
      produced: 1800,
      invoiced: jacquardInvoiced,
      prodRef: prodDocsByTag["[SEED:PROD-10]"]._id,
    },
  ];

  for (const ts of towelStockDefs) {
    const totalProduced = ts.opening + ts.produced;
    const finalQty = Math.max(0, totalProduced - ts.invoiced);
    const stockKey = `${ts.towel._id}-${ts.color._id}`;
    const movements = [
      {
        type: "manual_addition",
        quantity: ts.opening,
        referenceId: adminId,
        referenceType: "manual",
        stockBefore: 0,
        stockAfter: ts.opening,
        movementAt: utcDate(2026, 10, 20, 9),
        createdBy: adminId,
      },
      {
        type: "production_in",
        quantity: ts.produced,
        referenceId: ts.prodRef,
        referenceType: "productionEntry",
        stockBefore: ts.opening,
        stockAfter: totalProduced,
        movementAt: utcDate(2026, 11, 20, 17),
        createdBy: adminId,
      },
      ...(ts.invoiced > 0
        ? [
            {
              type: "invoice_out",
              quantity: Math.min(totalProduced, ts.invoiced),
              referenceId: adminId,
              referenceType: "invoice",
              stockBefore: totalProduced,
              stockAfter: finalQty,
              movementAt: utcDate(2026, 12, 5, 10),
              createdBy: adminId,
            },
          ]
        : []),
    ];

    await upsertByFilter(
      TowelStock,
      "towelStocks",
      { stockKey },
      {
        towelTypeId: ts.towel._id,
        towelTypeName: ts.towel.name,
        colorId: ts.color._id,
        colorName: ts.color.name,
        quantity: finalQty,
        totalProduced,
        totalInvoiced: ts.invoiced,
        movements,
      },
      tracker
    );
  }

  // ── SUMMARY REPORT ─────────────────────────────────────────────────────────
  console.log("\n" + "═".repeat(64));
  console.log("  SPN TEX TEST SEED SUMMARY (spntex_test)");
  console.log("═".repeat(64));
  for (const [col, s] of Object.entries(tracker.stats)) {
    console.log(
      `  ${col.padEnd(20)} created: ${String(s.created).padStart(2)} | updated: ${String(
        s.updated
      ).padStart(2)} | skipped: ${String(s.skipped).padStart(2)}`
    );
  }
  console.log("═".repeat(64));
}

seedTest()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("\n❌ seedTest failed:", err.message);
    if (err.errors) {
      Object.values(err.errors).forEach((e) => console.error("  →", e.message));
    }
    try {
      await mongoose.disconnect();
    } catch {
      // ignore disconnect errors
    }
    process.exit(1);
  });

/* eslint-disable no-console */
/**
 * SPN TEX ERP — Database Seed Script
 * Clears all collections (except User) and inserts fresh sample data.
 *
 * Run: npm run seed  (from backend directory)
 */

require("dotenv").config();
const mongoose = require("mongoose");

// ── Models ────────────────────────────────────────────────────────────────────
const User = require("../models/User");
const TowelType = require("../models/TowelType");
const Color = require("../models/Color");
const Beam = require("../models/Beam");
const Worker = require("../models/Worker");
const Machine = require("../models/Machine");
const WorkerRate = require("../models/WorkerRate");
const ConeStock = require("../models/ConeStock");
const WrapStock = require("../models/WrapStock");
const Warp = require("../models/Warp");
const ProductionEntry = require("../models/ProductionEntry");
const TowelStock = require("../models/TowelStock");
const WorkerPayment = require("../models/WorkerPayment");

// ── Helpers ───────────────────────────────────────────────────────────────────
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(9, 0, 0, 0);
  return d;
};

async function connect() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is not set in .env");
  await mongoose.connect(uri);
  console.log("✅ Connected to MongoDB");
}

async function clearAll(adminId) {
  console.log("\n🗑  Clearing existing data...");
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
  console.log("   All collections cleared (User kept).");
}

// ── SEED ──────────────────────────────────────────────────────────────────────
async function seed() {
  await connect();

  // Find existing admin user
  const admin = await User.findOne({ role: "admin" });
  if (!admin) throw new Error("No admin user found. Cannot seed without an admin.");
  const adminId = admin._id;
  console.log(`   Using admin: ${admin.username || admin.name}`);

  await clearAll(adminId);

  // ── 1. TOWEL TYPES ─────────────────────────────────────────────────────────
  console.log("\n📦 Seeding Towel Types...");
  const [ttCotton, ttCatlook] = await TowelType.insertMany([
    { name: "Cotton",  requiresWarpNumber: true,  isActive: true, createdBy: adminId, updatedBy: adminId },
    { name: "Catlook", requiresWarpNumber: false, isActive: true, createdBy: adminId, updatedBy: adminId },
  ]);
  console.log(`   ✅ TowelTypes: 2`);

  // ── 2. COLORS ──────────────────────────────────────────────────────────────
  console.log("\n🎨 Seeding Colors...");
  const warpColorData = [
    // Cotton-only
    { name: "White",  colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Blue",   colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Yellow", colorType: "warp", colorSubType: "cotton", isActive: true },
    { name: "Green",  colorType: "warp", colorSubType: "cotton", isActive: true },
    // Catlook-only
    { name: "Orange", colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Red",    colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Pink",   colorType: "warp", colorSubType: "catlook", isActive: true },
    { name: "Purple", colorType: "warp", colorSubType: "catlook", isActive: true },
    // Both
    { name: "Black",  colorType: "warp", colorSubType: "both", isActive: true },
    { name: "Grey",   colorType: "warp", colorSubType: "both", isActive: true },
    // Cone colors
    { name: "White",  colorType: "cone", isActive: true },
    { name: "Orange", colorType: "cone", isActive: true },
    { name: "Blue",   colorType: "cone", isActive: true },
    { name: "Red",    colorType: "cone", isActive: true },
    { name: "Yellow", colorType: "cone", isActive: true },
  ].map(c => ({ ...c, createdBy: adminId, updatedBy: adminId }));

  const colors = await Color.insertMany(warpColorData);
  const cW    = (name, type) => colors.find(c => c.name === name && c.colorType === type);
  const wcWhite  = cW("White",  "warp");
  const wcBlue   = cW("Blue",   "warp");
  const wcYellow = cW("Yellow", "warp");
  const wcGreen  = cW("Green",  "warp");
  const wcOrange = cW("Orange", "warp");
  const wcRed    = cW("Red",    "warp");
  const wcPink   = cW("Pink",   "warp");
  const ccWhite  = cW("White",  "cone");
  const ccOrange = cW("Orange", "cone");
  const ccBlue   = cW("Blue",   "cone");
  const ccRed    = cW("Red",    "cone");
  const ccYellow = cW("Yellow", "cone");
  console.log(`   ✅ Colors: ${colors.length}`);

  // ── 3. BEAMS ───────────────────────────────────────────────────────────────
  console.log("\n🪵 Seeding Beams...");
  const beamNumbers = ["BM-001","BM-002","BM-003","BM-004","BM-005","BM-006","BM-007","BM-008","BM-009","BM-010"];
  const beams = await Beam.insertMany(beamNumbers.map(bn => ({ beamNumber: bn, status: "available", notes: "" })));
  const bm = (num) => beams.find(b => b.beamNumber === num);
  console.log(`   ✅ Beams: ${beams.length}`);

  // ── 4. WORKERS ─────────────────────────────────────────────────────────────
  console.log("\n👷 Seeding Workers...");
  const workerData = [
    { name: "Mani",   phone: "9876543210", isActive: true, capableTowelTypeIds: [ttCotton._id, ttCatlook._id] },
    { name: "Ramesh", phone: "9876543211", isActive: true, capableTowelTypeIds: [ttCotton._id, ttCatlook._id] },
    { name: "Suresh", phone: "9876543212", isActive: true, capableTowelTypeIds: [ttCotton._id, ttCatlook._id] },
  ].map(w => ({ ...w, createdBy: adminId, updatedBy: adminId }));
  const workers = await Worker.insertMany(workerData);
  const wMani   = workers.find(w => w.name === "Mani");
  const wRamesh = workers.find(w => w.name === "Ramesh");
  const wSuresh = workers.find(w => w.name === "Suresh");
  console.log(`   ✅ Workers: ${workers.length}`);

  // ── 5. MACHINES ────────────────────────────────────────────────────────────
  console.log("\n⚙️  Seeding Machines...");
  const machineData = [
    { workerId: wMani._id,   machineNumber: "M-01", isActive: true },
    { workerId: wMani._id,   machineNumber: "M-02", isActive: true },
    { workerId: wMani._id,   machineNumber: "M-03", isActive: true },
    { workerId: wRamesh._id, machineNumber: "M-01", isActive: true },
    { workerId: wRamesh._id, machineNumber: "M-02", isActive: true },
    { workerId: wSuresh._id, machineNumber: "M-01", isActive: true },
    { workerId: wSuresh._id, machineNumber: "M-02", isActive: true },
  ].map(m => ({ ...m, createdBy: adminId, updatedBy: adminId }));
  const machines = await Machine.insertMany(machineData);
  const getMachine = (wId, num) => machines.find(m => m.workerId.equals(wId) && m.machineNumber === num);
  const mManiM01   = getMachine(wMani._id,   "M-01");
  const mManiM02   = getMachine(wMani._id,   "M-02");
  const mRameshM01 = getMachine(wRamesh._id, "M-01");
  const mSureshM01 = getMachine(wSuresh._id, "M-01");
  console.log(`   ✅ Machines: ${machines.length}`);

  // ── 6. WORKER RATES ────────────────────────────────────────────────────────
  console.log("\n💰 Seeding Worker Rates...");
  const effectiveFrom = daysAgo(60);
  const rateData = [
    { workerId: wMani._id,   perTowelRate: 2.50, effectiveFrom, createdBy: adminId },
    { workerId: wRamesh._id, perTowelRate: 2.25, effectiveFrom, createdBy: adminId },
    { workerId: wSuresh._id, perTowelRate: 2.00, effectiveFrom, createdBy: adminId },
  ];
  const workerRates = await WorkerRate.insertMany(rateData);
  // Helper to find current rate for a worker
  const getRate = (wId) => workerRates.find(r => r.workerId.equals(wId));
  console.log(`   ✅ WorkerRates: ${workerRates.length}`);

  // ── 7. CONE STOCK ──────────────────────────────────────────────────────────
  console.log("\n🧶 Seeding Cone Stock...");
  const now = new Date();
  const coneData = [
    { colorId: ccWhite._id,  colorName: "White",  netWeightOnHand: 120, totalNetReceived: 120 },
    { colorId: ccOrange._id, colorName: "Orange", netWeightOnHand: 85,  totalNetReceived: 85  },
    { colorId: ccBlue._id,   colorName: "Blue",   netWeightOnHand: 60,  totalNetReceived: 60  },
    { colorId: ccRed._id,    colorName: "Red",    netWeightOnHand: 45,  totalNetReceived: 45  },
    { colorId: ccYellow._id, colorName: "Yellow", netWeightOnHand: 8,   totalNetReceived: 8   },
  ].map(cs => ({
    ...cs,
    totalNetIssued: 0,
    movements: [{
      type: "receipt",
      grossWeight: cs.netWeightOnHand + 2,
      cardboardWeight: 2,
      netWeight: cs.netWeightOnHand,
      stockBefore: 0,
      stockAfter: cs.netWeightOnHand,
      movementAt: daysAgo(30),
      createdBy: adminId,
    }],
    createdBy: adminId,
    updatedBy: adminId,
  }));
  const coneStocks = await ConeStock.insertMany(coneData);
  console.log(`   ✅ ConeStock: ${coneStocks.length}`);

  // ── 8. WRAP STOCK ──────────────────────────────────────────────────────────
  console.log("\n🧵 Seeding Wrap Stock...");
  const wrapStockData = [
    // Cotton wraps
    { towelTypeId: ttCotton._id, towelTypeName: "Cotton", colorId: wcWhite._id,  colorName: "White",  beamNumber: "BM-001", meter: 1200, weight: 2.5, status: "available" },
    { towelTypeId: ttCotton._id, towelTypeName: "Cotton", colorId: wcWhite._id,  colorName: "White",  beamNumber: "BM-002", meter: 1500, weight: 3.0, status: "available" },
    { towelTypeId: ttCotton._id, towelTypeName: "Cotton", colorId: wcBlue._id,   colorName: "Blue",   beamNumber: "BM-003", meter: 1000, weight: 2.2, status: "available" },
    { towelTypeId: ttCotton._id, towelTypeName: "Cotton", colorId: wcYellow._id, colorName: "Yellow", beamNumber: "BM-004", meter: 1800, weight: 3.5, status: "available" },
    { towelTypeId: ttCotton._id, towelTypeName: "Cotton", colorId: wcGreen._id,  colorName: "Green",  beamNumber: "BM-005", meter: 1200, weight: 2.5, status: "available" },
    // Catlook wraps
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcOrange._id, colorName: "Orange", beamNumber: null, meter: 1200, weight: 2.0, status: "available" },
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcOrange._id, colorName: "Orange", beamNumber: null, meter: 1500, weight: 2.5, status: "available" },
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcRed._id,    colorName: "Red",    beamNumber: null, meter: 1000, weight: 1.8, status: "available" },
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcPink._id,   colorName: "Pink",   beamNumber: null, meter: 1200, weight: 2.0, status: "available" },
  ].map(ws => ({ ...ws, notes: "", createdBy: adminId, updatedBy: adminId }));

  const wrapStocks = await WrapStock.insertMany(wrapStockData);
  // Named references
  const wsW  = (tId, cId, beam) => wrapStocks.find(w => w.towelTypeId.equals(tId) && w.colorId.equals(cId) && w.beamNumber === beam);
  const wsNN = (tId, cId, idx) => wrapStocks.filter(w => w.towelTypeId.equals(tId) && w.colorId.equals(cId))[idx];
  const wsCottonWhiteBM001  = wsW(ttCotton._id,  wcWhite._id,  "BM-001");
  const wsCottonBlueBM003   = wsW(ttCotton._id,  wcBlue._id,   "BM-003");
  const wsCatlookOrange1    = wsNN(ttCatlook._id, wcOrange._id, 0);
  const wsCatlookRed        = wsNN(ttCatlook._id, wcRed._id,    0);
  console.log(`   ✅ WrapStock: ${wrapStocks.length}`);

  // ── 9. ACTIVE WARPS + ASSIGN ───────────────────────────────────────────────
  console.log("\n📋 Seeding Warps (active assignments)...");

  const assignedAt = daysAgo(15);

  // Warp 1: Mani M-01, Cotton White BM-001
  const warp1 = await Warp.create({
    towelTypeId: ttCotton._id, towelTypeName: "Cotton",
    colorId: wcWhite._id, colorName: "White",
    beamNumber: "BM-001", warpNumber: "WP-001",
    weight: 2.5, length: 1200,
    targetTowels: 5000,
    goodProduced: 3500, defectiveProduced: 0,
    status: "active",
    assignedWorkerId:     wMani._id,
    assignedMachineId:    mManiM01._id,
    assignedMachineNumber: "M-01",
    assignedAt,
    assignmentHistory: [{
      workerId: wMani._id, machineId: mManiM01._id,
      machineNumber: "M-01", action: "assigned",
      assignedAt, assignedBy: adminId,
    }],
    createdBy: adminId, updatedBy: adminId,
  });

  // Warp 2: Mani M-02, Catlook Orange
  const warp2 = await Warp.create({
    towelTypeId: ttCatlook._id, towelTypeName: "Catlook",
    colorId: wcOrange._id, colorName: "Orange",
    warpNumber: null, beamNumber: null,
    weight: 2.0, length: 1200,
    targetTowels: 4000,
    goodProduced: 1200, defectiveProduced: 0,
    status: "active",
    assignedWorkerId:     wMani._id,
    assignedMachineId:    mManiM02._id,
    assignedMachineNumber: "M-02",
    assignedAt,
    assignmentHistory: [{
      workerId: wMani._id, machineId: mManiM02._id,
      machineNumber: "M-02", action: "assigned",
      assignedAt, assignedBy: adminId,
    }],
    createdBy: adminId, updatedBy: adminId,
  });

  // Warp 3: Ramesh M-01, Cotton Blue BM-003
  const warp3 = await Warp.create({
    towelTypeId: ttCotton._id, towelTypeName: "Cotton",
    colorId: wcBlue._id, colorName: "Blue",
    beamNumber: "BM-003", warpNumber: "WP-002",
    weight: 2.2, length: 1000,
    targetTowels: 3000,
    goodProduced: 800, defectiveProduced: 0,
    status: "active",
    assignedWorkerId:     wRamesh._id,
    assignedMachineId:    mRameshM01._id,
    assignedMachineNumber: "M-01",
    assignedAt,
    assignmentHistory: [{
      workerId: wRamesh._id, machineId: mRameshM01._id,
      machineNumber: "M-01", action: "assigned",
      assignedAt, assignedBy: adminId,
    }],
    createdBy: adminId, updatedBy: adminId,
  });

  // Warp 4: Suresh M-01, Catlook Red
  const warp4 = await Warp.create({
    towelTypeId: ttCatlook._id, towelTypeName: "Catlook",
    colorId: wcRed._id, colorName: "Red",
    warpNumber: null, beamNumber: null,
    weight: 1.8, length: 1000,
    targetTowels: 5000,
    goodProduced: 2500, defectiveProduced: 0,
    status: "active",
    assignedWorkerId:     wSuresh._id,
    assignedMachineId:    mSureshM01._id,
    assignedMachineNumber: "M-01",
    assignedAt,
    assignmentHistory: [{
      workerId: wSuresh._id, machineId: mSureshM01._id,
      machineNumber: "M-01", action: "assigned",
      assignedAt, assignedBy: adminId,
    }],
    createdBy: adminId, updatedBy: adminId,
  });

  // Mark beams in-use for cotton warps
  await Beam.updateOne({ beamNumber: "BM-001" }, { status: "in-use" });
  await Beam.updateOne({ beamNumber: "BM-003" }, { status: "in-use" });

  // Mark linked wrap stocks as in-use
  await WrapStock.updateOne({ _id: wsCottonWhiteBM001._id }, { status: "in-use", assignedWarpId: warp1._id });
  await WrapStock.updateOne({ _id: wsCatlookOrange1._id },   { status: "in-use", assignedWarpId: warp2._id });
  await WrapStock.updateOne({ _id: wsCottonBlueBM003._id },  { status: "in-use", assignedWarpId: warp3._id });
  await WrapStock.updateOne({ _id: wsCatlookRed._id },       { status: "in-use", assignedWarpId: warp4._id });

  console.log(`   ✅ Warps: 4`);

  // ── 10. PRODUCTION ENTRIES ─────────────────────────────────────────────────
  console.log("\n🏭 Seeding Production Entries...");

  const makeEntry = ({ warp, machine, worker, workerRate, towelType, color, entries }) =>
    entries.map(e => {
      const rate       = workerRate.perTowelRate;
      const goodQty    = e.quantity;            // all good, 0 defective
      const earnings   = goodQty * rate;
      const rateSnap   = { perTowelRate: rate, workerRateId: workerRate._id, effectiveFrom: workerRate.effectiveFrom };
      return {
        warpId: warp._id,
        machineId: machine._id,
        machineNumber: machine.machineNumber,
        workerId: worker._id,
        workerName: worker.name,
        productionDate: e.date,
        rows: [{
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          colorId: color._id,
          colorName: color.name,
          quantity: goodQty,
          goodQuantity: goodQty,
          defectiveQuantity: 0,
          rateSnapshot: rateSnap,
          earningsAmount: earnings,
        }],
        totalQuantity: goodQty,
        totalEarningsAmount: earnings,
        status: "active",
        notes: e.notes,
        createdBy: adminId,
        updatedBy: adminId,
      };
    });

  const rMani   = getRate(wMani._id);
  const rRamesh = getRate(wRamesh._id);
  const rSuresh = getRate(wSuresh._id);

  const prodDocs = [
    // Warp 1 — Mani Cotton White (3500 total) @ ₹2.50
    ...makeEntry({ warp: warp1, machine: mManiM01, worker: wMani, workerRate: rMani, towelType: ttCotton, color: wcWhite, entries: [
      { quantity: 1500, date: daysAgo(14), notes: "First batch"  },
      { quantity: 1200, date: daysAgo(7),  notes: "Second batch" },
      { quantity: 800,  date: daysAgo(2),  notes: "Third batch"  },
    ]}),
    // Warp 2 — Mani Catlook Orange (1200 total) @ ₹2.50
    ...makeEntry({ warp: warp2, machine: mManiM02, worker: wMani, workerRate: rMani, towelType: ttCatlook, color: wcOrange, entries: [
      { quantity: 700, date: daysAgo(10), notes: "First return"  },
      { quantity: 500, date: daysAgo(4),  notes: "Second return" },
    ]}),
    // Warp 3 — Ramesh Cotton Blue (800 total) @ ₹2.25
    ...makeEntry({ warp: warp3, machine: mRameshM01, worker: wRamesh, workerRate: rRamesh, towelType: ttCotton, color: wcBlue, entries: [
      { quantity: 500, date: daysAgo(12), notes: "First batch"  },
      { quantity: 300, date: daysAgo(5),  notes: "Second batch" },
    ]}),
    // Warp 4 — Suresh Catlook Red (2500 total) @ ₹2.00
    ...makeEntry({ warp: warp4, machine: mSureshM01, worker: wSuresh, workerRate: rSuresh, towelType: ttCatlook, color: wcRed, entries: [
      { quantity: 1000, date: daysAgo(10), notes: "First batch"   },
      { quantity: 900,  date: daysAgo(6),  notes: "Good progress" },
      { quantity: 600,  date: daysAgo(2),  notes: "Third batch"   },
    ]}),
  ];


  const prodEntries = await ProductionEntry.insertMany(prodDocs);
  console.log(`   ✅ ProductionEntries: ${prodEntries.length}`);

  // Update worker earnings from production
  // Mani:   (3500+1200) * 2.50 = 4700 * 2.50 = 11750
  const maniEarnings   = (3500 + 1200) * 2.50;
  // Ramesh: 800 * 2.25 = 1800
  const rameshEarnings = 800 * 2.25;
  // Suresh: 2500 * 2.00 = 5000
  const sureshEarnings = 2500 * 2.00;


  await Worker.updateOne({ _id: wMani._id },   { totalEarnings: maniEarnings   });
  await Worker.updateOne({ _id: wRamesh._id }, { totalEarnings: rameshEarnings });
  await Worker.updateOne({ _id: wSuresh._id }, { totalEarnings: sureshEarnings });

  // ── 11. TOWEL STOCK ────────────────────────────────────────────────────────
  console.log("\n🧺 Seeding Towel Stock...");
  const towelStockData = [
    { towelTypeId: ttCotton._id,  towelTypeName: "Cotton",  colorId: wcWhite._id,  colorName: "White",  quantity: 8500, totalProduced: 8500, totalInvoiced: 0 },
    { towelTypeId: ttCotton._id,  towelTypeName: "Cotton",  colorId: wcBlue._id,   colorName: "Blue",   quantity: 3200, totalProduced: 3200, totalInvoiced: 0 },
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcOrange._id, colorName: "Orange", quantity: 5000, totalProduced: 5000, totalInvoiced: 0 },
    { towelTypeId: ttCatlook._id, towelTypeName: "Catlook", colorId: wcRed._id,    colorName: "Red",    quantity: 2100, totalProduced: 2100, totalInvoiced: 0 },
  ].map(ts => ({
    ...ts,
    stockKey: `${ts.towelTypeId}-${ts.colorId}`,
    movements: [{
      type: "manual_addition",
      quantity: ts.quantity,
      referenceId: adminId,
      referenceType: "manual",
      stockBefore: 0,
      stockAfter: ts.quantity,
      movementAt: daysAgo(30),
      createdBy: adminId,
    }],
  }));
  const towelStocks = await TowelStock.insertMany(towelStockData);
  console.log(`   ✅ TowelStock: ${towelStocks.length}`);

  // ── 12. WORKER PAYMENTS ────────────────────────────────────────────────────
  console.log("\n💳 Seeding Worker Payments...");
  const pymtData = [
    {
      workerId: wMani._id, workerName: "Mani", amount: 3000,
      paymentDate: daysAgo(20), paymentMethod: "cash",
      notes: "Advance payment", status: "active", createdBy: adminId, updatedBy: adminId,
    },
    {
      workerId: wMani._id, workerName: "Mani", amount: 2000,
      paymentDate: daysAgo(10), paymentMethod: "upi",
      notes: "Weekly payment", status: "active", createdBy: adminId, updatedBy: adminId,
    },
    {
      workerId: wRamesh._id, workerName: "Ramesh", amount: 1500,
      paymentDate: daysAgo(15), paymentMethod: "cash",
      notes: "Weekly payment", status: "active", createdBy: adminId, updatedBy: adminId,
    },
  ];
  const payments = await WorkerPayment.insertMany(pymtData);

  // Update worker payment totals
  const maniPaid   = 3000 + 2000;
  const rameshPaid = 1500;
  await Worker.updateOne({ _id: wMani._id },   {
    totalPaid: maniPaid,
    pendingBalance: Math.max(0, maniEarnings - maniPaid),
  });
  await Worker.updateOne({ _id: wRamesh._id }, {
    totalPaid: rameshPaid,
    pendingBalance: Math.max(0, rameshEarnings - rameshPaid),
  });
  await Worker.updateOne({ _id: wSuresh._id }, {
    totalPaid: 0,
    pendingBalance: sureshEarnings,
  });

  console.log(`   ✅ WorkerPayments: ${payments.length}`);

  // ── SUMMARY ────────────────────────────────────────────────────────────────
  console.log("\n" + "═".repeat(50));
  console.log("  ✅ TowelTypes:       2");
  console.log("  ✅ Colors:           " + colors.length);
  console.log("  ✅ Beams:            " + beams.length);
  console.log("  ✅ Workers:          " + workers.length);
  console.log("  ✅ Machines:         " + machines.length);
  console.log("  ✅ WorkerRates:      " + workerRates.length);
  console.log("  ✅ ConeStock:        " + coneStocks.length);
  console.log("  ✅ WrapStock:        " + wrapStocks.length);
  console.log("  ✅ Warps:            4");
  console.log("  ✅ ProductionEntries:" + prodEntries.length);
  console.log("  ✅ TowelStock:       " + towelStocks.length);
  console.log("  ✅ WorkerPayments:   " + payments.length);
  console.log("═".repeat(50));
  console.log("  ✅ Seeding complete!");
}

seed()
  .then(() => {
    mongoose.disconnect();
    process.exit(0);
  })
  .catch(err => {
    console.error("\n❌ Seed failed:", err.message);
    if (err.errors) {
      Object.values(err.errors).forEach(e => console.error("  →", e.message));
    }
    mongoose.disconnect();
    process.exit(1);
  });

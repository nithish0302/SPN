const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { Worker, Warp, ConeStock, Invoice, Customer } = require("../models");

const router = express.Router();
router.use(require("../middleware/requireUser"));

// GET /api/dashboard — summary stats for the mobile dashboard
router.get("/", asyncHandler(async (req, res) => {
  const now = new Date(Date.now() + 330 * 60000); // Indian business date
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

  const [activeWarps, coneStocks, workers, invoicesThisMonth, customers] = await Promise.all([
    Warp.find({ status: "active", assignedWorkerId: { $ne: null } })
      .populate("assignedWorkerId", "name isActive pendingBalance")
      .populate("assignedMachineId", "machineNumber label")
      .populate("towelTypeId", "name")
      .lean(),
    ConeStock.find().lean(),
    Worker.find({ isActive: true }).lean(),
    Invoice.find({
      date: { $gte: startOfMonth, $lt: endOfMonth },
      status: { $ne: "voided" }
    }).lean(),
    Customer.find({}).select("pendingBalance").lean(),
  ]);

  // Low stock: below 10 kg
  const lowStockCones = coneStocks.filter(c => c.netWeightOnHand < 10);

  // Active workers with machine counts and pending balance
  const workerMap = {};
  workers.forEach(w => {
    workerMap[w._id.toString()] = {
      _id: w._id,
      name: w.name,
      pendingBalance: w.pendingBalance || 0,
      machineCount: 0,
      activeWarpCount: 0,
    };
  });

  activeWarps.forEach(warp => {
    const wId = warp.assignedWorkerId?._id?.toString() || warp.assignedWorkerId?.toString();
    if (wId && workerMap[wId]) {
      workerMap[wId].machineCount += 1;
      workerMap[wId].activeWarpCount += 1;
    }
  });

  const activeWorkerList = Object.values(workerMap).filter(w => w.activeWarpCount > 0);
  const totalPendingBalance = workers.reduce((sum, w) => sum + (w.pendingBalance || 0), 0);
  const totalCustomerPending = customers.reduce((sum, c) => sum + (c.pendingBalance || 0), 0);
  const totalInvoicedThisMonth = invoicesThisMonth.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
  const invoicesThisMonthCount = invoicesThisMonth.length;

  res.json({
    success: true,
    data: {
      activeAssignmentCount: activeWarps.length,
      activeWorkerCount: activeWorkerList.length,
      totalPendingBalance, // for workers
      lowStockCones,
      activeWorkers: activeWorkerList,
      totalCustomerPending,
      totalInvoicedThisMonth,
      invoicesThisMonthCount,
    },
  });
}));

module.exports = router;

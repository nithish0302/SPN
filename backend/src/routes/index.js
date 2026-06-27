const express = require("express");
const colorRoutes = require("./color.routes");
const settingRoutes = require("./setting.routes");
const workerRoutes = require("./worker.routes");

const towelTypeRoutes = require("./towelType.routes");
const warpRoutes = require("./warp.routes");
const coneRoutes = require("./cone.routes");
const productionRoutes = require("./production.routes");
const towelStockRoutes = require("./towel-stocks.routes");
const wrapStockRoutes = require("./wrap-stock.routes");

const workerPaymentRoutes = require("./worker-payment.routes");
const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const beamRoutes = require("./beam.routes");
const dashboardRoutes = require("./dashboard.routes");
const router = express.Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/beams", beamRoutes);
router.use("/dashboard", dashboardRoutes);

router.use("/colors", colorRoutes);
router.use("/settings", settingRoutes);
router.use("/workers", workerRoutes);

router.use("/towel-types", towelTypeRoutes);
router.use("/warps", warpRoutes);
router.use("/cone-stocks", coneRoutes);
router.use("/towel-stocks", towelStockRoutes);
router.use("/wrap-stocks", wrapStockRoutes);
router.use("/production", productionRoutes);

router.use("/worker-payments", workerPaymentRoutes);

module.exports = router;

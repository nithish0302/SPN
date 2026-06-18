const express = require("express");
const colorRoutes = require("./color.routes");
const settingRoutes = require("./setting.routes");
const workerRoutes = require("./worker.routes");
const customerRoutes = require("./customer.routes");
const towelTypeRoutes = require("./towelType.routes");
const warpRoutes = require("./warp.routes");
const coneRoutes = require("./cone.routes");
const productionRoutes = require("./production.routes");
const towelStockRoutes = require("./towel-stocks.routes");
const invoiceRoutes = require("./invoice.routes");
const customerPaymentRoutes = require("./customer-payment.routes");
const workerPaymentRoutes = require("./worker-payment.routes");
const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const router = express.Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);

router.use("/colors", colorRoutes);
router.use("/settings", settingRoutes);
router.use("/workers", workerRoutes);
router.use("/customers", customerRoutes);
router.use("/towel-types", towelTypeRoutes);
router.use("/warps", warpRoutes);
router.use("/cone-stocks", coneRoutes);
router.use("/towel-stocks", towelStockRoutes);
router.use("/production", productionRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/customer-payments", customerPaymentRoutes);
router.use("/worker-payments", workerPaymentRoutes);

module.exports = router;

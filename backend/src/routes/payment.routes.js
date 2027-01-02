const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { CustomerPayment } = require("../models");
const requireUser = require("../middleware/requireUser");

const router = express.Router();
router.use(requireUser);

router.get("/", asyncHandler(async (req, res) => {
  const { customerId } = req.query;
  const filter = { status: "active" };
  if (customerId) filter.customerId = toObjectId(customerId, "customerId");
  
  const payments = await CustomerPayment.find(filter)
    .populate("invoiceId", "invoiceNumber totalAmount totalPaid")
    .sort({ paymentDate: -1 })
    .lean();
    
  res.json({ success: true, data: payments });
}));

const requireAdmin = require("../middleware/requireAdmin");
const { toObjectId } = require("../utils/mongooseHelpers");
const { createCustomerPayment } = require("../services/customer-payment.service");

router.post("/", requireAdmin, asyncHandler(async (req, res) => {
  const payment = await createCustomerPayment(req.body || {}, req.user._id, req.get("Idempotency-Key"));
  res.status(201).json({ success: true, data: payment });
}));

module.exports = router;

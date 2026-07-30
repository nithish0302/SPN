const express = require("express");
const asyncHandler = require("../utils/asyncHandler");
const { CustomerPayment, Customer, Invoice } = require("../models");
const requireUser = require("../middleware/requireUser");

const router = express.Router();
router.use(requireUser);

router.get("/", asyncHandler(async (req, res) => {
  const { customerId } = req.query;
  const filter = { status: "active" };
  if (customerId) filter.customerId = customerId;
  
  const payments = await CustomerPayment.find(filter)
    .populate("invoiceId", "invoiceNumber totalAmount totalPaid")
    .sort({ paymentDate: -1 })
    .lean();
    
  res.json({ success: true, data: payments });
}));

router.post("/", asyncHandler(async (req, res) => {
  const { customerId, invoiceId, amount, paymentDate, paymentMode, notes } = req.body;
  
  if (!customerId || !amount || !paymentDate) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  const customer = await Customer.findById(customerId);
  if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

  const numAmount = Number(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    return res.status(400).json({ success: false, message: "Amount must be greater than 0" });
  }
  
  const payment = new CustomerPayment({
    customerId,
    customerName: customer.name,
    invoiceId: invoiceId || null,
    amount: numAmount,
    paymentDate,
    paymentMode: paymentMode || "NEFT",
    notes: notes || "",
    createdBy: req.user._id,
  });

  await payment.save();

  // Update Customer balance
  customer.totalPaid = (customer.totalPaid || 0) + numAmount;
  customer.pendingBalance = (customer.pendingBalance || 0) - numAmount;
  await customer.save();

  // If tied to an invoice, update it
  if (invoiceId) {
    const invoice = await Invoice.findById(invoiceId);
    if (invoice) {
      invoice.totalPaid = (invoice.totalPaid || 0) + numAmount;
      if (invoice.totalPaid >= invoice.totalAmount) {
        invoice.status = "paid";
      }
      await invoice.save();
    }
  }

  res.status(201).json({ success: true, data: payment });
}));

module.exports = router;

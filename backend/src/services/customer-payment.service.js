const isWriteConflict = require("../utils/writeConflict");
const mongoose = require("mongoose");
const { CustomerPayment, Customer, Invoice } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy voidedBy", select: "name username" };

const listCustomerPayments = async (filters = {}) => {
  const query = {};
  if (filters.customerId) query.customerId = toObjectId(filters.customerId, "customerId");
  if (filters.invoiceId) query.invoiceId = toObjectId(filters.invoiceId, "invoiceId");
  if (filters.status) query.status = filters.status;
  if (filters.startDate || filters.endDate) {
    query.paymentDate = {};
    if (filters.startDate) query.paymentDate.$gte = filters.startDate;
    if (filters.endDate) query.paymentDate.$lte = filters.endDate;
  }
  return CustomerPayment.find(query).sort({ paymentDate: -1, createdAt: -1 }).populate(populateAudit);
};

const getCustomerPaymentById = async (id) => {
  const payment = await CustomerPayment.findById(toObjectId(id, "payment id")).populate(populateAudit);
  if (!payment) throw new AppError("Payment not found", 404);
  return payment;
};

const money = value => Number(value.toFixed(2));

async function updateInvoice(invoiceId, customerId, delta, session) {
  const invoice = await Invoice.findById(toObjectId(invoiceId, "invoiceId")).session(session);
  if (!invoice || !invoice.customerId.equals(customerId)) throw new AppError("Invoice does not match customer", 400);
  if (invoice.status === "voided" || invoice.status === "draft") throw new AppError("Invoice is not payable", 400);
  const paid = money((invoice.totalPaid || 0) + delta);
  if (paid < 0 || paid > invoice.totalAmount) throw new AppError("Payment exceeds available balance", 400);
  invoice.totalPaid = paid;
  invoice.status = paid === invoice.totalAmount ? "paid" : "finalized";
  await invoice.save({ session });
}

const createCustomerPayment = async (data, userId, key) => {
  if (key !== undefined && !/^[a-zA-Z0-9-]{16,80}$/.test(key)) throw new AppError("Invalid payment key", 400);
  // Both the direct payment form and the allocation API use this service.
  if (data.notes != null && (typeof data.notes !== "string" || data.notes.trim().length > 500)) {
    throw new AppError("Notes must be text of at most 500 characters", 400);
  }
  const submissionKey = key ? String(userId) + ":" + key : undefined;
  const requestDigest = require("node:crypto").createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const groupId = require("node:crypto").randomUUID();
  async function prior(session) {
    const saved = await CustomerPayment.findOne({ submissionKey }).select("+requestDigest").session(session);
    if (!saved) return null;
    if (saved.requestDigest !== requestDigest) throw new AppError("Payment details changed. Check prior receipt", 409);
    return (await CustomerPayment.find({ groupId: saved.groupId }).sort({ _id: 1 }).select("_id").session(session)).map(r => r._id);
  }
  const customerId = toObjectId(data.customerId, "customerId");
  const paymentDate = new Date(data.paymentDate);
  const mode = data.paymentMode || ({ cash: "Cash", bank_transfer: "NEFT", upi: "UPI" })[data.paymentMethod] || "NEFT";
  if (!data.paymentDate || !Number.isFinite(paymentDate.getTime()) ||
      (typeof data.paymentDate === "string" && paymentDate.toISOString().slice(0,10) !== data.paymentDate) ||
      !["Cash","NEFT","Cheque","UPI"].includes(mode)) throw new AppError("Invalid payment date or mode", 400);

  // The legacy allocation form creates a reversible receipt for each invoice.
  const rows = data.allocations || [{ invoiceId: data.invoiceId, allocatedAmount: data.amount }];
  if (!Array.isArray(rows) || !rows.length) throw new AppError("Invalid allocations", 400);
  let total = 0;
  for (const row of rows) {
    if (!row?.invoiceId) throw new AppError("Invoice is required for every payment", 400);
    const amount = Number(row.allocatedAmount);
    if (!Number.isFinite(amount) || amount <= 0 || money(amount) !== amount)
      throw new AppError("Amount must be positive with at most two decimal places", 400);
    total = money(total + amount);
  }
  if (data.allocations && total !== data.totalAmount) throw new AppError("Allocation total differs", 400);
  const ids = await mongoose.connection.transaction(async session => {
    if (submissionKey) {
      const existing = await prior(session);
      if (existing) return existing;
    }
    const customer = await Customer.findById(customerId).session(session);
    if (!customer) throw new AppError("Customer not found", 404);
    if (!customer.isActive) throw new AppError("Cannot record payment for an inactive customer", 400);
    const receipts = [];
    for (const row of rows) {
      const amount = Number(row.allocatedAmount);
      if (row.invoiceId) await updateInvoice(row.invoiceId, customerId, amount, session);
      const [receipt] = await CustomerPayment.create([{
        groupId, requestDigest,
        submissionKey: receipts.length ? undefined : submissionKey,
        customerId, customerName: customer.name, invoiceId: row.invoiceId || null, amount,
        paymentDate, paymentMode: mode, referenceNumber: data.referenceNumber || null,
        notes: data.notes?.trim() || "", status: "active", createdBy: userId,
      }], { session });
      receipts.push(receipt._id);
    }
    customer.totalPaid = money((customer.totalPaid || 0) + total);
    customer.pendingBalance = money(customer.totalInvoiced - customer.totalPaid);
    await customer.save({ session });
    return receipts;
  }).catch(async error => {
    if (submissionKey && error.code === 11000) {
      const existing = await prior(null);
      if (existing) return existing;
    }
    throw error;
  });
  const receipts = await Promise.all(ids.map(getCustomerPaymentById));
  return receipts.length === 1 ? receipts[0] : receipts;
};

const voidCustomerPayment = async (id, reason, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const payment = await CustomerPayment.findById(toObjectId(id, "payment id")).session(session);
    if (!payment) throw new AppError("Payment not found", 404);
    if (payment.status === "voided") throw new AppError("Payment is already voided. Refresh the receipt history.", 409);

    const customer = await Customer.findById(payment.customerId).session(session);
    if (!customer) throw new AppError("Customer not found", 404);
    if (payment.invoiceId) await updateInvoice(payment.invoiceId, customer._id, -payment.amount, session);
    customer.totalPaid = money(customer.totalPaid - payment.amount);
    customer.pendingBalance = money(customer.totalInvoiced - customer.totalPaid);
    await customer.save({ session });

    payment.status = "voided";
    payment.voidedAt = new Date();
    payment.voidedBy = userId;
    payment.voidReason = reason;

    await payment.save({ session });
    
    await session.commitTransaction();
    return getCustomerPaymentById(payment._id);
  } catch (error) {
    if (session.inTransaction()) await session.abortTransaction();
    if (isWriteConflict(error)) {
      throw new AppError("Payment or balance changed. Refresh the receipt history before continuing.", 409);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  listCustomerPayments,
  getCustomerPaymentById,
  createCustomerPayment,
  voidCustomerPayment,
};

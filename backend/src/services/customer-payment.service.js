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

const createCustomerPayment = async (data, userId) => {
  const customerId = toObjectId(data.customerId, "customerId");
  const paymentDate = new Date(data.paymentDate);
  const mode = data.paymentMode || ({ cash: "Cash", bank_transfer: "NEFT", upi: "UPI" })[data.paymentMethod] || "NEFT";
  if (!data.paymentDate || !Number.isFinite(paymentDate.getTime()) ||
      !["Cash","NEFT","Cheque","UPI"].includes(mode)) throw new AppError("Invalid payment date or mode", 400);

  // The legacy allocation form creates a reversible receipt for each invoice.
  const rows = data.allocations || [{ invoiceId: data.invoiceId, allocatedAmount: data.amount }];
  if (!Array.isArray(rows) || !rows.length) throw new AppError("Invalid allocations", 400);
  let total = 0;
  for (const row of rows) {
    const amount = Number(row?.allocatedAmount);
    if (!Number.isFinite(amount) || amount <= 0 || money(amount) !== amount)
      throw new AppError("Amount must be positive with at most two decimal places", 400);
    total = money(total + amount);
  }
  if (data.allocations && total !== data.totalAmount) throw new AppError("Allocation total differs", 400);
  const ids = await mongoose.connection.transaction(async session => {
    const customer = await Customer.findById(customerId).session(session);
    if (!customer) throw new AppError("Customer not found", 404);
    if (!customer.isActive) throw new AppError("Cannot record payment for an inactive customer", 400);
    const receipts = [];
    for (const row of rows) {
      const amount = Number(row.allocatedAmount);
      if (row.invoiceId) await updateInvoice(row.invoiceId, customerId, amount, session);
      const [receipt] = await CustomerPayment.create([{
        customerId, customerName: customer.name, invoiceId: row.invoiceId || null, amount,
        paymentDate, paymentMode: mode, referenceNumber: data.referenceNumber || null,
        notes: data.notes || "", status: "active", createdBy: userId,
      }], { session });
      receipts.push(receipt._id);
    }
    customer.totalPaid = money((customer.totalPaid || 0) + total);
    customer.pendingBalance = money(customer.totalInvoiced - customer.totalPaid);
    await customer.save({ session });
    return receipts;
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
    if (payment.status === "voided") throw new AppError("Payment is already voided", 400);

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
    await session.abortTransaction();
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

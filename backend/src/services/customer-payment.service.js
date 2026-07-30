const mongoose = require("mongoose");
const { CustomerPayment, Customer } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy voidedBy", select: "name username" };

const listCustomerPayments = async (filters = {}) => {
  const query = {};
  if (filters.customerId) query.customerId = toObjectId(filters.customerId, "customerId");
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

const createCustomerPayment = async (data, userId) => {
  const customerId = toObjectId(data.customerId, "customerId");

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const customer = await Customer.findById(customerId).session(session);
    if (!customer) throw new AppError("Customer not found", 404);
    if (!customer.isActive) throw new AppError("Cannot record payment for an inactive customer", 400);

    const [payment] = await CustomerPayment.create([{
      customerId: customer._id,
      customerName: customer.name,
      amount: data.amount,
      paymentDate: data.paymentDate,
      paymentMethod: data.paymentMethod || "cash",
      referenceNumber: data.referenceNumber || null,
      notes: data.notes || "",
      status: "active",
      createdBy: userId,
    }], { session });

    customer.totalPaid += data.amount;
    customer.pendingBalance = customer.totalInvoiced - customer.totalPaid;
    await customer.save({ session });

    await session.commitTransaction();
    return getCustomerPaymentById(payment._id);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const voidCustomerPayment = async (id, reason, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const payment = await CustomerPayment.findById(toObjectId(id, "payment id")).session(session);
    if (!payment) throw new AppError("Payment not found", 404);
    if (payment.status === "voided") throw new AppError("Payment is already voided", 400);

    const customer = await Customer.findById(payment.customerId).session(session);
    if (customer) {
      customer.totalPaid -= payment.amount;
      customer.pendingBalance = customer.totalInvoiced - customer.totalPaid;
      await customer.save({ session });
    }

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

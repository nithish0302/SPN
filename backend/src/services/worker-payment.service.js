const mongoose = require("mongoose");
const { WorkerPayment, Worker } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy voidedBy", select: "name username" };

const listWorkerPayments = async (filters = {}, pagination = { page: 1, limit: 50 }) => {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;

  const query = {};

  if (filters.workerId) query.workerId = toObjectId(filters.workerId, "workerId");
  if (filters.status) query.status = filters.status;
  
  if (filters.startDate || filters.endDate) {
    query.paymentDate = {};
    if (filters.startDate) query.paymentDate.$gte = filters.startDate;
    if (filters.endDate) query.paymentDate.$lte = filters.endDate;
  }

  const [payments, total] = await Promise.all([
    WorkerPayment.find(query)
      .sort({ paymentDate: -1, createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateAudit),
    WorkerPayment.countDocuments(query),
  ]);

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    payments,
  };
};

const getWorkerPaymentById = async (id) => {
  const payment = await WorkerPayment.findById(toObjectId(id, "payment id"))
    .populate("workerId", "name isActive pendingBalance totalEarnings totalPaid")
    .populate(populateAudit);

  if (!payment) throw new AppError("Worker Payment not found", 404);
  return payment;
};

const createWorkerPayment = async (data, userId) => {
  const workerObjId = toObjectId(data.workerId, "workerId");

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const worker = await Worker.findById(workerObjId).session(session);
    if (!worker) throw new AppError("Worker not found", 404);
    if (!worker.isActive) throw new AppError("Cannot record payment for an inactive worker", 400);

    // Overpayment protection (Advance payment block)
    // Using small epsilon for floating point math
    if (data.amount - worker.pendingBalance > 0.001) {
      throw new AppError(`Payment amount (${data.amount}) exceeds the worker's pending balance (${worker.pendingBalance}). Advance payments are not allowed.`, 400);
    }

    worker.totalPaid += data.amount;
    worker.pendingBalance = worker.totalEarnings - worker.totalPaid;
    
    await worker.save({ session });

    const [payment] = await WorkerPayment.create([{
      workerId: worker._id,
      workerName: worker.name,
      amount: data.amount,
      paymentDate: data.paymentDate,
      productionDate: data.productionDate,
      paymentMethod: data.paymentMethod || "cash",
      notes: data.notes || "",
      status: "active",
      createdBy: userId,
    }], { session });

    await session.commitTransaction();
    return getWorkerPaymentById(payment._id);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const voidWorkerPayment = async (id, reason, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const payment = await WorkerPayment.findById(toObjectId(id, "payment id")).session(session);
    if (!payment) throw new AppError("Worker Payment not found", 404);
    if (payment.status === "voided") throw new AppError("Payment is already voided", 400);

    const worker = await Worker.findById(payment.workerId).session(session);
    if (worker) {
      worker.totalPaid -= payment.amount;
      worker.pendingBalance = worker.totalEarnings - worker.totalPaid;
      await worker.save({ session });
    }

    payment.status = "voided";
    payment.voidedAt = new Date();
    payment.voidedBy = userId;
    payment.notes = payment.notes ? `${payment.notes}\nVoid Reason: ${reason}` : `Void Reason: ${reason}`;

    await payment.save({ session });
    
    await session.commitTransaction();
    return getWorkerPaymentById(payment._id);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  listWorkerPayments,
  getWorkerPaymentById,
  createWorkerPayment,
  voidWorkerPayment,
};

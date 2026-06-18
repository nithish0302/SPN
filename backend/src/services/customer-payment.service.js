const mongoose = require("mongoose");
const { CustomerPayment, Invoice, Customer } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy voidedBy", select: "name username" };

const listCustomerPayments = async (filters = {}, pagination = { page: 1, limit: 50 }) => {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;

  const query = {};

  if (filters.customerId) query.customerId = toObjectId(filters.customerId, "customerId");
  if (filters.invoiceId) query["allocations.invoiceId"] = toObjectId(filters.invoiceId, "invoiceId");
  if (filters.status) query.status = filters.status;
  
  if (filters.startDate || filters.endDate) {
    query.paymentDate = {};
    if (filters.startDate) query.paymentDate.$gte = filters.startDate;
    if (filters.endDate) query.paymentDate.$lte = filters.endDate;
  }

  const [payments, total] = await Promise.all([
    CustomerPayment.find(query)
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("customerId", "name phone")
      .populate(populateAudit),
    CustomerPayment.countDocuments(query),
  ]);

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    payments,
  };
};

const getCustomerPaymentById = async (id) => {
  const payment = await CustomerPayment.findById(toObjectId(id, "payment id"))
    .populate("customerId", "name phone address")
    .populate("allocations.invoiceId", "invoiceNumber invoiceDate totalAmount amountPaid outstanding paymentStatus")
    .populate(populateAudit);

  if (!payment) throw new AppError("Customer Payment not found", 404);
  return payment;
};

const updateInvoicePaymentStatus = (invoice) => {
  // Using small epsilon for floating point math
  if (invoice.outstanding <= 0.001) {
    invoice.outstanding = 0;
    invoice.paymentStatus = "paid";
  } else if (invoice.amountPaid <= 0.001) {
    invoice.amountPaid = 0;
    invoice.paymentStatus = "unpaid";
  } else {
    invoice.paymentStatus = "partial";
  }
};

const createCustomerPayment = async (data, userId) => {
  const customerObjId = toObjectId(data.customerId, "customerId");
  const customer = await Customer.findOne({ _id: customerObjId, isActive: true });
  if (!customer) throw new AppError("Active customer not found", 404);

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const processedAllocations = [];

    // Process each allocation
    for (const alloc of data.allocations) {
      const invoice = await Invoice.findById(toObjectId(alloc.invoiceId, "invoiceId")).session(session);
      
      if (!invoice) throw new AppError(`Invoice ${alloc.invoiceId} not found`, 404);
      if (invoice.customerId.toString() !== customerObjId.toString()) {
        throw new AppError(`Invoice ${invoice.invoiceNumber} belongs to a different customer`, 400);
      }
      if (invoice.status === "voided") {
        throw new AppError(`Cannot apply payment to voided invoice ${invoice.invoiceNumber}`, 400);
      }

      // floating point comparison with 0.001 tolerance
      if (alloc.allocatedAmount - invoice.outstanding > 0.001) {
        throw new AppError(`Allocated amount (${alloc.allocatedAmount}) exceeds outstanding balance (${invoice.outstanding}) for invoice ${invoice.invoiceNumber}`, 400);
      }

      // Apply the payment to the invoice
      invoice.amountPaid += alloc.allocatedAmount;
      invoice.outstanding -= alloc.allocatedAmount;
      updateInvoicePaymentStatus(invoice);
      
      invoice.updatedBy = userId;
      await invoice.save({ session });

      processedAllocations.push({
        invoiceId: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        allocatedAmount: alloc.allocatedAmount,
      });
    }

    const [payment] = await CustomerPayment.create([{
      customerId: customer._id,
      totalAmount: data.totalAmount,
      allocations: processedAllocations,
      paymentDate: data.paymentDate,
      paymentMethod: data.paymentMethod || "cash",
      notes: data.notes || "",
      status: "active",
      createdBy: userId,
    }], { session });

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
    if (!payment) throw new AppError("Customer Payment not found", 404);
    if (payment.status === "voided") throw new AppError("Payment is already voided", 400);

    // Rollback allocations from invoices
    for (const alloc of payment.allocations) {
      const invoice = await Invoice.findById(alloc.invoiceId).session(session);
      
      if (invoice) {
        // Reverse the payment
        invoice.amountPaid -= alloc.allocatedAmount;
        invoice.outstanding += alloc.allocatedAmount;
        updateInvoicePaymentStatus(invoice);
        
        invoice.updatedBy = userId;
        await invoice.save({ session });
      }
    }

    payment.status = "voided";
    payment.voidedAt = new Date();
    payment.voidedBy = userId;
    payment.notes = payment.notes ? `${payment.notes}\nVoid Reason: ${reason}` : `Void Reason: ${reason}`;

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

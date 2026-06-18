const mongoose = require("mongoose");
const { Invoice, TowelStock, Customer, CustomerRate, TowelType, Color, Setting } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");
const { generateInvoicePdfStream } = require("../utils/pdfGenerator");

const populateAudit = { path: "createdBy updatedBy voidedBy", select: "name username" };

const getFinancialYear = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed (0 = Jan, 3 = Apr)

  if (month < 3) {
    const prevYear = (year - 1).toString().slice(-2);
    const currYear = year.toString().slice(-2);
    return `${prevYear}-${currYear}`;
  } else {
    const currYear = year.toString().slice(-2);
    const nextYear = (year + 1).toString().slice(-2);
    return `${currYear}-${nextYear}`;
  }
};

const suggestNextInvoiceNumber = async (date = new Date()) => {
  const financialYear = getFinancialYear(date);

  const lastInvoice = await Invoice.findOne({ financialYear })
    .sort({ sequenceNumber: -1 })
    .select("sequenceNumber");

  const sequenceNumber = lastInvoice ? lastInvoice.sequenceNumber + 1 : 1;
  const invoiceNumber = `${financialYear}/${sequenceNumber}`;

  return { financialYear, sequenceNumber, invoiceNumber };
};

const resolveRate = async (customerId, towelTypeId, colorId, invoiceDate) => {
  // First try exact match
  let rateQuery = {
    customerId: toObjectId(customerId, "customerId"),
    towelTypeId: toObjectId(towelTypeId, "towelTypeId"),
    colorId: colorId ? toObjectId(colorId, "colorId") : null,
    effectiveFrom: { $lte: invoiceDate },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gt: invoiceDate } }],
  };

  let rateDoc = await CustomerRate.findOne(rateQuery);

  // If no exact match and colorId was provided, try wildcard (colorId: null)
  if (!rateDoc && colorId) {
    rateQuery.colorId = null;
    rateDoc = await CustomerRate.findOne(rateQuery);
  }

  return rateDoc ? rateDoc.rate : null;
};

const listInvoices = async (filters = {}, pagination = { page: 1, limit: 50 }) => {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;

  const query = {};

  if (filters.customerId) query.customerId = toObjectId(filters.customerId, "customerId");
  if (filters.status) query.status = filters.status;
  if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
  
  if (filters.startDate || filters.endDate) {
    query.invoiceDate = {};
    if (filters.startDate) query.invoiceDate.$gte = filters.startDate;
    if (filters.endDate) query.invoiceDate.$lte = filters.endDate;
  }

  const [invoices, total] = await Promise.all([
    Invoice.find(query)
      .sort({ invoiceDate: -1, sequenceNumber: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateAudit),
    Invoice.countDocuments(query),
  ]);

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    invoices,
  };
};

const getInvoiceById = async (id) => {
  const invoice = await Invoice.findById(toObjectId(id, "invoice id"))
    .populate(populateAudit)
    .populate("editHistory.editedBy", "name username");

  if (!invoice) throw new AppError("Invoice not found", 404);
  return invoice;
};

const createInvoice = async (data, userId) => {
  const customerObjId = toObjectId(data.customerId, "customerId");
  const customer = await Customer.findOne({ _id: customerObjId, isActive: true });
  if (!customer) throw new AppError("Active customer not found", 404);

  const { financialYear, sequenceNumber, invoiceNumber } = await suggestNextInvoiceNumber(data.invoiceDate);

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let subtotal = 0;
    let totalQuantity = 0;
    const processedLineItems = [];

    for (const row of data.rows) {
      const towelType = await TowelType.findById(toObjectId(row.towelTypeId, "towelTypeId"));
      const color = await Color.findById(toObjectId(row.colorId, "colorId"));

      if (!towelType) throw new AppError(`Towel type ${row.towelTypeId} not found`, 404);
      if (!color) throw new AppError(`Color ${row.colorId} not found`, 404);

      let appliedRate = row.overrideRate;
      let rateOverridden = true;

      if (appliedRate === undefined) {
        appliedRate = await resolveRate(customerObjId, towelType._id, color._id, data.invoiceDate);
        rateOverridden = false;
        if (appliedRate === null) {
          throw new AppError(`No customer rate found for towel type ${towelType.name} and color ${color.name}. Please override rate manually.`, 400);
        }
      }

      const amount = row.quantity * appliedRate;

      processedLineItems.push({
        towelTypeId: towelType._id,
        towelTypeName: towelType.name,
        colorId: color._id,
        colorName: color.name,
        hsn: data.hsn || "", // Will update hsn per row logic if needed, currently accepting per row or defaulting
        quantity: row.quantity,
        rate: appliedRate,
        amount,
        rateOverridden,
      });

      subtotal += amount;
      totalQuantity += row.quantity;

      // Deduct stock
      let towelStock = await TowelStock.findOne({
        towelTypeId: towelType._id,
        colorId: color._id,
      }).session(session);

      if (!towelStock) {
        throw new AppError(`Insufficient stock for ${towelType.name} in ${color.name}`, 400);
      }

      const stockBefore = towelStock.quantity;
      const stockAfter = stockBefore - row.quantity;

      if (stockAfter < 0) {
        throw new AppError(`Insufficient stock for ${towelType.name} in ${color.name}. Only ${stockBefore} available.`, 400);
      }

      towelStock.quantity = stockAfter;

      // We don't have the invoice _id yet, so we will append movements after invoice creation
      await towelStock.save({ session });
    }

    const totalAmount = subtotal + (data.taxAmount || 0);

    const [invoice] = await Invoice.create([{
      financialYear,
      sequenceNumber,
      invoiceNumber,
      customerId: customer._id,
      customerName: customer.name,
      customerAddress: data.consigneeAddress || customer.address || "",
      consigneeName: data.consigneeName || customer.name,
      consigneeAddress: data.consigneeAddress || customer.address || "",
      vehicleNumber: data.vehicleNumber || "",
      invoiceDate: data.invoiceDate,
      lineItems: processedLineItems,
      subtotal,
      taxAmount: data.taxAmount || 0,
      totalAmount,
      totalQuantity,
      amountPaid: 0,
      outstanding: totalAmount,
      paymentStatus: "unpaid",
      status: "finalized",
      notes: data.notes || "",
      createdBy: userId,
      updatedBy: userId,
    }], { session });

    // Now append movements to stock
    for (const item of invoice.lineItems) {
      const stock = await TowelStock.findOne({
        towelTypeId: item.towelTypeId,
        colorId: item.colorId,
      }).session(session);

      stock.movements.push({
        type: "invoice_out",
        quantity: item.quantity,
        referenceId: invoice._id,
        referenceType: "invoice",
        stockBefore: stock.quantity + item.quantity,
        stockAfter: stock.quantity,
        movementAt: new Date(),
        createdBy: userId,
      });

      await stock.save({ session });
    }

    await session.commitTransaction();
    return getInvoiceById(invoice._id);
  } catch (error) {
    await session.abortTransaction();
    if (error.code === 11000) {
      throw new AppError("Invoice number collision occurred. Please try again.", 409);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

const editInvoice = async (id, data, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const invoice = await Invoice.findById(toObjectId(id, "invoice id")).session(session);
    if (!invoice) throw new AppError("Invoice not found", 404);
    if (invoice.status === "voided") throw new AppError("Cannot edit a voided invoice", 400);

    // Update basic fields if provided
    if (data.consigneeName !== undefined) invoice.consigneeName = data.consigneeName;
    if (data.consigneeAddress !== undefined) invoice.consigneeAddress = data.consigneeAddress;
    if (data.vehicleNumber !== undefined) invoice.vehicleNumber = data.vehicleNumber;
    if (data.notes !== undefined) invoice.notes = data.notes;

    let taxAmountChanged = false;
    let oldTaxAmount = invoice.taxAmount;

    if (data.taxAmount !== undefined && data.taxAmount !== invoice.taxAmount) {
      invoice.taxAmount = data.taxAmount;
      taxAmountChanged = true;
    }

    let rowsChanged = false;
    const oldQuantity = invoice.totalQuantity;
    const oldAmount = invoice.totalAmount;

    // Handle rows delta
    if (data.rows && data.rows.length > 0) {
      rowsChanged = true;
      const previousLineItemsMap = new Map();
      
      for (const item of invoice.lineItems) {
        const key = `${item.towelTypeId.toString()}_${item.colorId.toString()}`;
        previousLineItemsMap.set(key, (previousLineItemsMap.get(key) || 0) + item.quantity);
        
        // Restore stock to baseline before reapplying
        const stock = await TowelStock.findOne({ towelTypeId: item.towelTypeId, colorId: item.colorId }).session(session);
        if (stock) {
          stock.quantity += item.quantity; // temporarily restore
          await stock.save({ session });
        }
      }

      let subtotal = 0;
      let totalQuantity = 0;
      const processedLineItems = [];

      for (const row of data.rows) {
        const towelType = await TowelType.findById(toObjectId(row.towelTypeId, "towelTypeId"));
        const color = await Color.findById(toObjectId(row.colorId, "colorId"));

        if (!towelType || !color) throw new AppError("Invalid towel type or color in rows", 400);

        let appliedRate = row.overrideRate;
        let rateOverridden = true;

        if (appliedRate === undefined) {
          appliedRate = await resolveRate(invoice.customerId, towelType._id, color._id, invoice.invoiceDate);
          rateOverridden = false;
          if (appliedRate === null) throw new AppError(`No rate found for ${towelType.name} - ${color.name}`, 400);
        }

        const amount = row.quantity * appliedRate;
        processedLineItems.push({
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          colorId: color._id,
          colorName: color.name,
          hsn: data.hsn || "",
          quantity: row.quantity,
          rate: appliedRate,
          amount,
          rateOverridden,
        });

        subtotal += amount;
        totalQuantity += row.quantity;

        // Deduct stock again
        let stock = await TowelStock.findOne({ towelTypeId: towelType._id, colorId: color._id }).session(session);
        if (!stock || stock.quantity - row.quantity < 0) {
          throw new AppError(`Insufficient stock for ${towelType.name} in ${color.name} after edit`, 400);
        }

        const stockBefore = stock.quantity;
        stock.quantity -= row.quantity;
        
        // Add movement for net change if we wanted to be perfectly atomic,
        // but it's simpler to just push a single movement if the delta is non-zero
        stock.movements.push({
          type: "invoice_out",
          quantity: row.quantity,
          referenceId: invoice._id,
          referenceType: "invoice",
          stockBefore: stockBefore,
          stockAfter: stock.quantity,
          movementAt: new Date(),
          createdBy: userId,
        });

        await stock.save({ session });
      }

      invoice.lineItems = processedLineItems;
      invoice.subtotal = subtotal;
      invoice.totalQuantity = totalQuantity;
    }

    if (rowsChanged || taxAmountChanged) {
      invoice.totalAmount = invoice.subtotal + invoice.taxAmount;
      
      if (invoice.totalAmount < invoice.amountPaid) {
        throw new AppError(`Edit rejected. New total amount (${invoice.totalAmount}) is less than already paid amount (${invoice.amountPaid}).`, 400);
      }

      invoice.outstanding = invoice.totalAmount - invoice.amountPaid;
      
      if (invoice.amountPaid === 0) {
        invoice.paymentStatus = "unpaid";
      } else if (invoice.outstanding === 0) {
        invoice.paymentStatus = "paid";
      } else {
        invoice.paymentStatus = "partial";
      }

      if (rowsChanged) {
        invoice.editHistory.push({
          previousTotalQuantity: oldQuantity,
          newTotalQuantity: invoice.totalQuantity,
          previousTotalAmount: oldAmount,
          newTotalAmount: invoice.totalAmount,
          editedAt: new Date(),
          editedBy: userId,
        });
      }
    }

    invoice.updatedBy = userId;
    await invoice.save({ session });
    
    await session.commitTransaction();
    return getInvoiceById(invoice._id);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const voidInvoice = async (id, reason, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const invoice = await Invoice.findById(toObjectId(id, "invoice id")).session(session);
    if (!invoice) throw new AppError("Invoice not found", 404);
    if (invoice.status === "voided") throw new AppError("Invoice is already voided", 400);
    
    if (invoice.amountPaid > 0) {
      throw new AppError("Cannot void an invoice with payments. Reverse payments first.", 400);
    }

    // Restore stock
    for (const item of invoice.lineItems) {
      const stock = await TowelStock.findOne({ towelTypeId: item.towelTypeId, colorId: item.colorId }).session(session);
      if (stock) {
        const stockBefore = stock.quantity;
        stock.quantity += item.quantity;
        
        stock.movements.push({
          type: "invoice_reversal",
          quantity: item.quantity,
          referenceId: invoice._id,
          referenceType: "invoice",
          stockBefore,
          stockAfter: stock.quantity,
          movementAt: new Date(),
          createdBy: userId,
        });

        await stock.save({ session });
      }
    }

    invoice.status = "voided";
    invoice.voidedAt = new Date();
    invoice.voidedBy = userId;
    invoice.notes = invoice.notes ? `${invoice.notes}\nVoid Reason: ${reason}` : `Void Reason: ${reason}`;
    invoice.outstanding = 0; // Clear outstanding balance on void
    invoice.updatedBy = userId;

    await invoice.save({ session });
    
    await session.commitTransaction();
    return getInvoiceById(invoice._id);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const getInvoicePdf = async (id, res) => {
  const invoice = await Invoice.findById(toObjectId(id, "invoice id"))
    .populate(populateAudit);
    
  if (!invoice) throw new AppError("Invoice not found", 404);

  const setting = await Setting.findOne({ isActive: true });
  if (!setting) throw new AppError("System settings not found for generating invoice PDF", 404);

  return generateInvoicePdfStream(invoice, setting, res);
};

module.exports = {
  suggestNextInvoiceNumber,
  listInvoices,
  getInvoiceById,
  createInvoice,
  editInvoice,
  voidInvoice,
  getInvoicePdf,
};

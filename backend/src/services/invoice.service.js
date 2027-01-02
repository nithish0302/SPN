const { historicalInvoices } = require("./historical-profile");
const { setTimeout: delay } = require("node:timers/promises");
const isWriteConflict = require("../utils/writeConflict");
const money = value => Number(value.toFixed(2));
const invoiceTotals = require("../utils/invoiceTotals");

async function prepareInvoice(rows, previous) {
  const totals = invoiceTotals(rows);
  if (!Number.isSafeInteger(Math.round(totals.totalAmount * 100)) || totals.totalAmount > 1e13) {
    throw new AppError("Invoice amount is too large", 400);
  }
  const types = await TowelType.find({ _id: { $in: rows.map(r => r.towelTypeId) } });
  const active = new Map(types.filter(t => t.isActive !== false).map(t => [String(t._id), t.name]));
  const original = [...(previous?.items || [])];
  const items = rows.map(row => {
    const id = String(row.towelTypeId);
    const index = original.findIndex(item => String(item.towelTypeId) === id);
    const prior = index === -1 ? null : original.splice(index, 1)[0];
    const towelTypeName = prior?.towelTypeName || active.get(id);
    if (!towelTypeName) throw new AppError("Select an active towel type", 400);
    return { ...row, towelTypeName, amount: row.quantity * Math.round(row.rate * 100) / 100 };
  });
  // An unrelated edit must not change a historical tax or total.
  if (previous && previous.items.length === items.length &&
      items.every((r, i) => r.quantity === previous.items[i].quantity && r.rate === previous.items[i].rate)) {
    for (const key of Object.keys(totals)) totals[key] = previous[key];
    items.forEach((r, i) => { r.amount = previous.items[i].amount; });
  }
  return { ...totals, items };
}

const billingAddress = require("../utils/billingAddress");
const { getSettings } = require("./settings.service");
const mongoose = require("mongoose");
const { Invoice, Customer, TowelType } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = {
  path: "createdBy updatedBy voidedBy",
  select: "name username",
};

// Form dates represent calendar days stored at UTC midnight.
const getFinancialYearPrefix = (date) => {
  const month = date.getUTCMonth() + 1;
  const year = date.getUTCFullYear();
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
};

const listInvoices = async (filters = {}) => {
  const query = {};
  if (filters.customerId)
    query.customerId = toObjectId(filters.customerId, "customerId");
  if (filters.status) query.status = filters.status;
  if (filters.paymentStatus) {
    const paid = { $ifNull: ["$totalPaid", 0] };
    const states = {
      paid: { $gte: [paid, "$totalAmount"] },
      partial: { $and: [{ $gt: [paid, 0] }, { $lt: [paid, "$totalAmount"] }] },
      unpaid: { $eq: [paid, 0] },
    };
    query.$expr = { $and: [
      { $in: ["$status", ["paid", "finalized"]] }, { $gt: ["$totalAmount", 0] },
      states[filters.paymentStatus],
    ] };
  }
  if (filters.startDate || filters.endDate) {
    query.date = {};
    if (filters.startDate) query.date.$gte = filters.startDate;
    if (filters.endDate) query.date.$lte = filters.endDate;
  }

  if (filters.search) {
    const literal = filters.search.replace(/[.*+?^${}()|[\]\\]/g, char => "\\" + char);
    query.$or = [
      { invoiceNumber: { $regex: literal, $options: "i" } },
      { customerName: { $regex: literal, $options: "i" } },
    ];
  }

  const page = parseInt(filters.page, 10) || 1;
  const limit = parseInt(filters.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const sortDir = filters.sortOrder === "asc" ? 1 : -1;

  const pipeline = [
    { $match: query },
    {
      $addFields: {
        sortGroup: {
          $cond: {
            if: { $eq: ["$status", "voided"] },
            then: 2,
            else: {
              $cond: {
                if: {
                  $or: [
                    { $eq: ["$status", "paid"] },
                    {
                      $and: [
                        { $gt: [{ $ifNull: ["$totalAmount", 0] }, 0] },
                        { $gte: [{ $ifNull: ["$totalPaid", 0] }, { $ifNull: ["$totalAmount", 0] }] },
                      ],
                    },
                  ],
                },
                then: 1,
                else: 0,
              },
            },
          },
        },
      },
    },
    {
      $sort: {
        sortGroup: 1,
        date: sortDir,
        createdAt: sortDir,
      },
    },
    { $skip: skip },
    { $limit: limit },
    {
      $project: {
        sortGroup: 0,
        companySnapshot: 0,
        submissionKey: 0,
        requestDigest: 0,
      },
    },
  ];

  const [rawInvoices, total] = await Promise.all([
    Invoice.aggregate(pipeline),
    Invoice.countDocuments(query),
  ]);

  const invoices = await Invoice.populate(rawInvoices, populateAudit);

  return {
    invoices,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};

const getNextInvoiceNumber = async (input) => {
  let date = input;
  if (date === undefined) {
    date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  }
  if (!(date instanceof Date)) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
      throw new AppError("Invalid invoice date", 400);
    }
    date = new Date(date);
  }
  const prefix = getFinancialYearPrefix(date) + "/";
  // Include voided bills too. Never recycle a number or sort suffixes as text.
  const [result] = await Invoice.aggregate([
    { $match: { invoiceNumber: { $regex: "^" + prefix + "[0-9]+$" } } },
    { $group: { _id: null, highest: { $max: {
      $toLong: { $arrayElemAt: [{ $split: ["$invoiceNumber", "/"] }, 1] }
    } } } },
  ]);
  return prefix + (Number(result?.highest ?? 0) + 1);
};

const getInvoiceById = async (id) => {
  const invoice = await Invoice.findById(toObjectId(id, "invoice id")).populate(
    populateAudit,
  );
  if (!invoice) throw new AppError("Invoice not found", 404);
  return historicalInvoices([invoice])[0];
};

const createInvoice = async (data, userId, requestKey) => {
  if (requestKey && !/^[a-zA-Z0-9-]{16,80}$/.test(requestKey)) {
    throw new AppError("Invalid submission key", 400);
  }
  const requestDigest = require("node:crypto").createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const submissionKey = requestKey ? String(userId) + ":" + requestKey : undefined;
  const customerId = toObjectId(data.customerId, "customerId");
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError("Customer not found", 404);
  if (!customer.isActive)
    throw new AppError("Cannot invoice an inactive customer", 400);


  const { subTotal: newSubTotal, sgstAmount, cgstAmount, totalAmount: newTotalAmount, items } =
    await prepareInvoice(data.rows);

  let invoiceCreated = null;
  let attempt = 0;
  const maxAttempts = 8;

  // Refresh both the submission and next number for each new transaction.
  async function savedSubmission() {
    if (!submissionKey) return null;
    const previous = await Invoice.findOne({ submissionKey }).select("_id +requestDigest");
    if (previous && previous.requestDigest !== requestDigest) {
      throw new AppError("Submission changed. Check the previous invoice.", 409);
    }
    return previous;
  }

  while (attempt < maxAttempts) {
    if (attempt > 0) {
      const interval = Math.min(400, 20 * 2 ** (attempt - 1));
      await delay(interval + Math.floor(Math.random() * interval));
    }
    attempt++;
    const previous = await savedSubmission();
    if (previous) return getInvoiceById(previous._id);

    const invoiceNumber = await getNextInvoiceNumber(data.invoiceDate);

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Read once at issue time. Edits must not replace the original bank details.
      const companySnapshot = (await getSettings(session)).toObject();
      const [invoice] = await Invoice.create(
        [
          {
            invoiceNumber,
            submissionKey, requestDigest,
            companySnapshot,
            date: data.invoiceDate,
            customerId: customer._id,
            customerName: customer.name,
            customerSnapshot: {
              name: customer.name || "",
              address: billingAddress(customer),
              gstin: customer.gstNumber || "",
              state: customer.state || "Tamil Nadu",
              stateCode: customer.stateCode || "33",
            },
            shipToSnapshot: {
              name: customer.shipToName || customer.name || "",
              address: customer.shipToAddress && customer.shipToAddress !== customer.address
                ? customer.shipToAddress : billingAddress(customer),
              state: customer.state || "Tamil Nadu",
              stateCode: customer.stateCode || "33",
            },
            items: items,
            subTotal: newSubTotal,
            sgstAmount,
            cgstAmount,
            totalAmount: newTotalAmount,
            vehicleNumber: data.vehicleNumber || "",
            notes: data.notes,
            status: "finalized",
            createdBy: userId,
            updatedBy: userId,
          },
        ],
        { session },
      );

      // Update Customer Balance
      const customerToUpdate = await Customer.findById(customer._id).session(
        session,
      );
      customerToUpdate.totalInvoiced = money(customerToUpdate.totalInvoiced + newTotalAmount);
      customerToUpdate.pendingBalance = money(customerToUpdate.totalInvoiced - customerToUpdate.totalPaid);
      await customerToUpdate.save({ session });

      await session.commitTransaction();
      invoiceCreated = invoice._id;
      break; // Success
    } catch (error) {
      if (session.inTransaction()) await session.abortTransaction();
      if (error.hasErrorLabel?.("UnknownTransactionCommitResult")) {
        const saved = await savedSubmission();
        if (saved) return getInvoiceById(saved._id);
        throw new AppError("Save not confirmed. Check invoice history before retrying.", 503);
      }
      const duplicate = error.code === 11000 && (!error.keyPattern ||
        error.keyPattern.invoiceNumber || error.keyPattern.submissionKey);
      if (!duplicate && !isWriteConflict(error)) throw error;
      if (attempt === maxAttempts) {
        const saved = await savedSubmission();
        if (saved) return getInvoiceById(saved._id);
        throw new AppError("Invoices are busy. Please retry this submission.", 409);
      }
    } finally {
      session.endSession();
    }
  }

  return getInvoiceById(invoiceCreated);
};

async function checkInvoiceVersion(invoice, session) {
  const current = await Invoice.findById(invoice._id).session(session);
  if (!current || current.status !== invoice.status || current.updatedAt?.getTime() !== invoice.updatedAt?.getTime()) {
    throw new AppError("Invoice changed. Reload before continuing.", 409);
  }
}

const editInvoice = async (id, data, userId) => {
  const invoice = await Invoice.findById(toObjectId(id, "invoice id"));
  if (!invoice) throw new AppError("Invoice not found", 404);
  if (data.version !== undefined && invoice.updatedAt?.toISOString() !== data.version) {
    throw new AppError("Invoice changed. Reload before continuing.", 409);
  }
  if (getFinancialYearPrefix(invoice.date) !== getFinancialYearPrefix(data.invoiceDate)) {
    throw new AppError("An issued invoice cannot move to another financial year", 400);
  }
  if (invoice.status === "voided" || invoice.status === "paid") {
    throw new AppError("Cannot edit a voided or paid invoice", 400);
  }

  const customerId = toObjectId(data.customerId, "customerId");
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError("Customer not found", 404);
  if (
    !customer.isActive &&
    invoice.customerId.toString() !== customerId.toString()
  ) {
    throw new AppError("Cannot change to an inactive customer", 400);
  }

  const { subTotal: newSubTotal, sgstAmount, cgstAmount, totalAmount: newTotalAmount, items } =
    await prepareInvoice(data.rows, invoice);

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    await checkInvoiceVersion(invoice, session);
    if (invoice.totalPaid > 0 && (!invoice.customerId.equals(customerId) || newTotalAmount < invoice.totalPaid)) {
      throw new AppError("Reverse linked payments before moving or reducing this invoice below its paid amount", 400);
    }
    if (invoice.totalPaid > 0 && invoice.totalPaid === newTotalAmount) invoice.status = "paid";
    const oldTotalAmount = invoice.totalAmount;
    const oldCustomerId = invoice.customerId.toString();

    invoice.date = data.invoiceDate;
    invoice.customerId = customer._id;
    if (oldCustomerId !== customerId.toString()) {
      invoice.customerName = customer.name;
      invoice.customerSnapshot = {
        name: customer.name || "",
        address: billingAddress(customer),
        gstin: customer.gstNumber || "",
        state: customer.state || "Tamil Nadu",
        stateCode: customer.stateCode || "33",
      };
      invoice.shipToSnapshot = {
        name: customer.shipToName || customer.name || "",
        address: customer.shipToAddress && customer.shipToAddress !== customer.address
          ? customer.shipToAddress : billingAddress(customer),
        state: customer.state || "Tamil Nadu",
        stateCode: customer.stateCode || "33",
      };
    }
    invoice.items = items;
    invoice.subTotal = newSubTotal;
    invoice.sgstAmount = sgstAmount;
    invoice.cgstAmount = cgstAmount;
    invoice.totalAmount = newTotalAmount;
    invoice.vehicleNumber = data.vehicleNumber || "";
    invoice.notes = data.notes;
    invoice.updatedBy = userId;

    await invoice.save({ session });

    // Handle Customer Balance Updates
    if (oldCustomerId === customerId.toString()) {
      // Same customer, update difference
      const diff = newTotalAmount - oldTotalAmount;
      const custToUpdate = await Customer.findById(customerId).session(session);
      custToUpdate.totalInvoiced = money(custToUpdate.totalInvoiced + diff);
      custToUpdate.pendingBalance = money(custToUpdate.totalInvoiced - custToUpdate.totalPaid);
      await custToUpdate.save({ session });
    } else {
      // Different customer: remove from old, add to new
      const oldCustToUpdate =
        await Customer.findById(oldCustomerId).session(session);
      oldCustToUpdate.totalInvoiced = money(oldCustToUpdate.totalInvoiced - oldTotalAmount);
      oldCustToUpdate.pendingBalance = money(oldCustToUpdate.totalInvoiced - oldCustToUpdate.totalPaid);
      await oldCustToUpdate.save({ session });

      const newCustToUpdate =
        await Customer.findById(customerId).session(session);
      newCustToUpdate.totalInvoiced = money(newCustToUpdate.totalInvoiced + newTotalAmount);
      newCustToUpdate.pendingBalance = money(newCustToUpdate.totalInvoiced - newCustToUpdate.totalPaid);
      await newCustToUpdate.save({ session });
    }

    await session.commitTransaction();
    return getInvoiceById(invoice._id);
  } catch (error) {
    if (session.inTransaction()) await session.abortTransaction();
    if (isWriteConflict(error)) {
      throw new AppError("Invoice or balance changed. Reload before continuing.", 409);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

const voidInvoice = async (id, reason, userId, version) => {
  const invoice = await Invoice.findById(toObjectId(id, "invoice id"));
  if (!invoice) throw new AppError("Invoice not found", 404);
  if (version !== undefined && invoice.updatedAt?.toISOString() !== version) {
    throw new AppError("Invoice changed. Reload before continuing.", 409);
  }
  if (invoice.status === "voided")
    throw new AppError("Invoice is already voided", 400);

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    await checkInvoiceVersion(invoice, session);
    if (invoice.totalPaid > 0 || invoice.status === "paid") {
      throw new AppError("Reverse linked payments before voiding this invoice", 400);
    }
    invoice.status = "voided";
    invoice.voidedAt = new Date();
    invoice.voidedBy = userId;
    invoice.voidReason = reason;
    await invoice.save({ session });

    const customerToUpdate = await Customer.findById(
      invoice.customerId,
    ).session(session);
    if (customerToUpdate) {
      customerToUpdate.totalInvoiced = money(customerToUpdate.totalInvoiced - invoice.totalAmount);
      customerToUpdate.pendingBalance = money(customerToUpdate.totalInvoiced - customerToUpdate.totalPaid);
      await customerToUpdate.save({ session });
    }

    await session.commitTransaction();
    return getInvoiceById(invoice._id);
  } catch (error) {
    if (session.inTransaction()) await session.abortTransaction();
    if (isWriteConflict(error)) {
      throw new AppError("Invoice or balance changed. Reload before continuing.", 409);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

const exportInvoices = async (filters = {}) => {
  const query = {
    date: {
      $gte: filters.startDate,
      $lte: filters.endDate,
    },
  };

  const invoices = await Invoice.find(query)
    .sort({ date: 1, createdAt: 1 })
    .populate(populateAudit)
    .lean();

  return {
    invoices: historicalInvoices(invoices),
    count: invoices.length,
  };
};

module.exports = {
  listInvoices,
  exportInvoices,
  getNextInvoiceNumber,
  getInvoiceById,
  createInvoice,
  editInvoice,
  voidInvoice,
};

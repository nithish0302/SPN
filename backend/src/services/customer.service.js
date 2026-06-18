const mongoose = require("mongoose");
const {
  Customer,
  CustomerRate,
  TowelType,
  Color,
  Invoice,
} = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const getInvoiceFinancials = async (customerId) => {
  const customerObjectId = new mongoose.Types.ObjectId(customerId);

  const [summary, draftTotal] = await Promise.all([
    Invoice.aggregate([
      {
        $match: {
          customerId: customerObjectId,
          status: { $ne: "voided" },
        },
      },
      {
        $group: {
          _id: null,
          totalBilledAmount: {
            $sum: {
              $cond: [{ $eq: ["$status", "finalized"] }, "$totalAmount", 0],
            },
          },
          outstandingBalance: { $sum: "$outstanding" },
          totalPaidAmount: { $sum: "$amountPaid" },
        },
      },
    ]),
    Invoice.aggregate([
      {
        $match: {
          customerId: customerObjectId,
          status: "draft",
        },
      },
      { $group: { _id: null, total: { $sum: "$totalAmount" } } },
    ]),
  ]);

  const stats = summary[0] || {
    totalBilledAmount: 0,
    outstandingBalance: 0,
    totalPaidAmount: 0,
  };

  return {
    totalBilledAmount: stats.totalBilledAmount,
    outstandingBalance: stats.outstandingBalance,
    totalPaidAmount: stats.totalPaidAmount,
    nextBillAmount: draftTotal[0]?.total ?? 0,
  };
};

const getCurrentRates = async (customerId) => {
  return CustomerRate.find({
    customerId,
    effectiveTo: null,
  })
    .sort({ towelTypeName: 1, colorName: 1 })
    .populate("towelTypeId", "name isActive requiresWarpNumber")
    .populate("colorId", "name colorType isActive")
    .populate({ path: "createdBy", select: "name username" });
};

const enrichCustomer = async (customer, { includeRates = true } = {}) => {
  const [financials, currentRates] = await Promise.all([
    getInvoiceFinancials(customer._id),
    includeRates ? getCurrentRates(customer._id) : [],
  ]);

  return {
    ...customer.toObject(),
    ...financials,
    currentRates,
  };
};

const listCustomers = async (filters = {}) => {
  const query = {};

  if (filters.isActive !== undefined) query.isActive = filters.isActive;

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: "i" } },
      { phone: { $regex: filters.search, $options: "i" } },
    ];
  }

  const customers = await Customer.find(query)
    .sort({ name: 1 })
    .populate(populateAudit);

  return Promise.all(customers.map((c) => enrichCustomer(c)));
};

const getCustomerById = async (id) => {
  const customer = await Customer.findById(toObjectId(id, "customer id")).populate(
    populateAudit
  );
  if (!customer) throw new AppError("Customer not found", 404);
  return enrichCustomer(customer);
};

const createCustomer = async (data, userId) => {
  const customer = await Customer.create({
    name: data.name,
    phone: data.phone ?? "",
    address: data.address ?? "",
    gstNumber: data.gstNumber ?? "",
    notes: data.notes ?? "",
    isActive: data.isActive ?? true,
    createdBy: userId,
    updatedBy: userId,
  });

  return enrichCustomer(await customer.populate(populateAudit));
};

const updateCustomer = async (id, data, userId) => {
  const customer = await Customer.findById(toObjectId(id, "customer id"));
  if (!customer) throw new AppError("Customer not found", 404);

  const fields = ["name", "phone", "address", "gstNumber", "notes", "isActive"];
  for (const field of fields) {
    if (data[field] !== undefined) customer[field] = data[field];
  }
  customer.updatedBy = userId;

  await customer.save();
  return enrichCustomer(await customer.populate(populateAudit));
};

const setCustomerStatus = async (id, isActive, userId) => {
  return updateCustomer(id, { isActive }, userId);
};

const assertCustomerExists = async (customerId) => {
  const exists = await Customer.exists({
    _id: toObjectId(customerId, "customer id"),
  });
  if (!exists) throw new AppError("Customer not found", 404);
};

const resolveRateSnapshots = async ({ towelTypeId, colorId }) => {
  const towelType = await TowelType.findOne({
    _id: toObjectId(towelTypeId, "towelTypeId"),
    isActive: true,
  });

  if (!towelType) {
    throw new AppError("Towel type not found or inactive", 400);
  }

  let colorName = null;
  if (colorId) {
    const color = await Color.findOne({
      _id: toObjectId(colorId, "colorId"),
      colorType: "warp",
      isActive: true,
    });

    if (!color) {
      throw new AppError("Warp color not found or inactive", 400);
    }
    colorName = color.name;
  }

  return {
    towelTypeId: towelType._id,
    towelTypeName: towelType.name,
    colorId: colorId ? toObjectId(colorId, "colorId") : null,
    colorName,
  };
};

const buildRateScopeQuery = (customerId, towelTypeId, colorId) => {
  const query = {
    customerId: toObjectId(customerId, "customer id"),
    towelTypeId: toObjectId(towelTypeId, "towelTypeId"),
    effectiveTo: null,
  };

  if (colorId) {
    query.colorId = toObjectId(colorId, "colorId");
  } else {
    query.colorId = null;
  }

  return query;
};

const listCustomerRates = async (customerId) => {
  await assertCustomerExists(customerId);

  return CustomerRate.find({
    customerId: toObjectId(customerId, "customer id"),
  })
    .sort({ effectiveFrom: -1 })
    .populate("towelTypeId", "name isActive requiresWarpNumber")
    .populate("colorId", "name colorType isActive")
    .populate({ path: "createdBy", select: "name username" });
};

const addCustomerRate = async (customerId, data, userId) => {
  await assertCustomerExists(customerId);

  const snapshots = await resolveRateSnapshots({
    towelTypeId: data.towelTypeId,
    colorId: data.colorId,
  });

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const scopeQuery = buildRateScopeQuery(
      customerId,
      snapshots.towelTypeId,
      snapshots.colorId
    );

    const currentRate = await CustomerRate.findOne(scopeQuery).session(session);

    if (currentRate) {
      if (data.effectiveFrom <= currentRate.effectiveFrom) {
        throw new AppError(
          "effectiveFrom must be after the current rate's effectiveFrom",
          400
        );
      }
      currentRate.effectiveTo = data.effectiveFrom;
      await currentRate.save({ session });
    }

    const [newRate] = await CustomerRate.create(
      [
        {
          customerId: toObjectId(customerId, "customer id"),
          towelTypeId: snapshots.towelTypeId,
          towelTypeName: snapshots.towelTypeName,
          colorId: snapshots.colorId,
          colorName: snapshots.colorName,
          rate: data.rate,
          effectiveFrom: data.effectiveFrom,
          effectiveTo: null,
          createdBy: userId,
        },
      ],
      { session }
    );

    await session.commitTransaction();

    return CustomerRate.findById(newRate._id)
      .populate("towelTypeId", "name isActive requiresWarpNumber")
      .populate("colorId", "name colorType isActive")
      .populate({ path: "createdBy", select: "name username" });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  setCustomerStatus,
  listCustomerRates,
  addCustomerRate,
};

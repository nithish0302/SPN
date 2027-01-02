const { Customer } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const listCustomers = async (filters = {}) => {
  const query = {};
  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.search) {
    query.name = { $regex: filters.search, $options: "i" };
  }
  return Customer.find(query).sort({ name: 1 }).populate(populateAudit);
};

const getCustomerById = async (id) => {
  const customer = await Customer.findById(toObjectId(id, "customer id")).populate(populateAudit);
  if (!customer) throw new AppError("Customer not found", 404);
  return customer;
};

const createCustomer = async (data, userId) => {
  const existing = await Customer.findOne({ name: { $regex: new RegExp(`^${data.name}$`, "i") } });
  if (existing) throw new AppError("Customer with this name already exists", 400);

  const [customer] = await Customer.create([
    {
      ...data,
      createdBy: userId,
      updatedBy: userId,
    }
  ]);
  return getCustomerById(customer._id);
};

const updateCustomer = async (id, data, userId) => {
  const customer = await Customer.findById(toObjectId(id, "customer id"));
  if (!customer) throw new AppError("Customer not found", 404);

  if (data.name) {
    const existing = await Customer.findOne({
      _id: { $ne: customer._id },
      name: { $regex: new RegExp(`^${data.name}$`, "i") },
    });
    if (existing) throw new AppError("Customer with this name already exists", 400);
  }

  Object.assign(customer, data);
  customer.updatedBy = userId;
  await customer.save();

  return getCustomerById(customer._id);
};

const toggleCustomerStatus = async (id, isActive, userId) => {
  const customer = await Customer.findById(toObjectId(id, "customer id"));
  if (!customer) throw new AppError("Customer not found", 404);

  customer.isActive = isActive;
  customer.updatedBy = userId;
  await customer.save();

  return getCustomerById(customer._id);
};

async function updateRate(id, data, userId) {
  const type = await require("../models").TowelType.findOne({
    _id: toObjectId(data.towelTypeId, "towel type"), isActive: true
  });
  if (!type || !Number.isFinite(data.rate) || data.rate <= 0 || !/^\d+(\.\d{1,2})?$/.test(String(data.rate))) {
    throw new AppError("Choose an active type and a positive price with up to two decimals", 400);
  }
  const customer = await Customer.findById(toObjectId(id, "customer"));
  if (!customer?.isActive) throw new AppError("Active customer required", 400);
  const rate = customer.rates.find(r => r.towelTypeId ? r.towelTypeId.equals(type._id) : r.towelTypeName === type.name);
  const fields = { towelTypeId: type._id, towelTypeName: type.name, ratePerTowel: data.rate };
  if (rate) Object.assign(rate, fields);
  else customer.rates.push(fields);
  const saved = await Customer.findOneAndUpdate(
    { _id: customer._id, updatedAt: customer.updatedAt, isActive: true },
    { $set: { rates: customer.rates, updatedBy: userId } }, { new: true, runValidators: true }
  );
  if (!saved) throw new AppError("Prices changed. Reload the customer.", 409);
  return saved.rates;
}

module.exports = {
  updateRate,
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
};

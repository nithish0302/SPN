const { Customer, Invoice } = require("../models");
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

const deleteCustomer = async (id) => {
  const customerId = toObjectId(id, "customer id");
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError("Customer not found", 404);

  // Block deletion only if there are non-voided invoices
  const nonVoidedInvoiceCount = await Invoice.countDocuments({ 
    customerId, 
    status: { $ne: 'voided' } 
  });
  
  if (nonVoidedInvoiceCount > 0) {
    throw new AppError("Cannot delete customer with existing invoices", 400);
  }

  await Customer.findByIdAndDelete(customerId);
  return { success: true };
};

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
  deleteCustomer,
};

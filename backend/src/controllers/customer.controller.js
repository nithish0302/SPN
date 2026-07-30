const { Customer, Invoice } = require("../models");
const {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  toggleCustomerStatus,
} = require("../services/customer.service");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const listCustomersController = asyncHandler(async (req, res) => {
  const customers = await listCustomers(req.validated.query);
  res.json({ success: true, data: customers });
});

const getCustomerByIdController = asyncHandler(async (req, res) => {
  const customer = await getCustomerById(req.params.id);
  res.json({ success: true, data: customer });
});

const createCustomerController = asyncHandler(async (req, res) => {
  const customer = await createCustomer(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: customer });
});

const updateCustomerController = asyncHandler(async (req, res) => {
  const customer = await updateCustomer(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: customer });
});

const toggleCustomerStatusController = asyncHandler(async (req, res) => {
  const customer = await toggleCustomerStatus(req.params.id, req.validated.body.isActive, req.user._id);
  res.json({ success: true, data: customer });
});

const deleteCustomer = asyncHandler(async (req, res) => {
  const customerId = req.params.id;
  const customer = await Customer.findById(customerId);
  if (!customer) throw new AppError("Customer not found", 404);

  const invoiceCount = await Invoice.countDocuments({ customerId, status: { $ne: 'voided' } });
  if (invoiceCount > 0) {
    throw new AppError("Cannot delete customer with existing active invoices", 400);
  }

  await Customer.findByIdAndDelete(customerId);
  res.json({ success: true, message: "Customer deleted successfully" });
});

module.exports = {
  listCustomersController,
  getCustomerByIdController,
  createCustomerController,
  updateCustomerController,
  toggleCustomerStatusController,
  deleteCustomer,
};

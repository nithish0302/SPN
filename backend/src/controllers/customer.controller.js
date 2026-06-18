const customerService = require("../services/customer.service");
const asyncHandler = require("../utils/asyncHandler");

const listCustomers = asyncHandler(async (req, res) => {
  const customers = await customerService.listCustomers(req.validated.query);
  res.json({ success: true, data: customers });
});

const getCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById(req.params.id);
  res.json({ success: true, data: customer });
});

const createCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.createCustomer(
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: customer });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const customer = await customerService.updateCustomer(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: customer });
});

const setCustomerStatus = asyncHandler(async (req, res) => {
  const customer = await customerService.setCustomerStatus(
    req.params.id,
    req.validated.body.isActive,
    req.user._id
  );
  res.json({ success: true, data: customer });
});

const listCustomerRates = asyncHandler(async (req, res) => {
  const rates = await customerService.listCustomerRates(req.params.id);
  res.json({ success: true, data: rates });
});

const addCustomerRate = asyncHandler(async (req, res) => {
  const rate = await customerService.addCustomerRate(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: rate });
});

module.exports = {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  setCustomerStatus,
  listCustomerRates,
  addCustomerRate,
};

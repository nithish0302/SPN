const {
  listCustomerPayments,
  getCustomerPaymentById,
  createCustomerPayment,
  voidCustomerPayment,
} = require("../services/customer-payment.service");
const asyncHandler = require("../utils/asyncHandler");

const listCustomerPaymentsController = asyncHandler(async (req, res) => {
  const result = await listCustomerPayments(req.validated.query, {
    page: req.query.page ? parseInt(req.query.page, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit, 10) : 50,
  });
  res.json({ success: true, data: result });
});

const getCustomerPaymentByIdController = asyncHandler(async (req, res) => {
  const result = await getCustomerPaymentById(req.params.id);
  res.json({ success: true, data: result });
});

const createCustomerPaymentController = asyncHandler(async (req, res) => {
  const result = await createCustomerPayment(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const voidCustomerPaymentController = asyncHandler(async (req, res) => {
  const result = await voidCustomerPayment(req.params.id, req.validated.body.reason, req.user._id);
  res.json({ success: true, data: result });
});

module.exports = {
  listCustomerPaymentsController,
  getCustomerPaymentByIdController,
  createCustomerPaymentController,
  voidCustomerPaymentController,
};

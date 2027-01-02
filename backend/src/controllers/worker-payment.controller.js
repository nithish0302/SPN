const {
  listWorkerPayments,
  getWorkerPaymentById,
  createWorkerPayment,
  voidWorkerPayment,
} = require("../services/worker-payment.service");
const asyncHandler = require("../utils/asyncHandler");

const listWorkerPaymentsController = asyncHandler(async (req, res) => {
  const result = await listWorkerPayments(req.validated.query, {
    page: Math.max(1, parseInt(req.query.page, 10) || 1),
    limit: Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50)),
  });
  res.json({ success: true, data: result });
});

const getWorkerPaymentByIdController = asyncHandler(async (req, res) => {
  const result = await getWorkerPaymentById(req.params.id);
  res.json({ success: true, data: result });
});

const createWorkerPaymentController = asyncHandler(async (req, res) => {
  const result = await createWorkerPayment(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const voidWorkerPaymentController = asyncHandler(async (req, res) => {
  const result = await voidWorkerPayment(req.params.id, req.validated.body.reason, req.user._id);
  res.json({ success: true, data: result });
});

module.exports = {
  listWorkerPaymentsController,
  getWorkerPaymentByIdController,
  createWorkerPaymentController,
  voidWorkerPaymentController,
};

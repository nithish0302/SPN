const {
  listInvoices,
  exportInvoices,
  getNextInvoiceNumber,
  getInvoiceById,
  createInvoice,
  editInvoice,
  voidInvoice,
} = require("../services/invoice.service");
const asyncHandler = require("../utils/asyncHandler");

const getNextInvoiceNumberController = asyncHandler(async (req, res) => {
  const nextInvoiceNumber = await getNextInvoiceNumber(req.query.invoiceDate);
  res.json({ success: true, data: { nextInvoiceNumber } });
});

const listInvoicesController = asyncHandler(async (req, res) => {
  const result = await listInvoices(req.validated.query);
  res.json({ success: true, data: result });
});

const exportInvoicesController = asyncHandler(async (req, res) => {
  const result = await exportInvoices(req.validated.query);
  res.json({ success: true, data: result });
});

const getInvoiceByIdController = asyncHandler(async (req, res) => {
  const result = await getInvoiceById(req.params.id);
  res.json({ success: true, data: result });
});

const createInvoiceController = asyncHandler(async (req, res) => {
  const result = await createInvoice(req.validated.body, req.user._id, req.get("Idempotency-Key"));
  res.status(201).json({ success: true, data: result });
});

const voidInvoiceController = asyncHandler(async (req, res) => {
  const result = await voidInvoice(req.params.id, req.validated.body.reason, req.user._id, req.body.version);
  res.json({ success: true, data: result });
});

const editInvoiceController = asyncHandler(async (req, res) => {
  const result = await editInvoice(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: result });
});

module.exports = {
  getNextInvoiceNumberController,
  listInvoicesController,
  exportInvoicesController,
  getInvoiceByIdController,
  createInvoiceController,
  editInvoiceController,
  voidInvoiceController,
};

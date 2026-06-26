const {
  listInvoices,
  getInvoiceById,
  createInvoice,
  editInvoice,
  voidInvoice,
  getInvoicePdf,
  suggestNextInvoiceNumber,
} = require("../services/invoice.service");
const asyncHandler = require("../utils/asyncHandler");

const suggestNextInvoiceNumberController = asyncHandler(async (req, res) => {
  const date = req.query.date ? new Date(req.query.date) : new Date();
  const result = await suggestNextInvoiceNumber(date);
  res.json({ success: true, data: result });
});

const listInvoicesController = asyncHandler(async (req, res) => {
  const result = await listInvoices(req.validated.query, {
    page: req.query.page ? parseInt(req.query.page, 10) : 1,
    limit: req.query.limit ? parseInt(req.query.limit, 10) : 50,
  });
  res.json({ success: true, data: result });
});

const getInvoiceByIdController = asyncHandler(async (req, res) => {
  const result = await getInvoiceById(req.params.id);
  res.json({ success: true, data: result });
});

const createInvoiceController = asyncHandler(async (req, res) => {
  const result = await createInvoice(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const editInvoiceController = asyncHandler(async (req, res) => {
  const result = await editInvoice(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: result });
});

const voidInvoiceController = asyncHandler(async (req, res) => {
  const result = await voidInvoice(req.params.id, req.validated.body.reason, req.user._id);
  res.json({ success: true, data: result });
});

const getInvoicePdfController = asyncHandler(async (req, res) => {
  // We stream directly to res, no JSON wrapper
  await getInvoicePdf(req.params.id, res);
});

module.exports = {
  suggestNextInvoiceNumberController,
  listInvoicesController,
  getInvoiceByIdController,
  createInvoiceController,
  editInvoiceController,
  voidInvoiceController,
  getInvoicePdfController,
};

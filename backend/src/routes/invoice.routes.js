const express = require("express");
const {
  getNextInvoiceNumberController,
  listInvoicesController,
  exportInvoicesController,
  getInvoiceByIdController,
  createInvoiceController,
  editInvoiceController,
  voidInvoiceController,
} = require("../controllers/invoice.controller");
const {
  validateInvoiceQuery,
  validateExportInvoices,
  validateCreateInvoice,
  validateEditInvoice,
  validateVoidInvoice,
} = require("../validators/invoice.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/next-number", getNextInvoiceNumberController);
router.get("/export", validate(validateExportInvoices, "query"), exportInvoicesController);
router.get("/", validate(validateInvoiceQuery, "query"), listInvoicesController);
router.get("/:id", getInvoiceByIdController);
router.post("/", requireAdmin, validate(validateCreateInvoice, "body"), createInvoiceController);
router.put("/:id", requireAdmin, validate(validateEditInvoice, "body"), editInvoiceController);
router.post("/:id/void", requireAdmin, validate(validateVoidInvoice, "body"), voidInvoiceController);

module.exports = router;

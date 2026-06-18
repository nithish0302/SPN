const express = require("express");
const {
  suggestNextInvoiceNumberController,
  listInvoicesController,
  getInvoiceByIdController,
  createInvoiceController,
  editInvoiceController,
  voidInvoiceController,
  getInvoicePdfController,
} = require("../controllers/invoice.controller");
const {
  validateInvoiceQuery,
  validateCreateInvoice,
  validateEditInvoice,
  validateVoidInvoice,
} = require("../validators/invoice.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/next-number", suggestNextInvoiceNumberController);
router.get("/", validate(validateInvoiceQuery, "query"), listInvoicesController);
router.get("/:id", getInvoiceByIdController);
router.get("/:id/pdf", getInvoicePdfController);

router.post("/", validate(validateCreateInvoice, "body"), createInvoiceController);
router.patch("/:id", validate(validateEditInvoice, "body"), requireAdmin, editInvoiceController);
router.post("/:id/void", validate(validateVoidInvoice, "body"), requireAdmin, voidInvoiceController);

module.exports = router;

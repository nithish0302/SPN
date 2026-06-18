const express = require("express");
const {
  listCustomerPaymentsController,
  getCustomerPaymentByIdController,
  createCustomerPaymentController,
  voidCustomerPaymentController,
} = require("../controllers/customer-payment.controller");
const {
  validateCustomerPaymentQuery,
  validateCreateCustomerPayment,
  validateVoidCustomerPayment,
} = require("../validators/customer-payment.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/", validate(validateCustomerPaymentQuery, "query"), listCustomerPaymentsController);
router.get("/:id", getCustomerPaymentByIdController);

router.post("/", validate(validateCreateCustomerPayment, "body"), createCustomerPaymentController);
router.post("/:id/void", validate(validateVoidCustomerPayment, "body"), requireAdmin, voidCustomerPaymentController);

module.exports = router;

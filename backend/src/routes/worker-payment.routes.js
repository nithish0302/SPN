const express = require("express");
const {
  listWorkerPaymentsController,
  getWorkerPaymentByIdController,
  createWorkerPaymentController,
  voidWorkerPaymentController,
} = require("../controllers/worker-payment.controller");
const {
  validateWorkerPaymentQuery,
  validateCreateWorkerPayment,
  validateVoidWorkerPayment,
} = require("../validators/worker-payment.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/", validate(validateWorkerPaymentQuery, "query"), listWorkerPaymentsController);
router.get("/:id", getWorkerPaymentByIdController);

router.post("/", validate(validateCreateWorkerPayment, "body"), createWorkerPaymentController);
router.post("/:id/void", validate(validateVoidWorkerPayment, "body"), requireAdmin, voidWorkerPaymentController);

module.exports = router;

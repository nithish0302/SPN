const express = require("express");
const customerController = require("../controllers/customer.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateCustomer,
  validateUpdateCustomer,
  validateCustomerQuery,
  validateCreateCustomerRate,
  validateStatusToggle,
} = require("../validators/customer.validator");

const router = express.Router();

router.get(
  "/",
  validate(validateCustomerQuery, "query"),
  customerController.listCustomers
);

router.get("/:id", customerController.getCustomer);

router.post(
  "/",
  requireUser,
  requireAdmin,
  validate(validateCreateCustomer, "body"),
  customerController.createCustomer
);

router.patch(
  "/:id",
  requireUser,
  requireAdmin,
  validate(validateUpdateCustomer, "body"),
  customerController.updateCustomer
);

router.patch(
  "/:id/status",
  requireUser,
  requireAdmin,
  validate(validateStatusToggle, "body"),
  customerController.setCustomerStatus
);

router.get("/:id/rates", customerController.listCustomerRates);

router.post(
  "/:id/rates",
  requireUser,
  requireAdmin,
  validate(validateCreateCustomerRate, "body"),
  customerController.addCustomerRate
);

module.exports = router;

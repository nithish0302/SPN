const express = require("express");
const {
  listCustomersController,
  getCustomerByIdController,
  createCustomerController,
  updateCustomerController,
  toggleCustomerStatusController,
  deleteCustomer,
} = require("../controllers/customer.controller");
const {
  validateCustomerQuery,
  validateCreateCustomer,
  validateUpdateCustomer,
  validateStatusToggle,
} = require("../validators/customer.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/", validate(validateCustomerQuery, "query"), listCustomersController);
router.get("/:id", getCustomerByIdController);
router.post("/", requireAdmin, validate(validateCreateCustomer, "body"), createCustomerController);
router.patch("/:id", requireAdmin, validate(validateUpdateCustomer, "body"), updateCustomerController);
router.put("/:id/rate", requireAdmin, require("../utils/asyncHandler")(async (req,res) => {
  const rates = await require("../services/customer.service").updateRate(req.params.id, req.body, req.user._id);
  res.json({ success: true, data: rates });
}));
router.put("/:id", requireAdmin, validate(validateUpdateCustomer, "body"), updateCustomerController);
router.patch("/:id/status", requireAdmin, validate(validateStatusToggle, "body"), toggleCustomerStatusController);
router.delete("/:id", requireAdmin, deleteCustomer);

module.exports = router;

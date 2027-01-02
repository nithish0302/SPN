const express = require("express");
const towelTypeController = require("../controllers/towelType.controller");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateTowelType,
  validateUpdateTowelType,
  validateTowelTypeQuery,
  validateStatusToggle,
} = require("../validators/towelType.validator");

const router = express.Router();
router.use(require("../middleware/requireUser"));

router.get(
  "/",
  validate(validateTowelTypeQuery, "query"),
  towelTypeController.listTowelTypes
);

router.get(
  "/:id",
  towelTypeController.getTowelTypeById
);

router.post(
  "/",
  validate(validateCreateTowelType, "body"),
  towelTypeController.createTowelType
);

router.patch(
  "/:id",
  validate(validateUpdateTowelType, "body"),
  towelTypeController.updateTowelType
);

router.patch(
  "/:id/status",
  validate(validateStatusToggle, "body"),
  towelTypeController.setTowelTypeStatus
);

router.delete(
  "/:id",
  requireAdmin,
  towelTypeController.deleteTowelType
);

module.exports = router;

const express = require("express");
const towelTypeController = require("../controllers/towelType.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateTowelType,
  validateUpdateTowelType,
  validateTowelTypeQuery,
  validateStatusToggle,
} = require("../validators/towelType.validator");

const router = express.Router();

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
  requireUser,
  validate(validateCreateTowelType, "body"),
  towelTypeController.createTowelType
);

router.patch(
  "/:id",
  requireUser,
  validate(validateUpdateTowelType, "body"),
  towelTypeController.updateTowelType
);

router.patch(
  "/:id/status",
  requireUser,
  validate(validateStatusToggle, "body"),
  towelTypeController.setTowelTypeStatus
);

router.delete(
  "/:id",
  requireUser,
  requireAdmin,
  towelTypeController.deleteTowelType
);

module.exports = router;

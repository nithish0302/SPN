const express = require("express");
const colorController = require("../controllers/color.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateColor,
  validateUpdateColor,
  validateColorQuery,
} = require("../validators/color.validator");

const router = express.Router();

router.get(
  "/",
  validate(validateColorQuery, "query"),
  colorController.listColors
);

router.get("/:id", colorController.getColor);

router.post(
  "/",
  requireUser,
  validate(validateCreateColor, "body"),
  colorController.createColor
);

router.patch(
  "/:id",
  requireUser,
  validate(validateUpdateColor, "body"),
  colorController.updateColor
);

router.patch(
  "/:id/status",
  requireUser,
  validate(
    (body) => {
      if (body.isActive === undefined) {
        return { valid: false, errors: ["isActive is required"] };
      }
      return { valid: true, value: { isActive: Boolean(body.isActive) } };
    },
    "body"
  ),
  colorController.setColorStatus
);

router.delete("/:id", requireUser, requireAdmin, colorController.deleteColor);

module.exports = router;

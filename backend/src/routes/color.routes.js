const express = require("express");
const colorController = require("../controllers/color.controller");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateColor,
  validateUpdateColor,
  validateColorQuery,
} = require("../validators/color.validator");

const router = express.Router();
router.use(require("../middleware/requireUser"));

router.get(
  "/",
  validate(validateColorQuery, "query"),
  colorController.listColors
);

router.get("/:id", colorController.getColor);

router.post(
  "/",
  validate(validateCreateColor, "body"),
  colorController.createColor
);

router.patch(
  "/:id",
  validate(validateUpdateColor, "body"),
  colorController.updateColor
);

router.patch(
  "/:id/status",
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

router.delete("/:id", requireAdmin, colorController.deleteColor);

module.exports = router;

const express = require("express");
const coneController = require("../controllers/cone.controller");
const validate = require("../validators/validate");
const { validateConeReceipt, validateConeIssue, validateReturnForWarp, validateAddForWarp } = require("../validators/cone.validator");

const router = express.Router();
router.use(require("../middleware/requireUser"));

router.get("/", coneController.getConeStocks);
router.get("/issued-for-warp/:warpId", coneController.getConeIssuedForWarp);

router.post(
  "/return-for-warp",
  validate(validateReturnForWarp, "body"),
  coneController.returnForWarp
);

router.post(
  "/add-for-warp",
  validate(validateAddForWarp, "body"),
  coneController.addForWarp
);

router.get("/:colorId", coneController.getConeStockByColorId);

router.post(
  "/:colorId/receipt",
  validate(validateConeReceipt, "body"),
  coneController.recordReceipt
);

router.post(
  "/:colorId/issue",
  validate(validateConeIssue, "body"),
  coneController.recordIssue
);

module.exports = router;

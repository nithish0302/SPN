const express = require("express");
const warpController = require("../controllers/warp.controller");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateWarp,
  validateUpdateWarp,
  validateAssignWarp,
  validateTransferWarp,
  validateCompleteWarp,
  validateWarpQuery,
} = require("../validators/warp.validator");

const router = express.Router();
router.use(require("../middleware/requireUser"));

router.get(
  "/",
  validate(validateWarpQuery, "query"),
  warpController.listWarps
);

router.get("/:id", warpController.getWarp);

router.post(
  "/",
  validate(validateCreateWarp, "body"),
  warpController.createWarp
);

router.patch(
  "/:id",
  validate(validateUpdateWarp, "body"),
  warpController.updateWarp
);

router.post(
  "/:id/assign",
  validate(validateAssignWarp, "body"),
  warpController.assignWarp
);

router.post(
  "/:id/transfer",
  validate(validateTransferWarp, "body"),
  warpController.transferWarp
);

router.post(
  "/:id/complete",
  validate(validateCompleteWarp, "body"),
  warpController.completeWarp
);

module.exports = router;

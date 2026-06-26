const express = require("express");
const warpController = require("../controllers/warp.controller");
const requireUser = require("../middleware/requireUser");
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

router.get(
  "/",
  validate(validateWarpQuery, "query"),
  warpController.listWarps
);

router.get("/:id", warpController.getWarp);

router.post(
  "/",
  requireUser,
  validate(validateCreateWarp, "body"),
  warpController.createWarp
);

router.patch(
  "/:id",
  requireUser,
  validate(validateUpdateWarp, "body"),
  warpController.updateWarp
);

router.post(
  "/:id/assign",
  requireUser,
  validate(validateAssignWarp, "body"),
  warpController.assignWarp
);

router.post(
  "/:id/transfer",
  requireUser,
  validate(validateTransferWarp, "body"),
  warpController.transferWarp
);

router.post(
  "/:id/complete",
  requireUser,
  validate(validateCompleteWarp, "body"),
  warpController.completeWarp
);

module.exports = router;

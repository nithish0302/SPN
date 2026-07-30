const express = require("express");
const {
  getProductionEntryByIdController,
  listProductionEntriesController,
  recordProductionController,
  editProductionController,
  voidProductionController,
  getProductionByDateController,
} = require("../controllers/production.controller");
const {
  validateRecordProduction,
  validateEditProduction,
  validateVoidProduction,
  validateProductionQuery,
} = require("../validators/production.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/", validate(validateProductionQuery, "query"), listProductionEntriesController);

router.get("/production-by-date", getProductionByDateController);

router.get("/:id", getProductionEntryByIdController);

router.post("/", validate(validateRecordProduction, "body"), recordProductionController);

router.patch("/:id", validate(validateEditProduction, "body"), requireAdmin, editProductionController);

router.post("/:id/void", validate(validateVoidProduction, "body"), requireAdmin, voidProductionController);

module.exports = router;

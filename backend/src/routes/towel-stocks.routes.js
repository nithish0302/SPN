const express = require("express");
const {
  listTowelStocksController,
  getTowelStockByIdController,
  getTowelStockMovementsController,
} = require("../controllers/towel-stocks.controller");
const {
  validateTowelStockQuery,
  validateMovementQuery,
} = require("../validators/towel-stocks.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

router.use(requireUser);

router.get("/", validate(validateTowelStockQuery, "query"), listTowelStocksController);
router.get("/:id", getTowelStockByIdController);
router.get("/:id/movements", validate(validateMovementQuery, "query"), getTowelStockMovementsController);

module.exports = router;

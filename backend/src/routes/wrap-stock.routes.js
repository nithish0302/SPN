const express = require("express");
const {
  listWrapStocksController,
  getWrapStockSummaryController,
  createWrapStockController,
  deleteWrapStockController,
} = require("../controllers/wrap-stock.controller");
const {
  validateCreateWrapStock,
  validateWrapStockQuery,
} = require("../validators/wrap-stock.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

router.use(requireUser);

// GET /api/wrap-stocks/summary — 3-level grouped summary (must be before /:id)
router.get("/summary", getWrapStockSummaryController);

// GET /api/wrap-stocks — list with optional filters
router.get("/", validate(validateWrapStockQuery, "query"), listWrapStocksController);

// POST /api/wrap-stocks — create new wrap stock entry
router.post("/", validate(validateCreateWrapStock, "body"), createWrapStockController);

// DELETE /api/wrap-stocks/:id — delete available wrap
router.delete("/:id", deleteWrapStockController);

module.exports = router;

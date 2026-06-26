const wrapStockService = require("../services/wrap-stock.service");
const asyncHandler = require("../utils/asyncHandler");

const listWrapStocksController = asyncHandler(async (req, res) => {
  const result = await wrapStockService.listWrapStocks(req.validated.query);
  res.json({ success: true, data: result });
});

const getWrapStockSummaryController = asyncHandler(async (req, res) => {
  const result = await wrapStockService.getWrapStockSummary();
  res.json({ success: true, data: result });
});

const createWrapStockController = asyncHandler(async (req, res) => {
  const result = await wrapStockService.createWrapStock(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const deleteWrapStockController = asyncHandler(async (req, res) => {
  await wrapStockService.deleteWrapStock(req.params.id);
  res.json({ success: true });
});

module.exports = {
  listWrapStocksController,
  getWrapStockSummaryController,
  createWrapStockController,
  deleteWrapStockController,
};

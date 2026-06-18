const {
  listTowelStocks,
  getTowelStockById,
  getTowelStockMovements,
} = require("../services/towel-stocks.service");
const asyncHandler = require("../utils/asyncHandler");

const listTowelStocksController = asyncHandler(async (req, res) => {
  const result = await listTowelStocks(req.validQuery);
  res.json({ success: true, data: result });
});

const getTowelStockByIdController = asyncHandler(async (req, res) => {
  const result = await getTowelStockById(req.params.id);
  res.json({ success: true, data: result });
});

const getTowelStockMovementsController = asyncHandler(async (req, res) => {
  const result = await getTowelStockMovements(req.params.id, req.validQuery);
  res.json({ success: true, data: result });
});

module.exports = {
  listTowelStocksController,
  getTowelStockByIdController,
  getTowelStockMovementsController,
};

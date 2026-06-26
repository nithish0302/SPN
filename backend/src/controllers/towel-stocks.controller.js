const {
  listTowelStocks,
  getTowelStockById,
  getTowelStockMovements,
  createManualTowelStock,
} = require("../services/towel-stocks.service");
const asyncHandler = require("../utils/asyncHandler");

const listTowelStocksController = asyncHandler(async (req, res) => {
  const result = await listTowelStocks(req.validated.query);
  res.json({ success: true, data: result });
});

const getTowelStockByIdController = asyncHandler(async (req, res) => {
  const result = await getTowelStockById(req.params.id);
  res.json({ success: true, data: result });
});

const getTowelStockMovementsController = asyncHandler(async (req, res) => {
  const result = await getTowelStockMovements(req.params.id, req.validated.query);
  res.json({ success: true, data: result });
});

const createManualTowelStockController = asyncHandler(async (req, res) => {
  const result = await createManualTowelStock(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

module.exports = {
  listTowelStocksController,
  getTowelStockByIdController,
  getTowelStockMovementsController,
  createManualTowelStockController,
};

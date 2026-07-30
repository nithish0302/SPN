const {
  getProductionEntryById,
  listProductionEntries,
  recordProduction,
  editProduction,
  voidProduction,
  getProductionByDate,
} = require("../services/production.service");
const asyncHandler = require("../utils/asyncHandler");

const getProductionEntryByIdController = asyncHandler(async (req, res) => {
  const result = await getProductionEntryById(req.params.id);
  res.json({ success: true, data: result });
});

const listProductionEntriesController = asyncHandler(async (req, res) => {
  const result = await listProductionEntries(req.validated.query);
  res.json({ success: true, data: result });
});

const recordProductionController = asyncHandler(async (req, res) => {
  const result = await recordProduction(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const getProductionByDateController = asyncHandler(async (req, res) => {
  if (!req.query.date) {
    return res.status(400).json({ success: false, message: "date query parameter is required" });
  }
  const result = await getProductionByDate(req.query.date);
  res.json({ success: true, data: result });
});

const editProductionController = asyncHandler(async (req, res) => {
  const result = await editProduction(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: result });
});

const voidProductionController = asyncHandler(async (req, res) => {
  const result = await voidProduction(req.params.id, req.validated.body.reason, req.user._id);
  res.json({ success: true, data: result });
});

module.exports = {
  getProductionEntryByIdController,
  listProductionEntriesController,
  recordProductionController,
  editProductionController,
  voidProductionController,
  getProductionByDateController,
};

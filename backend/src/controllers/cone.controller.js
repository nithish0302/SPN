const coneService = require("../services/cone.service");
const asyncHandler = require("../utils/asyncHandler");

const getConeStocks = asyncHandler(async (req, res) => {
  const stocks = await coneService.getConeStocks();
  res.json({ success: true, data: stocks });
});

const getConeStockByColorId = asyncHandler(async (req, res) => {
  const { colorId } = req.params;
  const stock = await coneService.getConeStockByColorId(colorId);
  res.json({ success: true, data: stock });
});

const recordReceipt = asyncHandler(async (req, res) => {
  const stock = await coneService.recordReceipt(
    { ...req.validated.body, colorId: req.params.colorId },
    req.user._id
  );
  res.status(201).json({ success: true, data: stock });
});

const recordIssue = asyncHandler(async (req, res) => {
  const stock = await coneService.recordIssue(
    { ...req.validated.body, colorId: req.params.colorId },
    req.user._id
  );
  res.status(201).json({ success: true, data: stock });
});

const getConeIssuedForWarp = asyncHandler(async (req, res) => {
  const { warpId } = req.params;
  const data = await coneService.getConeIssuedForWarp(warpId);
  res.json({ success: true, data });
});

const returnForWarp = asyncHandler(async (req, res) => {
  const stock = await coneService.returnConeForWarp(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: stock });
});

const addForWarp = asyncHandler(async (req, res) => {
  const stock = await coneService.addConeForWarp(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: stock });
});

module.exports = {
  getConeStocks,
  getConeStockByColorId,
  recordReceipt,
  recordIssue,
  getConeIssuedForWarp,
  returnForWarp,
  addForWarp,
};

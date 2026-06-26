const colorService = require("../services/color.service");
const asyncHandler = require("../utils/asyncHandler");

const listColors = asyncHandler(async (req, res) => {
  const colors = await colorService.listColors(req.validated.query);
  res.json({ success: true, data: colors });
});

const getColor = asyncHandler(async (req, res) => {
  const color = await colorService.getColorById(req.params.id);
  res.json({ success: true, data: color });
});

const createColor = asyncHandler(async (req, res) => {
  const color = await colorService.createColor(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: color });
});

const updateColor = asyncHandler(async (req, res) => {
  const color = await colorService.updateColor(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: color });
});

const setColorStatus = asyncHandler(async (req, res) => {
  const color = await colorService.setColorStatus(
    req.params.id,
    req.validated.body.isActive,
    req.user._id
  );
  res.json({ success: true, data: color });
});

const deleteColor = asyncHandler(async (req, res) => {
  await colorService.deleteColor(req.params.id);
  res.json({ success: true, message: "Color deleted" });
});

module.exports = {
  listColors,
  getColor,
  createColor,
  updateColor,
  setColorStatus,
  deleteColor,
};

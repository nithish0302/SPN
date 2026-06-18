const towelTypeService = require("../services/towelType.service");
const asyncHandler = require("../utils/asyncHandler");

const listTowelTypes = asyncHandler(async (req, res) => {
  const towelTypes = await towelTypeService.listTowelTypes(req.validated.query);
  res.json({ success: true, data: towelTypes });
});

const createTowelType = asyncHandler(async (req, res) => {
  const towelType = await towelTypeService.createTowelType(
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: towelType });
});

const updateTowelType = asyncHandler(async (req, res) => {
  const towelType = await towelTypeService.updateTowelType(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: towelType });
});

const setTowelTypeStatus = asyncHandler(async (req, res) => {
  const towelType = await towelTypeService.setTowelTypeStatus(
    req.params.id,
    req.validated.body.isActive,
    req.user._id
  );
  res.json({ success: true, data: towelType });
});

module.exports = {
  listTowelTypes,
  createTowelType,
  updateTowelType,
  setTowelTypeStatus,
};

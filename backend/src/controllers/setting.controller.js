const settingService = require("../services/setting.service");
const asyncHandler = require("../utils/asyncHandler");

const listSettings = asyncHandler(async (req, res) => {
  const settings = await settingService.listSettings();
  res.json({ success: true, data: settings });
});

const getActiveSetting = asyncHandler(async (req, res) => {
  const setting = await settingService.getActiveSetting();
  res.json({ success: true, data: setting });
});

const getSetting = asyncHandler(async (req, res) => {
  const setting = await settingService.getSettingById(req.params.id);
  res.json({ success: true, data: setting });
});

const createSetting = asyncHandler(async (req, res) => {
  const setting = await settingService.createSetting(
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: setting });
});

const updateSetting = asyncHandler(async (req, res) => {
  const setting = await settingService.updateSetting(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: setting });
});

const activateSetting = asyncHandler(async (req, res) => {
  const setting = await settingService.activateSetting(
    req.params.id,
    req.user._id
  );
  res.json({ success: true, data: setting });
});

module.exports = {
  listSettings,
  getActiveSetting,
  getSetting,
  createSetting,
  updateSetting,
  activateSetting,
};

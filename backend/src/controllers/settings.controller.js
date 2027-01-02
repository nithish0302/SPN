const settingsService = require("../services/settings.service");

const getSettingsController = async (req, res, next) => {
  try {
    const settings = await settingsService.getSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
};

const updateSettingsController = async (req, res, next) => {
  try {
    const settings = await settingsService.updateSettings(req.body, req.user?._id);
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSettingsController,
  updateSettingsController,
};

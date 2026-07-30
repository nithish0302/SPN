const settingsService = require("../services/settings.service");

const getSettingsController = async (req, res) => {
  try {
    const settings = await settingsService.getSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const updateSettingsController = async (req, res) => {
  try {
    const settings = await settingsService.updateSettings(req.body, req.user?._id);
    res.json({ success: true, data: settings });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getSettingsController,
  updateSettingsController,
};

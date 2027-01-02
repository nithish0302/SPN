const CompanySettings = require("../models/CompanySettings");

const getSettings = async () => {
  const settings = await CompanySettings.findOne();
  return settings || new CompanySettings();
};

const updateSettings = async (data, userId) => {
  const settings = await CompanySettings.findOneAndUpdate(
    {}, // match the only document or match any
    { ...data, updatedBy: userId },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return settings;
};

module.exports = {
  getSettings,
  updateSettings,
};

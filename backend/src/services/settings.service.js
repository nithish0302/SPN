const CompanySettings = require("../models/CompanySettings");

const getSettings = async () => {
  let settings = await CompanySettings.findOne();
  if (!settings) {
    settings = await CompanySettings.create({});
  }
  return settings;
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

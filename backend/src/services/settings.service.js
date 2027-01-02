const CompanySettings = require("../models/CompanySettings");
const AppError = require("../utils/AppError");

async function existing(session) {
  const rows = await CompanySettings.find().limit(2).session(session || null);
  if (rows.length > 1) throw new AppError("Multiple company records. Review before continuing.", 409);
  return rows[0];
}

const getSettings = async session => (await existing(session)) || new CompanySettings();

async function updateSettings(data, userId) {
  const current = await existing();
  if (data.version !== undefined && (current?.updatedAt?.toISOString() ?? null) !== data.version) {
    throw new AppError("Company settings changed. Reload before editing.", 409);
  }
  const fields = { updatedBy: userId };
  for (const [field, path] of Object.entries(CompanySettings.schema.paths)) {
    if (path.instance !== "String" || !Object.hasOwn(data, field)) continue;
    if (typeof data[field] !== "string") throw new AppError("Invalid company field", 400);
    fields[field] = data[field].trim();
  }
  if (!current) {
    // Concurrent first saves contend for the same primary key.
    return CompanySettings.create({ ...fields, _id: "000000000000000000000001", createdBy: userId });
  }
  const result = await CompanySettings.findOneAndUpdate(
    { _id: current._id, updatedAt: current.updatedAt }, { $set: fields }, { new: true, runValidators: true }
  );
  if (!result) throw new AppError("Settings changed. Reload before saving.", 409);
  return result;
}

module.exports = { getSettings, updateSettings };

const mongoose = require("mongoose");
const { Setting } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const listSettings = async () => {
  return Setting.find()
    .sort({ isActive: -1, updatedAt: -1 })
    .populate(populateAudit);
};

const getActiveSetting = async () => {
  const setting = await Setting.findOne({ isActive: true }).populate(
    populateAudit,
  );
  if (!setting) throw new AppError("No active company settings found", 404);
  return setting;
};

const getSettingById = async (id) => {
  const setting = await Setting.findById(
    toObjectId(id, "settings id"),
  ).populate(populateAudit);
  if (!setting) throw new AppError("Settings not found", 404);
  return setting;
};

const createSetting = async (data, userId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    if (data.isActive !== false) {
      await Setting.updateMany(
        { isActive: true },
        { $set: { isActive: false, updatedBy: userId } },
        { session },
      );
      data.isActive = true;
    }

    const [setting] = await Setting.create(
      [
        {
          ...data,
          createdBy: userId,
          updatedBy: userId,
        },
      ],
      { session },
    );

    await session.commitTransaction();

    const createdSetting = await Setting.findById(setting._id).populate(
      populateAudit,
    );

    return createdSetting;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const updateSetting = async (id, data, userId) => {
  const setting = await getSettingById(id);

  const fields = [
    "companyName",
    "address",
    "phone",
    "gstNumber",
    "logo",
    "bankDetails",
  ];

  for (const field of fields) {
    if (data[field] !== undefined) {
      if (field === "bankDetails") {
        const existing =
          typeof setting.bankDetails?.toObject === "function"
            ? setting.bankDetails.toObject()
            : setting.bankDetails || {};
        setting.bankDetails = { ...existing, ...data.bankDetails };
      } else {
        setting[field] = data[field];
      }
    }
  }

  if (data.isActive !== undefined) {
    setting.isActive = data.isActive;
  }

  setting.updatedBy = userId;
  await setting.save();
  return setting.populate(populateAudit);
};

const activateSetting = async (id, userId) => {
  const settingId = toObjectId(id, "settings id");
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const setting = await Setting.findById(settingId).session(session);
    if (!setting) throw new AppError("Settings not found", 404);

    await Setting.updateMany(
      { _id: { $ne: settingId }, isActive: true },
      { $set: { isActive: false, updatedBy: userId } },
      { session },
    );

    setting.isActive = true;
    setting.updatedBy = userId;
    await setting.save({ session });

    await session.commitTransaction();
    return getSettingById(settingId);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  listSettings,
  getActiveSetting,
  getSettingById,
  createSetting,
  updateSetting,
  activateSetting,
};

const { Color, Warp, WrapStock } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const listColors = async (filters = {}) => {
  const query = {};

  if (filters.colorType) query.colorType = filters.colorType;
  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.search) {
    query.name = { $regex: filters.search, $options: "i" };
  }

  return Color.find(query).sort({ colorType: 1, name: 1 }).populate(populateAudit);
};

const getColorById = async (id) => {
  const color = await Color.findById(toObjectId(id, "color id")).populate(
    populateAudit
  );
  if (!color) throw new AppError("Color not found", 404);
  return color;
};

const createColor = async (data, userId) => {
  try {
    const color = await Color.create({
      ...data,
      createdBy: userId,
      updatedBy: userId,
    });
    return color.populate(populateAudit);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(
        "A color with this name already exists for the selected type",
        409
      );
    }
    throw error;
  }
};

const updateColor = async (id, data, userId) => {
  const color = await getColorById(id);

  if (data.name !== undefined) color.name = data.name;
  if (data.isActive !== undefined) color.isActive = data.isActive;
  if (data.colorSubType !== undefined) color.colorSubType = data.colorSubType;
  color.updatedBy = userId;

  try {
    await color.save();
    return color.populate(populateAudit);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(
        "A color with this name already exists for the selected type",
        409
      );
    }
    throw error;
  }
};

const setColorStatus = async (id, isActive, userId) => {
  return updateColor(id, { isActive }, userId);
};

const deleteColor = async (id) => {
  const color = await getColorById(id);

  const [warpCount, wrapCount] = await Promise.all([
    Warp.countDocuments({ colorId: color._id }),
    WrapStock.countDocuments({ colorId: color._id }),
  ]);

  if (warpCount > 0 || wrapCount > 0 || await require("../models").TowelStock.exists({ colorId: color._id })) {
    throw new AppError("Cannot delete color in use.", 400);
  }

  await Color.deleteOne({ _id: color._id });
};

module.exports = {
  listColors,
  getColorById,
  createColor,
  updateColor,
  setColorStatus,
  deleteColor,
};

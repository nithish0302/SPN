const { TowelType, Warp } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");
const { inferRequiresWarpNumberForName } = require("../utils/towelTypeRules");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const listTowelTypes = async (filters = {}) => {
  const query = {};

  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.requiresWarpNumber !== undefined) {
    query.requiresWarpNumber = filters.requiresWarpNumber;
  }
  if (filters.search) {
    query.name = { $regex: filters.search, $options: "i" };
  }

  return TowelType.find(query).sort({ name: 1 }).populate(populateAudit);
};

const getTowelTypeById = async (id) => {
  const towelType = await TowelType.findById(
    toObjectId(id, "towel type id")
  ).populate(populateAudit);

  if (!towelType) throw new AppError("Towel type not found", 404);
  return towelType;
};

const createTowelType = async (data, userId) => {
  try {
    const towelType = await TowelType.create({
      name: data.name,
      requiresWarpNumber: inferRequiresWarpNumberForName(
        data.name,
        data.requiresWarpNumber
      ),
      isActive: data.isActive ?? true,
      usesTwoConColors: data.usesTwoConColors ?? false,
      coneColorGramsPerTowel: data.coneColorGramsPerTowel ?? null,
      secondaryConeColorName: data.secondaryConeColorName ?? null,
      secondaryConeGramsPerTowel: data.secondaryConeGramsPerTowel ?? null,
      meterPerTowel: data.meterPerTowel ?? null,
      createdBy: userId,
      updatedBy: userId,
    });
    return towelType.populate(populateAudit);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("A towel type with this name already exists", 409);
    }
    throw error;
  }
};

const updateTowelType = async (id, data, userId) => {
  const towelType = await getTowelTypeById(id);

  if (data.name !== undefined) towelType.name = data.name;
  if (data.requiresWarpNumber !== undefined || data.name !== undefined) {
    towelType.requiresWarpNumber = inferRequiresWarpNumberForName(
      towelType.name,
      data.requiresWarpNumber
    );
  }
  if (data.usesTwoConColors !== undefined) towelType.usesTwoConColors = data.usesTwoConColors;
  if (data.coneColorGramsPerTowel !== undefined) towelType.coneColorGramsPerTowel = data.coneColorGramsPerTowel;
  if (data.secondaryConeColorName !== undefined) towelType.secondaryConeColorName = data.secondaryConeColorName;
  if (data.secondaryConeGramsPerTowel !== undefined) towelType.secondaryConeGramsPerTowel = data.secondaryConeGramsPerTowel;
  if (data.meterPerTowel !== undefined) towelType.meterPerTowel = data.meterPerTowel;
  towelType.updatedBy = userId;

  try {
    await towelType.save();
    return towelType.populate(populateAudit);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("A towel type with this name already exists", 409);
    }
    throw error;
  }
};

const setTowelTypeStatus = async (id, isActive, userId) => {
  const towelType = await getTowelTypeById(id);
  towelType.isActive = isActive;
  towelType.updatedBy = userId;
  await towelType.save();
  return towelType.populate(populateAudit);
};

const deleteTowelType = async (id) => {
  const towelType = await getTowelTypeById(id);

  const warpCount = await Warp.countDocuments({ 
    towelTypeId: towelType._id,
    status: 'active'
  });
  if (warpCount > 0) {
    throw new AppError("Cannot delete towel type with active assignments. Complete all assignments first.", 400);
  }

  const { Invoice, TowelStock, WorkerRate, WrapStock } = require("../models");
  const ref = { towelTypeId: towelType._id };
  if (await Warp.exists(ref) || await TowelStock.exists(ref) || await WorkerRate.exists(ref) ||
      await WrapStock.exists(ref) || await Invoice.exists({ "items.towelTypeId": towelType._id })) {
    throw new AppError("Deactivate towel types with existing history instead of deleting them", 409);
  }
  await TowelType.deleteOne({ _id: towelType._id });
};

module.exports = {
  listTowelTypes,
  getTowelTypeById,
  createTowelType,
  updateTowelType,
  setTowelTypeStatus,
  deleteTowelType,
};

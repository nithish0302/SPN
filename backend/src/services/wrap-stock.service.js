const mongoose = require("mongoose");
const { WrapStock, TowelType, Color } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const wrapStockPopulate = [
  { path: "towelTypeId", select: "name isActive requiresWarpNumber" },
  { path: "colorId", select: "name colorType colorSubType isActive" },
];

/**
 * List wrap stocks with optional filters.
 */
const listWrapStocks = async (filters = {}) => {
  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.towelTypeId) query.towelTypeId = toObjectId(filters.towelTypeId, "towelTypeId");
  if (filters.colorId) query.colorId = toObjectId(filters.colorId, "colorId");

  return WrapStock.find(query)
    .sort({ createdAt: -1 })
    .populate(wrapStockPopulate);
};

/**
 * Aggregated summary grouped by towelType → color → wraps (available only).
 */
const getWrapStockSummary = async () => {
  const docs = await WrapStock.find({ status: "available" })
    .sort({ towelTypeName: 1, colorName: 1, createdAt: -1 })
    .lean();

  const typeMap = new Map();

  for (const doc of docs) {
    const ttKey = doc.towelTypeId.toString();
    if (!typeMap.has(ttKey)) {
      typeMap.set(ttKey, {
        towelTypeId: doc.towelTypeId,
        towelTypeName: doc.towelTypeName,
        totalAvailable: 0,
        colors: new Map(),
      });
    }
    const typeEntry = typeMap.get(ttKey);
    typeEntry.totalAvailable += 1;

    const colorKey = doc.colorId.toString();
    if (!typeEntry.colors.has(colorKey)) {
      typeEntry.colors.set(colorKey, {
        colorId: doc.colorId,
        colorName: doc.colorName,
        totalAvailable: 0,
        wraps: [],
      });
    }
    const colorEntry = typeEntry.colors.get(colorKey);
    colorEntry.totalAvailable += 1;
    colorEntry.wraps.push({
      _id: doc._id,
      beamNumber: doc.beamNumber,
      meter: doc.meter,
      weight: doc.weight,
      status: doc.status,
      notes: doc.notes,
      createdAt: doc.createdAt,
    });
  }

  return Array.from(typeMap.values()).map((t) => ({
    ...t,
    colors: Array.from(t.colors.values()),
  }));
};

/**
 * Create a new wrap stock entry.
 */
const createWrapStock = async (data, userId) => {
  const [towelType, color] = await Promise.all([
    TowelType.findOne({ _id: toObjectId(data.towelTypeId, "towelTypeId"), isActive: true }),
    Color.findOne({ _id: toObjectId(data.colorId, "colorId"), colorType: "warp" }),
  ]);

  if (!towelType) throw new AppError("Towel type not found or inactive", 400);
  if (!color) throw new AppError("Color not found or is not a warp color", 400);

  if (towelType.requiresWarpNumber && !data.beamNumber) {
    throw new AppError("Beam number is required for this towel type", 400);
  }

  const wrapStock = await WrapStock.create({
    towelTypeId: towelType._id,
    towelTypeName: towelType.name,
    colorId: color._id,
    colorName: color.name,
    beamNumber: data.beamNumber || null,
    meter: data.meter,
    weight: data.weight,
    notes: data.notes ?? "",
    status: "available",
    createdBy: userId,
    updatedBy: userId,
  });

  return WrapStock.findById(wrapStock._id).populate(wrapStockPopulate);
};

/**
 * Delete a wrap stock entry (only if status='available').
 */
const deleteWrapStock = async (id) => {
  const stock = await WrapStock.findById(toObjectId(id, "wrap stock id"));
  if (!stock) throw new AppError("Wrap stock not found", 404);
  if (stock.status !== "available") {
    throw new AppError(`Cannot delete a wrap that is ${stock.status}`, 400);
  }
  const deleted = await WrapStock.deleteOne({ _id: stock._id, status: "available" });
  if (!deleted.deletedCount) throw new AppError("Wrap availability changed", 409);
};

module.exports = {
  listWrapStocks,
  getWrapStockSummary,
  createWrapStock,
  deleteWrapStock,
};

const mongoose = require("mongoose");
const { TowelStock } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const listTowelStocks = async (filters = {}) => {
  const query = {};

  if (filters.towelTypeId) {
    query.towelTypeId = toObjectId(filters.towelTypeId, "towelTypeId");
  }
  if (filters.colorId) {
    query.colorId = toObjectId(filters.colorId, "colorId");
  }
  if (filters.inStockOnly) {
    query.quantity = { $gt: 0 };
  }

  // Do not return the massive movements array in the list view
  return TowelStock.find(query, { movements: 0 })
    .sort({ towelTypeName: 1, colorName: 1 })
    .populate("towelTypeId", "name isActive")
    .populate("colorId", "name isActive");
};

const getTowelStockById = async (id) => {
  // Returns the document without the massive movements array to save memory
  const stock = await TowelStock.findById(toObjectId(id, "towel stock id"), { movements: 0 })
    .populate("towelTypeId", "name isActive")
    .populate("colorId", "name isActive");

  if (!stock) {
    throw new AppError("Towel stock not found", 404);
  }
  return stock;
};

const getTowelStockMovements = async (id, pagination = { page: 1, limit: 50 }) => {
  const { page, limit } = pagination;
  const skip = (page - 1) * limit;

  const stockObjectId = toObjectId(id, "towel stock id");

  // Verify stock exists first
  const exists = await TowelStock.exists({ _id: stockObjectId });
  if (!exists) {
    throw new AppError("Towel stock not found", 404);
  }

  // Use aggregation to paginate the embedded movements array (latest first)
  const result = await TowelStock.aggregate([
    { $match: { _id: stockObjectId } },
    { $unwind: "$movements" },
    { $sort: { "movements.movementAt": -1 } },
    {
      $facet: {
        metadata: [{ $count: "total" }],
        data: [{ $skip: skip }, { $limit: limit }],
      },
    },
  ]);

  const total = result[0]?.metadata[0]?.total || 0;
  // Extract just the movements objects, populate audit details if we wanted to
  // But aggregation doesn't easily populate. Let's populate the createdBy user manually.
  let movements = result[0]?.data.map((doc) => doc.movements) || [];

  if (movements.length > 0) {
    await TowelStock.populate(movements, {
      path: "createdBy",
      model: "User",
      select: "name username",
    });
  }

  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    movements,
  };
};

const createManualTowelStock = async (data, userId) => {
  const { TowelType, Color } = require("../models");

  const [towelType, color] = await Promise.all([
    TowelType.findById(toObjectId(data.towelTypeId, "towelTypeId")),
    Color.findById(toObjectId(data.colorId, "colorId")),
  ]);
  if (!towelType) throw new AppError("Towel type not found", 404);
  if (!color) throw new AppError("Color not found", 404);

  const stockKey = `${towelType._id}_${color._id}`;
  let stock = await TowelStock.findOne({ towelTypeId: towelType._id, colorId: color._id });

  const now = new Date();
  if (stock) {
    const stockBefore = stock.quantity;
    const stockAfter = stockBefore + data.quantity;
    stock.quantity = stockAfter;
    stock.totalProduced += data.quantity;
    stock.movements.push({
      type: "manual_addition",
      quantity: data.quantity,
      referenceId: stock._id,
      referenceType: "manual",
      stockBefore,
      stockAfter,
      movementAt: now,
      createdBy: userId,
    });
    await stock.save();
  } else {
    stock = await TowelStock.create({
      stockKey,
      towelTypeId: towelType._id,
      towelTypeName: towelType.name,
      colorId: color._id,
      colorName: color.name,
      quantity: data.quantity,
      totalProduced: data.quantity,
      totalInvoiced: 0,
      movements: [{
        type: "manual_addition",
        quantity: data.quantity,
        referenceId: new mongoose.Types.ObjectId(),
        referenceType: "manual",
        stockBefore: 0,
        stockAfter: data.quantity,
        movementAt: now,
        createdBy: userId,
      }],
    });
  }

  return TowelStock.findById(stock._id, { movements: 0 })
    .populate("towelTypeId", "name isActive")
    .populate("colorId", "name isActive");
};

module.exports = {
  listTowelStocks,
  getTowelStockById,
  getTowelStockMovements,
  createManualTowelStock,
};

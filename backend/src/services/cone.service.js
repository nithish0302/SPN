const mongoose = require("mongoose");
const ConeStock = require("../models/ConeStock");
const Color = require("../models/Color");
const Worker = require("../models/Worker");
const Warp = require("../models/Warp");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const getConeStocks = async () => {
  return await ConeStock.find().populate("colorId").sort({ colorName: 1 });
};

const getConeStockByColorId = async (colorId) => {
  const stock = await ConeStock.findOne({ colorId: toObjectId(colorId, "colorId") }).populate("colorId");
  if (!stock) {
    throw new AppError("Cone stock not found", 404);
  }
  return stock;
};

const recordReceipt = async (data, userId) => {
  const { colorId, netWeight, notes } = data;
  const colorObjId = toObjectId(colorId, "colorId");

  const color = await Color.findOne({ _id: colorObjId, colorType: "cone", isActive: true });
  if (!color) {
    throw new AppError("Active cone color not found", 404);
  }

  if (netWeight <= 0) {
    throw new AppError("Net weight must be greater than 0", 400);
  }

  let attempt = 0;
  const maxRetries = 3;

  while (attempt < maxRetries) {
    attempt++;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      let stock = await ConeStock.findOneAndUpdate(
        { colorId: colorObjId },
        { $set: { updatedAt: new Date() } },
        { session, new: true }
      );

      if (!stock) {
        stock = new ConeStock({
          colorId: colorObjId,
          colorName: color.name,
          netWeightOnHand: 0,
          totalNetReceived: 0,
          totalNetIssued: 0,
          movements: [],
          createdBy: userId,
        });
      } else {
        stock.colorName = color.name;
      }

      const stockBefore = stock.netWeightOnHand;
      const stockAfter = stockBefore + netWeight;

      stock.totalNetReceived += netWeight;
      stock.netWeightOnHand = stockAfter;
      stock.updatedBy = userId;

      const movement = {
        type: "receipt",
        netWeight,
        notes: notes || "",
        stockBefore,
        stockAfter,
        movementAt: new Date(),
        createdBy: userId,
      };

      stock.movements.push(movement);
      await stock.save({ session });

      await session.commitTransaction();
      return stock;
    } catch (error) {
      await session.abortTransaction();
      if (error.code === 112 && attempt < maxRetries) {
        // WriteConflict from a concurrent transaction — retry the whole
        // read-modify-save sequence.
        continue;
      }
      throw error;
    } finally {
      session.endSession();
    }
  }
};

const recordIssue = async (data, userId) => {
  const { colorId, workerId, netWeight, override } = data;
  const colorObjId = toObjectId(colorId, "colorId");
  const workerObjId = toObjectId(workerId, "workerId");

  const color = await Color.findOne({ _id: colorObjId, colorType: "cone" });
  if (!color) {
    throw new AppError("Cone color not found", 404);
  }

  const worker = await Worker.findOne({ _id: workerObjId, isActive: true });
  if (!worker) {
    throw new AppError("Active worker not found", 404);
  }

  let warpData = null;
  if (data.warpId) {
    const warp = await Warp.findById(toObjectId(data.warpId, "warpId")).populate("towelTypeId");
    if (warp) {
      warpData = {
        warpId: warp._id,
        warpColorName: warp.colorName,
        warpTowelTypeName: warp.towelTypeId?.name,
      };
    }
  }

  let attempt = 0;
  const maxRetries = 3;

  while (attempt < maxRetries) {
    attempt++;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      let stock = await ConeStock.findOneAndUpdate(
        { colorId: colorObjId },
        { $set: { updatedAt: new Date() } },
        { session, new: true }
      );

      if (!stock) {
        throw new AppError("Cone stock not found for this color", 404);
      }

      const stockBefore = stock.netWeightOnHand;
      const stockAfter = stockBefore - netWeight;

      let overrideData = null;

      if (stockAfter < 0) {
        if (!override) {
          throw new AppError("Insufficient cone stock. Manual override required.", 400);
        }

        const exceededBy = Math.abs(stockAfter);
        overrideData = {
          used: true,
          exceededBy,
          reason: override.reason,
          authorizedBy: userId,
        };
      }

      stock.totalNetIssued += netWeight;
      stock.netWeightOnHand = stockAfter;
      stock.updatedBy = userId;

      const movement = {
        type: "issue",
        netWeight,
        workerId: workerObjId,
        notes: data.notes || "",
        warpId: warpData?.warpId || null,
        warpColorName: warpData?.warpColorName || null,
        warpTowelTypeName: warpData?.warpTowelTypeName || null,
        stockBefore,
        stockAfter,
        override: overrideData,
        movementAt: new Date(),
        createdBy: userId,
      };

      stock.movements.push(movement);
      await stock.save({ session });

      await session.commitTransaction();
      return stock;
    } catch (error) {
      await session.abortTransaction();
      if (error.code === 112 && attempt < maxRetries) {
        // WriteConflict from a concurrent transaction — retry the whole
        // read-modify-save sequence.
        continue;
      }
      throw error;
    } finally {
      session.endSession();
    }
  }
};

const getConeIssuedForWarp = async (warpId) => {
  const warpObjId = toObjectId(warpId, "warpId");
  
  const results = await ConeStock.aggregate([
    { $unwind: "$movements" },
    { 
      $match: { 
        "movements.warpId": warpObjId,
        "movements.type": { $in: ["issue", "return", "reassign_in"] }
      } 
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: "$colorName",
              totalIssuedKg: { 
                $sum: { 
                  $cond: [
                    { $eq: ["$movements.type", "return"] }, 
                    { $multiply: ["$movements.netWeight", -1] }, 
                    "$movements.netWeight"
                  ] 
                } 
              }
            }
          },
          {
            $project: {
              _id: 0,
              colorName: "$_id",
              totalIssuedKg: 1
            }
          }
        ],
        movements: [
          { $sort: { "movements.movementAt": -1 } },
          {
            $project: {
              _id: 0,
              colorName: "$colorName",
              type: "$movements.type",
              quantity: {
                $cond: [
                  { $eq: ["$movements.type", "return"] },
                  { $multiply: ["$movements.netWeight", -1] },
                  "$movements.netWeight"
                ]
              },
              date: "$movements.movementAt"
            }
          }
        ]
      }
    }
  ]);
  
  return results[0] || { summary: [], movements: [] };
};

const returnConeForWarp = async (data, userId) => {
  const { warpId, colorName, quantityKg, movementDate } = data;
  const warpObjId = toObjectId(warpId, "warpId");

  const stock = await ConeStock.findOne({ colorName: new RegExp(`^${colorName}$`, "i") });
  if (!stock) {
    throw new AppError(`Cone stock not found for color ${colorName}`, 404);
  }

  const warp = await Warp.findById(warpObjId).populate("towelTypeId");
  if (!warp) {
    throw new AppError("Warp not found", 404);
  }

  const movement = {
    type: "return",
    netWeight: quantityKg,
    warpId: warp._id,
    warpColorName: warp.colorName,
    warpTowelTypeName: warp.towelTypeId?.name || null,
    notes: "Returned/reassigned from warp",
    stockBefore: stock.netWeightOnHand, // physical stock unchanged by this movement alone
    stockAfter: stock.netWeightOnHand,
    movementAt: movementDate || new Date(),
    createdBy: userId,
  };

  stock.movements.push(movement);
  await stock.save();

  return stock;
};

const addConeForWarp = async (data, userId) => {
  const { warpId, colorName, quantityKg, movementDate } = data;
  const warpObjId = toObjectId(warpId, "warpId");

  const stock = await ConeStock.findOne({ colorName: new RegExp(`^${colorName}$`, "i") });
  if (!stock) {
    throw new AppError(`Cone stock not found for color ${colorName}`, 404);
  }

  const warp = await Warp.findById(warpObjId).populate("towelTypeId");
  if (!warp) {
    throw new AppError("Target warp not found", 404);
  }

  const movement = {
    type: "reassign_in",
    netWeight: quantityKg,
    warpId: warp._id,
    warpColorName: warp.colorName,
    warpTowelTypeName: warp.towelTypeId?.name || null,
    notes: "Reassigned from another warp",
    stockBefore: stock.netWeightOnHand, // physical stock unchanged
    stockAfter: stock.netWeightOnHand,
    movementAt: movementDate || new Date(),
    createdBy: userId,
  };

  stock.movements.push(movement);
  await stock.save();

  return stock;
};

module.exports = {
  getConeStocks,
  getConeStockByColorId,
  recordReceipt,
  recordIssue,
  getConeIssuedForWarp,
  returnConeForWarp,
  addConeForWarp,
};

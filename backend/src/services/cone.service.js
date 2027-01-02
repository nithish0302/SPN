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

const issueWithinTransaction = async (data, userId, session, operationId) => {
  const { colorId, workerId, netWeight, override } = data;
  const colorObjId = toObjectId(colorId, "colorId");
  const workerObjId = toObjectId(workerId, "workerId");

  const color = await Color.findOne({ _id: colorObjId, colorType: "cone" }).session(session);
  if (!color) {
    throw new AppError("Cone color not found", 404);
  }

  const worker = await Worker.findOne({ _id: workerObjId, isActive: true }).session(session);
  if (!worker) {
    throw new AppError("Active worker not found", 404);
  }

  let warpData = null;
  if (data.warpId) {
    const warp = await Warp.findById(toObjectId(data.warpId, "warpId")).session(session).populate("towelTypeId");
    if (!warp || warp.status !== "active" || String(warp.assignedWorkerId) !== String(workerId)) throw new AppError("Assignment has changed", 409);
    if (warp) {
      warpData = {
        warpId: warp._id,
        warpColorName: warp.colorName,
        warpTowelTypeName: warp.towelTypeId?.name,
      };
    }
  }

  let stock = await ConeStock.findOneAndUpdate(
    { colorId: colorObjId },
    { $set: { updatedAt: new Date() } },
    { session, new: true }
  );

  if (!stock) {
    throw new AppError("Cone stock not found for this color", 404);
  }

  if (operationId && stock.movements.some(m => m.operationId === operationId)) return stock;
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
    type: "issue", operationId,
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

  return stock;
};

const recordIssue = (data, userId) => mongoose.connection.transaction(
  session => issueWithinTransaction(data, userId, session)
);

const recordPair = async (rows, userId, key) => {
  if (!key || !/^[a-zA-Z0-9-]{16,80}$/.test(key)) throw new AppError("Issue ID required", 400);
  if (!rows[0].warpId || rows[0].warpId !== rows[1].warpId || rows[0].workerId !== rows[1].workerId ||
      rows[0].colorId === rows[1].colorId) throw new AppError("Choose two colors for one assignment", 400);
  return mongoose.connection.transaction(async session => {
    for (const row of rows) await issueWithinTransaction(row, userId, session, String(userId) + ":" + key);
    return { recorded: true };
  });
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

// The two related movements must succeed or fail together.
const returnConeForWarp = async (data, userId) => mongoose.connection.transaction(async session => {
  const { warpId, targetWarpId, colorName, quantityKg, returnToStock } = data;
  const stock = await ConeStock.findOne({ colorName }).collation({ locale: "en", strength: 2 }).session(session);
  if (!stock) throw new AppError("Cone stock not found", 404);
  const source = await Warp.findById(warpId).session(session);
  if (!source) throw new AppError("Assignment not found", 404);
  const remaining = stock.movements.reduce((sum, m) => {
    if (!m.warpId?.equals(source._id)) return sum;
    if (m.type === "return") return sum - m.netWeight;
    return ["issue", "reassign_in"].includes(m.type) ? sum + m.netWeight : sum;
  }, 0);
  if (quantityKg > remaining + 1e-8) throw new AppError("Quantity exceeds issued weight", 400);
  const before = stock.netWeightOnHand;
  const common = { netWeight: quantityKg, stockBefore: before, stockAfter: before,
    movementAt: data.movementDate || new Date(), createdBy: userId };
  const record = (type, warp) => stock.movements.push({ ...common, type, warpId: warp._id,
    warpColorName: warp.colorName, warpTowelTypeName: warp.towelTypeName });
  record("return", source);
  if (targetWarpId) {
    const target = await Warp.findOne({ _id: targetWarpId, status: "active" }).session(session);
    if (!target || target._id.equals(source._id)) throw new AppError("Invalid target assignment", 400);
    record("reassign_in", target);
  } else if (returnToStock) {
    stock.netWeightOnHand += quantityKg;
    stock.totalNetReceived += quantityKg;
    stock.movements.push({ ...common, type: "receipt", stockAfter: stock.netWeightOnHand,
      notes: "Returned from warp assignment" });
  }
  stock.updatedBy = userId;
  return stock.save({ session });
});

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
  recordPair,
  getConeStocks,
  getConeStockByColorId,
  recordReceipt,
  recordIssue,
  getConeIssuedForWarp,
  returnConeForWarp,
  addConeForWarp,
};

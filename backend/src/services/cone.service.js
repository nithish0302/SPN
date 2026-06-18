const mongoose = require("mongoose");
const ConeStock = require("../models/ConeStock");
const Color = require("../models/Color");
const Worker = require("../models/Worker");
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
  const { colorId, grossWeight, cardboardWeight } = data;
  const colorObjId = toObjectId(colorId, "colorId");

  const color = await Color.findOne({ _id: colorObjId, colorType: "cone", isActive: true });
  if (!color) {
    throw new AppError("Active cone color not found", 404);
  }

  const netWeight = grossWeight - cardboardWeight;
  if (netWeight <= 0) {
    throw new AppError("Net weight must be greater than 0", 400);
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let stock = await ConeStock.findOne({ colorId: colorObjId }).session(session);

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
      grossWeight,
      cardboardWeight,
      netWeight,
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
    throw error;
  } finally {
    session.endSession();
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

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let stock = await ConeStock.findOne({ colorId: colorObjId }).session(session);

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
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  getConeStocks,
  getConeStockByColorId,
  recordReceipt,
  recordIssue,
};

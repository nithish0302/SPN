const mongoose = require("mongoose");
const {
  ProductionEntry,
  TowelStock,
  Worker,
  Machine,
  WorkerRate,
  Warp,
  TowelType,
} = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const resolveWorkerRate = async (workerId, productionDate, towelTypeId) => {
  const rate = await WorkerRate.findOne({
    workerId: toObjectId(workerId, "worker id"),
    towelTypeId: toObjectId(towelTypeId, "towel type id"),
    effectiveFrom: { $lte: productionDate },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gt: productionDate } }],
  });
  if (!rate) {
    return null;
  }
  return rate;
};

const getProductionEntryById = async (id) => {
  const entry = await ProductionEntry.findById(toObjectId(id, "production id")).populate(populateAudit);
  if (!entry) throw new AppError("Production entry not found", 404);
  return entry;
};

const listProductionEntries = async (filters = {}) => {
  const query = {};

  if (filters.warpId) query.warpId = toObjectId(filters.warpId, "warpId");
  if (filters.workerId) query.workerId = toObjectId(filters.workerId, "workerId");
  if (filters.machineId) query.machineId = toObjectId(filters.machineId, "machineId");
  if (filters.status) query.status = filters.status;

  if (filters.startDate || filters.endDate) {
    query.productionDate = {};
    if (filters.startDate) query.productionDate.$gte = filters.startDate;
    if (filters.endDate) query.productionDate.$lte = filters.endDate;
  }

  return ProductionEntry.find(query)
    .sort({ productionDate: -1, createdAt: -1 })
    .populate(populateAudit);
};

const recordProduction = async (data, userId) => {
  const machineId = toObjectId(data.machineId, "machineId");
  const machine = await Machine.findById(machineId);
  if (!machine) throw new AppError("Machine not found", 404);
  if (!machine.isActive) throw new AppError("Cannot record production on an inactive machine", 400);

  const worker = await Worker.findById(machine.workerId);
  if (!worker) throw new AppError("Worker not found for this machine", 404);
  if (!worker.isActive) throw new AppError("Cannot record production for an inactive worker", 400);

  const activeWarp = await Warp.findOne({
    assignedMachineId: machine._id,
    status: "active",
  }).populate("colorId");

  if (!activeWarp) {
    throw new AppError("Machine does not have an active warp assigned. Cannot determine production color.", 400);
  }

  const inheritedColorId = activeWarp.colorId._id;
  const inheritedColorName = activeWarp.colorId.name;

  const processedRows = [];
  let totalQuantity = 0;
  let totalEarningsAmount = 0;

  for (const row of data.rows) {
    const towelType = await TowelType.findById(toObjectId(row.towelTypeId, "towelTypeId"));
    if (!towelType || !towelType.isActive) {
      throw new AppError(`Towel type ${row.towelTypeId} is invalid or inactive`, 400);
    }

    const rate = await resolveWorkerRate(worker._id, data.productionDate, towelType._id);
    if (!rate) throw new AppError("Set a worker rate for this production date first", 400);
    const rateSnapshot = {
      perTowelRate: rate.perTowelRate,
      workerRateId: rate._id,
      effectiveFrom: rate.effectiveFrom,
    };

    const earningsAmount = row.goodQuantity * rateSnapshot.perTowelRate;

    processedRows.push({
      towelTypeId: towelType._id,
      towelTypeName: towelType.name,
      colorId: inheritedColorId,
      colorName: inheritedColorName,
      quantity: row.goodQuantity + (row.defectiveQuantity || 0),
      goodQuantity: row.goodQuantity,
      defectiveQuantity: row.defectiveQuantity || 0,
      rateSnapshot,
      earningsAmount,
    });

    totalQuantity += row.goodQuantity + (row.defectiveQuantity || 0);
    totalEarningsAmount += earningsAmount;
  }

  const entryId = await mongoose.connection.transaction(async session => {
    const [entry] = await ProductionEntry.create(
      [
        {
          warpId: activeWarp._id,
          machineId: machine._id,
          machineNumber: machine.machineNumber,
          workerId: worker._id,
          workerName: worker.name,
          productionDate: data.productionDate,
          rows: processedRows,
          totalQuantity,
          totalEarningsAmount,
          notes: data.notes,
          createdBy: userId,
          updatedBy: userId,
        },
      ],
      { session }
    );

    // Defects count toward total output but never enter saleable stock.
    for (const row of processedRows) {
      if (!row.goodQuantity) continue;
      let towelStock = await TowelStock.findOne({
        towelTypeId: row.towelTypeId,
        colorId: row.colorId,
      }).session(session);

      if (!towelStock) {
        towelStock = new TowelStock({
          stockKey: `${row.towelTypeId.toString()}:${row.colorId.toString()}`,
          towelTypeId: row.towelTypeId,
          towelTypeName: row.towelTypeName,
          colorId: row.colorId,
          colorName: row.colorName,
          quantity: 0,
          totalProduced: 0,
          totalInvoiced: 0,
          movements: [],
        });
      }

      const stockBefore = towelStock.quantity;
      towelStock.quantity += row.goodQuantity;
      towelStock.totalProduced += row.goodQuantity;

      towelStock.movements.push({
        type: "production_in",
        quantity: row.goodQuantity,
        referenceId: entry._id,
        referenceType: "productionEntry",
        stockBefore,
        stockAfter: towelStock.quantity,
        movementAt: new Date(),
        createdBy: userId,
      });

      await towelStock.save({ session });
    }

    // Update Worker Earnings
    const workerToUpdate = await Worker.findById(worker._id).session(session);
    workerToUpdate.totalEarnings += totalEarningsAmount;
    workerToUpdate.pendingBalance = workerToUpdate.totalEarnings - workerToUpdate.totalPaid;
    await workerToUpdate.save({ session });

    // Update Warp Progress
    const progress = await Warp.updateOne(
      { _id: activeWarp._id, assignedMachineId: machine._id, status: "active" },
      { $inc: {
        goodProduced: processedRows.reduce((sum, r) => sum + r.goodQuantity, 0),
        defectiveProduced: processedRows.reduce((sum, r) => sum + r.defectiveQuantity, 0),
      } }, { session }
    );
    if (!progress.matchedCount) throw new AppError("Assignment changed. Refresh before recording.", 409);

    return entry._id;
  });
  return getProductionEntryById(entryId);
};

async function checkEntry(entry, session) {
  const current = await ProductionEntry.findById(entry._id).session(session);
  if (!current || current.status !== "active" || current.updatedAt?.getTime() !== entry.updatedAt?.getTime()) {
    throw new AppError("Production changed. Reload before continuing.", 409);
  }
}

const editProduction = async (id, data, userId) => {
  const entry = await ProductionEntry.findById(toObjectId(id, "production id"));
  if (!entry) throw new AppError("Production entry not found", 404);
  if (entry.status !== "active") throw new AppError("Cannot edit a voided production entry", 400);

  const previousRows = entry.rows.map((row) => ({ ...row.toObject() }));
  const previousTotalQuantity = entry.totalQuantity;
  const previousTotalEarnings = entry.totalEarningsAmount;

  const entryColorId = entry.rows[0].colorId;
  const entryColorName = entry.rows[0].colorName;

  const worker = await Worker.findById(entry.workerId);

  const newRows = [];
  let newTotalQuantity = 0;
  let newTotalEarnings = 0;

  for (const row of data.rows) {
    const towelType = await TowelType.findById(toObjectId(row.towelTypeId, "towelTypeId"));
    if (!towelType || !towelType.isActive) {
      throw new AppError(`Towel type ${row.towelTypeId} is invalid or inactive`, 400);
    }

    const previous = previousRows.find(r => String(r.towelTypeId) === String(towelType._id));
    const rate = previous ? null : await resolveWorkerRate(worker._id, entry.productionDate, towelType._id);
    if (!previous && !rate) throw new AppError("Set a worker rate for this production date first", 400);
    const rateSnapshot = previous ? previous.rateSnapshot : {
      perTowelRate: rate.perTowelRate,
      workerRateId: rate._id,
      effectiveFrom: rate.effectiveFrom,
    };

    const earningsAmount = row.goodQuantity * rateSnapshot.perTowelRate;

    newRows.push({
      towelTypeId: towelType._id,
      towelTypeName: towelType.name,
      colorId: entryColorId,
      colorName: entryColorName,
      quantity: row.goodQuantity + (row.defectiveQuantity || 0),
      goodQuantity: row.goodQuantity,
      defectiveQuantity: row.defectiveQuantity || 0,
      rateSnapshot,
      earningsAmount,
    });

    newTotalQuantity += row.goodQuantity + (row.defectiveQuantity || 0);
    newTotalEarnings += earningsAmount;
  }

  const deltas = new Map(); 
  
  for (const row of previousRows) {
    const key = row.towelTypeId.toString();
    deltas.set(key, (deltas.get(key) || 0) - row.goodQuantity);
  }
  for (const row of newRows) {
    const key = row.towelTypeId.toString();
    deltas.set(key, (deltas.get(key) || 0) + row.goodQuantity);
  }

  const entryId = await mongoose.connection.transaction(async session => {
    await checkEntry(entry, session);
    for (const [towelTypeIdStr, delta] of deltas.entries()) {
      if (delta === 0) continue;

      let towelStock = await TowelStock.findOne({
        towelTypeId: toObjectId(towelTypeIdStr, "towelTypeId"),
        colorId: entryColorId,
      }).session(session);

      if (!towelStock) {
        let newRow = newRows.find((r) => r.towelTypeId.toString() === towelTypeIdStr);
        if (!newRow) {
          throw new AppError("Unexpected missing row for towel type delta", 500);
        }
        towelStock = new TowelStock({
          stockKey: `${towelTypeIdStr}:${entryColorId.toString()}`,
          towelTypeId: toObjectId(towelTypeIdStr),
          towelTypeName: newRow.towelTypeName,
          colorId: entryColorId,
          colorName: entryColorName,
          quantity: 0,
          totalProduced: 0,
          totalInvoiced: 0,
          movements: [],
        });
      }

      if (towelStock.quantity + delta < 0) {
        throw new AppError(`Stock protection block: editing would result in negative towel stock for ${towelStock.towelTypeName}`, 400);
      }

      const stockBefore = towelStock.quantity;
      towelStock.quantity += delta;
      towelStock.totalProduced += delta;

      towelStock.movements.push({
        type: delta > 0 ? "production_in" : "production_reversal",
        quantity: Math.abs(delta),
        referenceId: entry._id,
        referenceType: "productionEntry",
        stockBefore,
        stockAfter: towelStock.quantity,
        movementAt: new Date(),
        createdBy: userId,
      });

      await towelStock.save({ session });
    }

    entry.rows = newRows;
    entry.totalQuantity = newTotalQuantity;
    entry.totalEarningsAmount = newTotalEarnings;
    if (data.notes !== undefined) entry.notes = data.notes;
    entry.updatedBy = userId;

    entry.editHistory.push({
      previousRows,
      newRows,
      previousTotalQuantity,
      newTotalQuantity,
      previousTotalEarnings,
      newTotalEarnings,
      editedAt: new Date(),
      editedBy: userId,
    });

    await entry.save({ session });

    const workerToUpdate = await Worker.findById(worker._id).session(session);
    const deltaEarnings = newTotalEarnings - previousTotalEarnings;
    workerToUpdate.totalEarnings += deltaEarnings;
    workerToUpdate.pendingBalance = workerToUpdate.totalEarnings - workerToUpdate.totalPaid;
    await workerToUpdate.save({ session });

    const activeWarp = await Warp.findById(entry.warpId).session(session);
    if (!activeWarp) throw new AppError("Original assignment is missing", 409);

    if (activeWarp) {
      const prevGood = previousRows.reduce((sum, r) => sum + r.goodQuantity, 0);
      const prevDefective = previousRows.reduce((sum, r) => sum + r.defectiveQuantity, 0);
      const newGood = newRows.reduce((sum, r) => sum + r.goodQuantity, 0);
      const newDefective = newRows.reduce((sum, r) => sum + r.defectiveQuantity, 0);
      
      activeWarp.goodProduced = activeWarp.goodProduced - prevGood + newGood;
      activeWarp.defectiveProduced = activeWarp.defectiveProduced - prevDefective + newDefective;
      await activeWarp.save({ session });
    }

    return entry._id;
  });
  return getProductionEntryById(entryId);
};

const voidProduction = async (id, reason, userId) => {
  const entry = await ProductionEntry.findById(toObjectId(id, "production id"));
  if (!entry) throw new AppError("Production entry not found", 404);
  if (entry.status !== "active") throw new AppError("Production entry is already voided", 400);

  const entryId = await mongoose.connection.transaction(async session => {
    await checkEntry(entry, session);
    const aggregatedRows = new Map();
    for (const row of entry.rows) {
      if (!row.goodQuantity) continue;
      const key = row.towelTypeId.toString();
      aggregatedRows.set(key, (aggregatedRows.get(key) || 0) + row.goodQuantity);
    }

    const entryColorId = entry.rows[0].colorId;

    for (const [towelTypeIdStr, totalQty] of aggregatedRows.entries()) {
      let towelStock = await TowelStock.findOne({
        towelTypeId: toObjectId(towelTypeIdStr, "towelTypeId"),
        colorId: entryColorId,
      }).session(session);

      if (!towelStock || towelStock.quantity - totalQty < 0) {
        throw new AppError(`Stock protection block: voiding would result in negative towel stock for type ${towelTypeIdStr}`, 400);
      }

      const stockBefore = towelStock.quantity;
      towelStock.quantity -= totalQty;
      towelStock.totalProduced -= totalQty;

      towelStock.movements.push({
        type: "production_reversal",
        quantity: totalQty,
        referenceId: entry._id,
        referenceType: "productionEntry",
        stockBefore,
        stockAfter: towelStock.quantity,
        movementAt: new Date(),
        createdBy: userId,
      });

      await towelStock.save({ session });
    }

    entry.status = "voided";
    entry.voidedAt = new Date();
    entry.voidedBy = userId;
    entry.voidReason = reason;
    await entry.save({ session });

    const workerToUpdate = await Worker.findById(entry.workerId).session(session);
    workerToUpdate.totalEarnings -= entry.totalEarningsAmount;
    workerToUpdate.pendingBalance = workerToUpdate.totalEarnings - workerToUpdate.totalPaid;
    await workerToUpdate.save({ session });

    const activeWarp = await Warp.findById(entry.warpId).session(session);
    if (!activeWarp) throw new AppError("Original assignment is missing", 409);

    if (activeWarp) {
      const voidGood = entry.rows.reduce((sum, r) => sum + r.goodQuantity, 0);
      const voidDefective = entry.rows.reduce((sum, r) => sum + r.defectiveQuantity, 0);
      activeWarp.goodProduced -= voidGood;
      activeWarp.defectiveProduced -= voidDefective;
      await activeWarp.save({ session });
    }

    return entry._id;
  });
  return getProductionEntryById(entryId);
};

const getProductionByDate = async (dateStr) => {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    throw new AppError("Invalid date format", 400);
  }
  
  // Format as YYYY-MM-DD to match the string or date at 00:00:00
  // In production service, productionDate is usually stored as a Date with midnight UTC.
  // We can just use the exact date if it's passed as YYYY-MM-DD
  const [year, month, day] = dateStr.split('T')[0].split('-');
  const startOfDay = new Date(Date.UTC(year, month - 1, day));
  const endOfDay = new Date(startOfDay);
  endOfDay.setUTCDate(endOfDay.getUTCDate() + 1);

  const entries = await ProductionEntry.aggregate([
    {
      $match: {
        productionDate: { $gte: startOfDay, $lt: endOfDay },
        status: "active"
      }
    },
    {
      $group: {
        _id: "$workerId",
        workerName: { $first: "$workerName" },
        totalEarned: { $sum: "$totalEarningsAmount" },
        totalQuantity: { $sum: "$totalQuantity" }
      }
    },
    {
      $sort: { workerName: 1 }
    }
  ]);

  return entries.map(e => ({
    workerId: e._id,
    workerName: e.workerName,
    totalEarned: e.totalEarned,
    totalQuantity: e.totalQuantity,
    productionDate: startOfDay,
  }));
};

module.exports = {
  getProductionEntryById,
  listProductionEntries,
  recordProduction,
  editProduction,
  voidProduction,
  getProductionByDate,
};

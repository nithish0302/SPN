const mongoose = require("mongoose");
const {
  Worker,
  Machine,
  WorkerRate,
  TowelType,
  ProductionEntry,
  WorkerPayment,
} = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const validateTowelTypes = async (towelTypeIds) => {
  const count = await TowelType.countDocuments({
    _id: { $in: towelTypeIds },
    isActive: true,
  });

  if (count !== towelTypeIds.length) {
    throw new AppError("One or more capable towel types are invalid or inactive", 400);
  }
};

const getPendingBalance = async (workerId) => {
  const [earnings, payouts] = await Promise.all([
    ProductionEntry.aggregate([
      {
        $match: {
          workerId: new mongoose.Types.ObjectId(workerId),
          status: "active",
        },
      },
      { $group: { _id: null, total: { $sum: "$totalEarningsAmount" } } },
    ]),
    WorkerPayment.aggregate([
      {
        $match: {
          workerId: new mongoose.Types.ObjectId(workerId),
          status: "active",
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  const totalEarnings = earnings[0]?.total ?? 0;
  const totalPaid = payouts[0]?.total ?? 0;
  return totalEarnings - totalPaid;
};

const getCurrentRates = async (workerId) => {
  return WorkerRate.find({
    workerId,
    effectiveTo: null,
  })
    .sort({ effectiveFrom: -1 })
    .populate({ path: "createdBy", select: "name username" });
};

const enrichWorker = async (worker, { includeMachines = false } = {}) => {
  const [pendingBalance, currentRates, machineCount] = await Promise.all([
    getPendingBalance(worker._id),
    getCurrentRates(worker._id),
    Machine.countDocuments({ workerId: worker._id }),
  ]);

  const result = worker.toObject();
  result.pendingBalance = pendingBalance;
  result.currentRates = currentRates;
  result.machineCount = machineCount;

  if (includeMachines) {
    result.machines = await Machine.find({ workerId: worker._id })
      .sort({ machineNumber: 1 })
      .populate(populateAudit);
  }

  return result;
};

const listWorkers = async (filters = {}) => {
  const query = {};

  if (filters.isActive !== undefined) query.isActive = filters.isActive;
  if (filters.towelTypeId) {
    query.capableTowelTypeIds = toObjectId(filters.towelTypeId, "towelTypeId");
  }
  if (filters.search) {
    query.name = { $regex: filters.search, $options: "i" };
  }

  const workers = await Worker.find(query)
    .sort({ name: 1 })
    .populate("capableTowelTypeIds", "name isActive requiresWarpNumber")
    .populate(populateAudit);

  return Promise.all(workers.map((w) => enrichWorker(w)));
};

const assertWorkerExists = async (workerId) => {
  const exists = await Worker.exists({ _id: toObjectId(workerId, "worker id") });
  if (!exists) throw new AppError("Worker not found", 404);
};

const getWorkerById = async (id) => {
  const worker = await Worker.findById(toObjectId(id, "worker id"))
    .populate("capableTowelTypeIds", "name isActive requiresWarpNumber")
    .populate(populateAudit);

  if (!worker) throw new AppError("Worker not found", 404);
  return enrichWorker(worker, { includeMachines: true });
};

const createWorker = async (data, userId) => {

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const [worker] = await Worker.create(
      [
        {
          name: data.name,
          capableTowelTypeIds: [],
          notes: "",
          phone: data.phone || "",
          createdBy: userId,
          updatedBy: userId,
        },
      ],
      { session }
    );



    await session.commitTransaction();
    return getWorkerById(worker._id);
  } catch (error) {
    await session.abortTransaction();
    if (error.code === 11000) {
      throw new AppError("A worker with this name already exists", 409);
    }
    throw error;
  } finally {
    session.endSession();
  }
};

const updateWorker = async (id, data, userId) => {
  const worker = await Worker.findById(toObjectId(id, "worker id"));
  if (!worker) throw new AppError("Worker not found", 404);

  if (data.capableTowelTypeIds) {
    await validateTowelTypes(data.capableTowelTypeIds);
    worker.capableTowelTypeIds = data.capableTowelTypeIds;
  }

  if (data.name !== undefined) worker.name = data.name;
  if (data.notes !== undefined) worker.notes = data.notes;
  if (data.phone !== undefined) worker.phone = data.phone;
  worker.updatedBy = userId;

  try {
    await worker.save();
    return getWorkerById(worker._id);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("A worker with this name already exists", 409);
    }
    throw error;
  }
};

const setWorkerStatus = async (id, isActive, userId) => {
  const worker = await Worker.findById(toObjectId(id, "worker id"));
  if (!worker) throw new AppError("Worker not found", 404);

  worker.isActive = isActive;
  worker.updatedBy = userId;
  await worker.save();
  return getWorkerById(worker._id);
};

const listMachines = async (workerId) => {
  await assertWorkerExists(workerId);
  return Machine.find({ workerId: toObjectId(workerId, "worker id") })
    .sort({ machineNumber: 1 })
    .populate(populateAudit);
};

const createMachine = async (workerId, data, userId) => {
  const worker = await Worker.findById(toObjectId(workerId, "worker id"));
  if (!worker) throw new AppError("Worker not found", 404);
  if (!worker.isActive) throw new AppError("Cannot add machine to inactive worker", 400);

  try {
    return await Machine.create({
      workerId: worker._id,
      machineNumber: data.machineNumber,
      label: data.label ?? "",
      isActive: data.isActive ?? true,
      createdBy: userId,
      updatedBy: userId,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Machine number already exists for this worker", 409);
    }
    throw error;
  }
};

const updateMachine = async (workerId, machineId, data, userId) => {
  const machine = await Machine.findOne({
    _id: toObjectId(machineId, "machine id"),
    workerId: toObjectId(workerId, "worker id"),
  });

  if (!machine) throw new AppError("Machine not found for this worker", 404);

  if (data.machineNumber !== undefined) machine.machineNumber = data.machineNumber;
  if (data.label !== undefined) machine.label = data.label;
  if (data.isActive !== undefined) machine.isActive = data.isActive;
  machine.updatedBy = userId;

  try {
    await machine.save();
    return machine.populate(populateAudit);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("Machine number already exists for this worker", 409);
    }
    throw error;
  }
};

const listWorkerRates = async (workerId) => {
  await assertWorkerExists(workerId);
  return WorkerRate.find({ workerId: toObjectId(workerId, "worker id") })
    .sort({ effectiveFrom: -1 })
    .populate({ path: "createdBy", select: "name username" });
};

const addWorkerRate = async (workerId, data, userId) => {
  const workerObjectId = toObjectId(workerId, "worker id");
  const worker = await Worker.findById(workerObjectId);
  if (!worker) throw new AppError("Worker not found", 404);

  let towelTypeName = null;
  let towelTypeObjId = null;
  if (data.towelTypeId) {
    towelTypeObjId = toObjectId(data.towelTypeId, "towel type id");
    const tt = await TowelType.findById(towelTypeObjId);
    if (!tt) throw new AppError("Towel Type not found", 404);
    towelTypeName = tt.name;
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const currentRate = await WorkerRate.findOne({
      workerId: workerObjectId,
      towelTypeId: towelTypeObjId,
      effectiveTo: null,
    }).session(session);

    if (currentRate) {
      if (data.effectiveFrom < currentRate.effectiveFrom) {
        throw new AppError(
          "Cannot set a rate before current rate date",
          400
        );
      }
      
      if (data.effectiveFrom.getTime() === currentRate.effectiveFrom.getTime()) {
        currentRate.perTowelRate = data.perTowelRate;
        await currentRate.save({ session });
        await session.commitTransaction();
        
        return WorkerRate.findById(currentRate._id).populate({
          path: "createdBy",
          select: "name username",
        });
      }

      currentRate.effectiveTo = data.effectiveFrom;
      await currentRate.save({ session });
    }

    const [newRate] = await WorkerRate.create(
      [
        {
          workerId: workerObjectId,
          towelTypeId: towelTypeObjId,
          towelTypeName,
          perTowelRate: data.perTowelRate,
          effectiveFrom: data.effectiveFrom,
          effectiveTo: null,
          createdBy: userId,
        },
      ],
      { session }
    );

    const newRateId = newRate._id;
    await session.commitTransaction();

    return WorkerRate.findById(newRateId).populate({
      path: "createdBy",
      select: "name username",
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const deleteWorker = async (id) => {
  const workerObjectId = toObjectId(id, "worker id");
  const worker = await Worker.findById(workerObjectId);
  if (!worker) throw new AppError("Worker not found", 404);

  const { Warp } = require("../models");
  const activeWarpCount = await Warp.countDocuments({
    assignedWorkerId: workerObjectId,
    status: "active",
  });
  if (activeWarpCount > 0) {
    throw new AppError(
      "Cannot delete worker with active assignments. Complete or transfer all assignments first.",
      400
    );
  }

  const { balanceDue } = await getWorkerEarnings(id);
  if (balanceDue > 0) {
    throw new AppError(`Cannot delete worker with unpaid balance of ₹${balanceDue}`, 400);
  }

  const { ProductionEntry, WorkerPayment } = require("../models");
  if (await ProductionEntry.exists({workerId: workerObjectId}) ||
      await WorkerPayment.exists({workerId: workerObjectId})) {
    throw new AppError("Deactivate workers with existing history instead of deleting them", 409);
  }
  await Machine.deleteMany({ workerId: workerObjectId });
  await Worker.deleteOne({ _id: workerObjectId });
};

const deleteMachine = async (workerId, machineId) => {
  const machineObjId = toObjectId(machineId, "machine id");
  const workerObjId  = toObjectId(workerId,  "worker id");

  const machine = await Machine.findOne({ _id: machineObjId, workerId: workerObjId });
  if (!machine) throw new AppError("Machine not found for this worker", 404);

  const { Warp } = require("../models");
  const activeWarp = await Warp.findOne({
    assignedMachineId: machineObjId,
    status: "active",
  });
  if (activeWarp) {
    throw new AppError("Cannot delete machine with active assignment.", 400);
  }

  await Machine.deleteOne({ _id: machineObjId });
};

const getWorkerEarnings = async (workerId) => {
  const workerObjectId = toObjectId(workerId, "worker id");

  const worker = await Worker.findById(workerObjectId);
  if (!worker) throw new AppError("Worker not found", 404);

  // Sum all production earnings for this worker
  const [earningsAgg, paymentsAgg, entries] = await Promise.all([
    ProductionEntry.aggregate([
      { $match: { workerId: workerObjectId, status: "active" } },
      { $group: { _id: null, total: { $sum: "$totalEarningsAmount" } } },
    ]),
    WorkerPayment.aggregate([
      { $match: { workerId: workerObjectId, status: "active" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    ProductionEntry.find({ workerId: workerObjectId, status: "active" })
      .populate("warpId", "colorName towelTypeName beamNumber")
      .lean(),
  ]);

  const totalEarned = earningsAgg[0]?.total ?? 0;
  const totalPaid   = paymentsAgg[0]?.total ?? 0;
  const balanceDue  = totalEarned - totalPaid;

  // Build per-entry rate details
  const rateDetails = entries.flatMap(e => e.rows.map(row => ({
    entryId: e._id,
    date: e.productionDate,
    towelType: row.towelTypeName || e.warpId?.towelTypeName || "Unknown",
    goodQuantity: row.goodQuantity,
    defQuantity: row.defectiveQuantity,
    ratePerTowel: row.rateSnapshot.perTowelRate,
    entryEarned: row.earningsAmount,
  })));

  return { totalEarned, totalPaid, balanceDue, rateDetails };
};

module.exports = {
  listWorkers,
  getWorkerById,
  createWorker,
  updateWorker,
  setWorkerStatus,
  listMachines,
  createMachine,
  updateMachine,
  deleteMachine,
  listWorkerRates,
  addWorkerRate,
  deleteWorker,
  getWorkerEarnings,
};

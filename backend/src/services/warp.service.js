const mongoose = require("mongoose");
const { Warp, TowelType, Color, Worker, Machine, WrapStock } = require("../models");
const AppError = require("../utils/AppError");
const { toObjectId } = require("../utils/mongooseHelpers");
const { resolveRequiresWarpNumber } = require("../utils/towelTypeRules");

const populateAudit = { path: "createdBy updatedBy", select: "name username" };

const warpPopulate = [
  populateAudit,
  { path: "towelTypeId", select: "name isActive requiresWarpNumber" },
  { path: "colorId", select: "name colorType isActive" },
  { path: "assignedWorkerId", select: "name isActive capableTowelTypeIds" },
  { path: "assignedMachineId", select: "machineNumber label isActive workerId" },
  { path: "assignmentHistory.workerId", select: "name" },
  { path: "assignmentHistory.machineId", select: "machineNumber label" },
  { path: "assignmentHistory.assignedBy", select: "name username" },
  { path: "transferHistory.fromWorkerId", select: "name" },
  { path: "transferHistory.toWorkerId", select: "name" },
  { path: "transferHistory.fromMachineId", select: "machineNumber" },
  { path: "transferHistory.toMachineId", select: "machineNumber" },
  { path: "transferHistory.transferredBy", select: "name username" },
];

const resolveTowelType = async (towelTypeId) => {
  const towelType = await TowelType.findOne({
    _id: toObjectId(towelTypeId, "towelTypeId"),
    isActive: true,
  });

  if (!towelType) {
    throw new AppError("Towel type not found or inactive", 400);
  }

  return towelType;
};

const trimMachineNumber = (value) =>
  typeof value === "string" ? value.trim() : value;

const resolveWarpColor = async (colorId) => {
  const color = await Color.findOne({
    _id: toObjectId(colorId, "colorId"),
    colorType: "warp",
    isActive: true,
  });

  if (!color) {
    throw new AppError("Warp color not found or inactive", 400);
  }

  return color;
};

const resolveWorkerMachine = async (workerId, machineNumber) => {
  const worker = await Worker.findOne({
    _id: toObjectId(workerId, "workerId"),
    isActive: true,
  });

  if (!worker) {
    throw new AppError("Worker not found or inactive", 400);
  }

  const machine = await Machine.findOne({
    workerId: worker._id,
    machineNumber: trimMachineNumber(machineNumber),
    isActive: true,
  });

  if (!machine) {
    throw new AppError("Machine not found or inactive for this worker", 400);
  }

  return { worker, machine };
};


const assertMachineAvailable = async (machineId, excludeWarpId = null, session) => {
  const query = {
    assignedMachineId: toObjectId(machineId, "machineId"),
    status: "active",
    assignedWorkerId: { $ne: null },
  };

  if (excludeWarpId) {
    query._id = { $ne: toObjectId(excludeWarpId, "warp id") };
  }

  // Serialize competing reservations on the destination machine.
  const locked = await Machine.updateOne({ _id: machineId, isActive: true }, { $inc: { __v: 1 } }, { session });
  if (!locked.matchedCount) throw new AppError("Machine is no longer available", 409);
  const existing = await Warp.exists(query).session(session);
  if (existing) {
    throw new AppError("This machine already has an active warp assigned", 409);
  }
};

const formatWarpDetail = (warp) => {
  const doc = warp.toObject();

  return {
    ...doc,
    currentAssignment:
      doc.status === "active" && doc.assignedWorkerId
        ? {
            workerId: doc.assignedWorkerId,
            machineId: doc.assignedMachineId,
            machineNumber: doc.assignedMachineNumber,
            assignedAt: doc.assignedAt,
          }
        : null,
    completionStatus: {
      isCompleted: doc.status === "completed",
      completedAt: doc.completedAt,
      notes: doc.completionNotes,
    },
  };
};

const getWarpDocument = async (id) => {
  const warp = await Warp.findById(toObjectId(id, "warp id")).populate(warpPopulate);
  if (!warp) throw new AppError("Warp not found", 404);
  return warp;
};

const listWarps = async (filters = {}) => {
  const query = {};

  if (filters.workerId) query.assignedWorkerId = toObjectId(filters.workerId, "workerId");
  if (filters.machineId) query.assignedMachineId = toObjectId(filters.machineId, "machineId");
  if (filters.colorId) query.colorId = toObjectId(filters.colorId, "colorId");
  if (filters.towelTypeId) query.towelTypeId = toObjectId(filters.towelTypeId, "towelTypeId");
  if (filters.status) query.status = filters.status;

  if (filters.search) {
    query.$or = [
      { warpNumber: { $regex: filters.search, $options: "i" } },
      { beamNumber: { $regex: filters.search, $options: "i" } },
      { colorName: { $regex: filters.search, $options: "i" } },
    ];
  }

  const warps = await Warp.find(query)
    .sort({ createdAt: -1 })
    .populate(warpPopulate);

  return warps.map(formatWarpDetail);
};

const getWarpById = async (id) => {
  const warp = await getWarpDocument(id);
  return formatWarpDetail(warp);
};

const createWarp = async (data, userId) => {
  const [towelType, color] = await Promise.all([
    resolveTowelType(data.towelTypeId),
    resolveWarpColor(data.colorId),
  ]);

  let wrapStock = null;
  if (data.wrapStockId) {
    wrapStock = await WrapStock.findById(toObjectId(data.wrapStockId, "wrapStockId"));
    if (!wrapStock) throw new AppError("Wrap stock not found", 404);
    if (wrapStock.status !== "available") {
      throw new AppError("Selected wrap is not available", 400);
    }
  }

  const payload = {
    towelTypeId: towelType._id,
    towelTypeName: towelType.name,
    colorId: color._id,
    colorName: color.name,
    weight: data.weight || (wrapStock ? wrapStock.weight : null),
    length: data.length || (wrapStock ? wrapStock.meter : null),
    targetTowels: data.targetTowels,
    notes: data.notes ?? "",
    status: "active",
    createdBy: userId,
    updatedBy: userId,
  };

  if (wrapStock) {
    payload.beamNumber = wrapStock.beamNumber || null;
    payload.warpNumber = wrapStock.beamNumber || null;
  } else {
    payload.beamNumber = null;
    payload.warpNumber = null;
  }

  if (!payload.length) {
    throw new AppError("length is required", 400);
  }

  try {
    const warpId = await mongoose.connection.transaction(async session => {
      const [warp] = await Warp.create([payload], { session });
      if (wrapStock) {
        const result = await WrapStock.updateOne(
          { _id: wrapStock._id, status: "available" },
          { $set: { status: "in-use", assignedWarpId: warp._id, updatedBy: userId } },
          { session }
        );
        if (!result.matchedCount) throw new AppError("Wrap availability changed", 409);
      }
      return warp._id;
    });
    const populated = await Warp.findById(warpId).populate(warpPopulate);
    return formatWarpDetail(populated);
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError("A warp with this warp number already exists", 409);
    }
    throw error;
  }
};

const assignWarp = async (id, data, userId) => {
  await mongoose.connection.transaction(async session => {
    const warp = await Warp.findById(toObjectId(id, "warp id")).session(session);
    if (!warp) throw new AppError("Warp not found", 404);
    if (warp.status !== "active") {
      throw new AppError("Only active warps can be assigned", 400);
    }
    if (warp.assignedMachineId) {
      throw new AppError("Warp is already assigned; use transfer instead", 400);
    }

    const { worker, machine } = await resolveWorkerMachine(
      data.workerId,
      data.machineNumber
    );
    await assertMachineAvailable(machine._id, null, session);

    const assignedAt = new Date();
    warp.assignedWorkerId = worker._id;
    warp.assignedMachineId = machine._id;
    warp.assignedMachineNumber = machine.machineNumber;
    warp.assignedAt = assignedAt;
    warp.assignmentHistory.push({
      workerId: worker._id,
      machineId: machine._id,
      machineNumber: machine.machineNumber,
      action: "assigned",
      assignedAt,
      assignedBy: userId,
    });
    warp.updatedBy = userId;

    await warp.save({ session });
  });
  return getWarpById(id);
};

const transferWarp = async (id, data, userId) => {
  await mongoose.connection.transaction(async session => {
    const warp = await Warp.findById(toObjectId(id, "warp id")).session(session);
    if (!warp) throw new AppError("Warp not found", 404);
    if (warp.status !== "active") {
      throw new AppError("Only active warps can be transferred", 400);
    }
    if (!warp.assignedWorkerId || !warp.assignedMachineId) {
      throw new AppError("Warp must be assigned before it can be transferred", 400);
    }

    const { worker: toWorker, machine: toMachine } = await resolveWorkerMachine(
      data.toWorkerId,
      data.toMachineNumber
    );
    await assertMachineAvailable(toMachine._id, warp._id, session);

    const transferredAt = new Date();

    warp.transferHistory.push({
      fromWorkerId: warp.assignedWorkerId,
      fromMachineId: warp.assignedMachineId,
      fromMachineNumber: warp.assignedMachineNumber,
      toWorkerId: toWorker._id,
      toMachineId: toMachine._id,
      toMachineNumber: toMachine.machineNumber,
      reason: data.reason,
      transferredAt,
      transferredBy: userId,
    });

    warp.assignedWorkerId = toWorker._id;
    warp.assignedMachineId = toMachine._id;
    warp.assignedMachineNumber = toMachine.machineNumber;
    warp.assignedAt = transferredAt;
    warp.assignmentHistory.push({
      workerId: toWorker._id,
      machineId: toMachine._id,
      machineNumber: toMachine.machineNumber,
      action: "transferred",
      assignedAt: transferredAt,
      assignedBy: userId,
    });
    warp.updatedBy = userId;

    await warp.save({ session });
  });
  return getWarpById(id);
};

const updateWarp = async (id, data, userId) => {
  const warp = await Warp.findById(toObjectId(id, "warp id"));
  if (!warp) throw new AppError("Warp not found", 404);
  if (warp.status === "completed") throw new AppError("Cannot edit a completed warp", 400);

  if (data.colorId) {
    const color = await resolveWarpColor(data.colorId);
    warp.colorId = color._id;
    warp.colorName = color.name;
  }
  if (data.targetTowels !== undefined) warp.targetTowels = data.targetTowels;
  if (data.beamNumber !== undefined) warp.beamNumber = data.beamNumber;
  if (data.length !== undefined) warp.length = data.length;
  if (data.notes !== undefined) warp.notes = data.notes;
  warp.updatedBy = userId;

  await warp.save();
  return getWarpById(warp._id);
};

const completeWarp = async (id, data, userId) => {
  await mongoose.connection.transaction(async session => {
    const warp = await Warp.findById(toObjectId(id, "warp id")).session(session);
    if (!warp) throw new AppError("Warp not found", 404);
    if (warp.status !== "active") {
      throw new AppError("Only active warps can be completed", 400);
    }

    warp.status = "completed";
    warp.completedAt = data.completedDate;
    if (data.completionReason) warp.completionReason = data.completionReason;
    if (data.shortageQuantity !== undefined) warp.shortageQuantity = data.shortageQuantity;
    warp.completionNotes = data.notes ?? "";
    warp.assignedWorkerId = null;
    warp.assignedMachineId = null;
    warp.assignedMachineNumber = null;
    warp.assignedAt = null;
    warp.updatedBy = userId;

    await warp.save({session});

    // Mark linked wrap stock as consumed
    await WrapStock.findOneAndUpdate(
      { assignedWarpId: warp._id, status: "in-use" },
      { status: "consumed", updatedBy: userId }, {session}
    );

  });
  return getWarpById(id);
};

module.exports = {
  listWarps,
  getWarpById,
  createWarp,
  updateWarp,
  assignWarp,
  transferWarp,
  completeWarp,
};

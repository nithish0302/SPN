const workerService = require("../services/worker.service");
const asyncHandler = require("../utils/asyncHandler");

const listWorkers = asyncHandler(async (req, res) => {
  const workers = await workerService.listWorkers(req.validated.query);
  res.json({ success: true, data: workers });
});

const getWorker = asyncHandler(async (req, res) => {
  const worker = await workerService.getWorkerById(req.params.id);
  res.json({ success: true, data: worker });
});

const createWorker = asyncHandler(async (req, res) => {
  const worker = await workerService.createWorker(
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: worker });
});

const updateWorker = asyncHandler(async (req, res) => {
  const worker = await workerService.updateWorker(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: worker });
});

const setWorkerStatus = asyncHandler(async (req, res) => {
  const worker = await workerService.setWorkerStatus(
    req.params.id,
    req.validated.body.isActive,
    req.user._id
  );
  res.json({ success: true, data: worker });
});

const listMachines = asyncHandler(async (req, res) => {
  const machines = await workerService.listMachines(req.params.id);
  res.json({ success: true, data: machines });
});

const createMachine = asyncHandler(async (req, res) => {
  const machine = await workerService.createMachine(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: machine });
});

const updateMachine = asyncHandler(async (req, res) => {
  const machine = await workerService.updateMachine(
    req.params.id,
    req.params.machineId,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: machine });
});

const listWorkerRates = asyncHandler(async (req, res) => {
  const rates = await workerService.listWorkerRates(req.params.id);
  res.json({ success: true, data: rates });
});

const addWorkerRate = asyncHandler(async (req, res) => {
  const rate = await workerService.addWorkerRate(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.status(201).json({ success: true, data: rate });
});

const deleteWorker = asyncHandler(async (req, res) => {
  await workerService.deleteWorker(req.params.id);
  res.json({ success: true, message: "Worker deleted successfully" });
});

const deleteMachine = asyncHandler(async (req, res) => {
  await workerService.deleteMachine(req.params.id, req.params.machineId);
  res.json({ success: true, message: "Machine deleted successfully" });
});

const getWorkerEarnings = asyncHandler(async (req, res) => {
  const earnings = await workerService.getWorkerEarnings(req.params.id);
  res.json({ success: true, data: earnings });
});

module.exports = {
  listWorkers,
  getWorker,
  createWorker,
  updateWorker,
  setWorkerStatus,
  listMachines,
  createMachine,
  updateMachine,
  listWorkerRates,
  addWorkerRate,
  deleteWorker,
  deleteMachine,
  getWorkerEarnings,
};

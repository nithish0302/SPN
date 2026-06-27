const express = require("express");
const workerController = require("../controllers/worker.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateWorker,
  validateUpdateWorker,
  validateWorkerQuery,
  validateCreateMachine,
  validateUpdateMachine,
  validateCreateWorkerRate,
  validateStatusToggle,
} = require("../validators/worker.validator");

const router = express.Router();

// ── List / Get ────────────────────────────────────────────────────────
router.get("/", validate(validateWorkerQuery, "query"), workerController.listWorkers);
router.get("/:id", workerController.getWorker);
router.get("/:id/earnings", workerController.getWorkerEarnings);
router.get("/:id/machines", workerController.listMachines);
router.get("/:id/rates", workerController.listWorkerRates);

// ── Create ────────────────────────────────────────────────────────────
router.post("/", requireUser, requireAdmin, validate(validateCreateWorker, "body"), workerController.createWorker);
router.post("/:id/machines", requireUser, requireAdmin, validate(validateCreateMachine, "body"), workerController.createMachine);
router.post("/:id/rates", requireUser, requireAdmin, validate(validateCreateWorkerRate, "body"), workerController.addWorkerRate);

// ── Update ────────────────────────────────────────────────────────────
router.patch("/:id", requireUser, requireAdmin, validate(validateUpdateWorker, "body"), workerController.updateWorker);
router.patch("/:id/status", requireUser, requireAdmin, validate(validateStatusToggle, "body"), workerController.setWorkerStatus);
router.patch("/:id/machines/:machineId", requireUser, requireAdmin, validate(validateUpdateMachine, "body"), workerController.updateMachine);

// ── Delete ────────────────────────────────────────────────────────────
router.delete("/:id", requireUser, requireAdmin, workerController.deleteWorker);
router.delete("/:id/machines/:machineId", requireUser, requireAdmin, workerController.deleteMachine);

module.exports = router;

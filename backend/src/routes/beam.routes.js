const express = require("express");
const Beam = require("../models/Beam");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const router = express.Router();
router.use(require("../middleware/requireUser"));
const requireAdmin = require("../middleware/requireAdmin");

// GET /api/beams — all beams
router.get("/", asyncHandler(async (req, res) => {
  const beams = await Beam.find().sort({ beamNumber: 1 });
  res.json({ success: true, data: beams });
}));

// GET /api/beams/available — only available beams
router.get("/available", asyncHandler(async (req, res) => {
  const beams = await Beam.find({ status: "available" }).sort({ beamNumber: 1 });
  res.json({ success: true, data: beams });
}));

// POST /api/beams — create beam
router.post("/", requireAdmin, asyncHandler(async (req, res) => {
  const { beamNumber, notes } = req.body;
  if (!beamNumber || !beamNumber.trim()) {
    throw new AppError("Beam number is required", 400);
  }
  try {
    const beam = await Beam.create({ beamNumber: beamNumber.trim(), notes: notes || "" });
    res.status(201).json({ success: true, data: beam });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError("A beam with this number already exists", 409);
    }
    throw err;
  }
}));

// PUT /api/beams/:id — update beam status, beamNumber, or notes
router.put("/:id", requireAdmin, asyncHandler(async (req, res) => {
  const { status, notes, beamNumber } = req.body;
  const beam = await Beam.findById(req.params.id);
  if (!beam) throw new AppError("Beam not found", 404);
  if (status !== undefined) beam.status = status;
  if (notes !== undefined) beam.notes = notes;
  if (beamNumber !== undefined) {
    if (!beamNumber.trim()) throw new AppError("Beam number cannot be empty", 400);
    beam.beamNumber = beamNumber.trim();
  }
  try {
    await beam.save();
    res.json({ success: true, data: beam });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError("A beam with this number already exists", 409);
    }
    throw err;
  }
}));

// DELETE /api/beams/:id — only if status = 'available'
router.delete("/:id", requireAdmin, asyncHandler(async (req, res) => {
  const beam = await Beam.findById(req.params.id);
  if (!beam) throw new AppError("Beam not found", 404);
  if (beam.status === "in-use") {
    throw new AppError("Cannot delete beam that is currently in use.", 400);
  }
  const deleted = await Beam.deleteOne({ _id: beam._id, status: "available" });
  if (!deleted.deletedCount) throw new AppError("Beam availability changed", 409);
  res.json({ success: true, message: "Beam deleted" });
}));

module.exports = router;

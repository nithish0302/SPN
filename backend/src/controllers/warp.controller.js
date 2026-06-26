const warpService = require("../services/warp.service");
const asyncHandler = require("../utils/asyncHandler");

const listWarps = asyncHandler(async (req, res) => {
  const warps = await warpService.listWarps(req.validated.query);
  res.json({ success: true, data: warps });
});

const getWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.getWarpById(req.params.id);
  res.json({ success: true, data: warp });
});

const createWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.createWarp(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: warp });
});

const updateWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.updateWarp(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: warp });
});

const assignWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.assignWarp(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: warp });
});

const transferWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.transferWarp(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: warp });
});

const completeWarp = asyncHandler(async (req, res) => {
  const warp = await warpService.completeWarp(
    req.params.id,
    req.validated.body,
    req.user._id
  );
  res.json({ success: true, data: warp });
});

module.exports = {
  listWarps,
  getWarp,
  createWarp,
  updateWarp,
  assignWarp,
  transferWarp,
  completeWarp,
};

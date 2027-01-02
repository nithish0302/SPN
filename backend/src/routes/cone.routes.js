const express = require("express");
const coneController = require("../controllers/cone.controller");
const validate = require("../validators/validate");
const { validateConeReceipt, validateConeIssue, validateReturnForWarp, validateAddForWarp } = require("../validators/cone.validator");

const router = express.Router();
router.use(require("../middleware/requireUser"));

router.get("/", coneController.getConeStocks);
router.get("/issued-for-warp/:warpId", coneController.getConeIssuedForWarp);

router.post(
  "/return-for-warp",
  validate(validateReturnForWarp, "body"),
  coneController.returnForWarp
);

router.post(
  "/add-for-warp",
  validate(validateAddForWarp, "body"),
  coneController.addForWarp
);

router.post("/issue-pair", require("../utils/asyncHandler")(async (req, res) => {
  const rows = req.body?.rows;
  if (!Array.isArray(rows) || rows.length !== 2) return res.status(400).json({ message: "Two colors required" });
  const checked = rows.map(row => validateConeIssue(row || {}));
  if (checked.some(r => !r.valid)) return res.status(400).json({ message: "Invalid issue details" });
  const data = await require("../services/cone.service").recordPair(
    checked.map((r,i) => ({ ...r.value, colorId: rows[i].colorId })), req.user._id, req.get("Idempotency-Key")
  );
  res.status(201).json({ success: true, data });
}));

router.get("/:colorId", coneController.getConeStockByColorId);

router.post(
  "/:colorId/receipt",
  validate(validateConeReceipt, "body"),
  coneController.recordReceipt
);

router.post(
  "/:colorId/issue",
  validate(validateConeIssue, "body"),
  coneController.recordIssue
);

module.exports = router;

const express = require("express");
const settingsController = require("../controllers/settings.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);

router.get("/", settingsController.getSettingsController);
router.put("/", requireAdmin, settingsController.updateSettingsController);

module.exports = router;

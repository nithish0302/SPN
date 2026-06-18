const express = require("express");
const settingController = require("../controllers/setting.controller");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");
const validate = require("../validators/validate");
const {
  validateCreateSetting,
  validateUpdateSetting,
} = require("../validators/setting.validator");

const router = express.Router();

router.get("/active", settingController.getActiveSetting);

router.get("/", settingController.listSettings);

router.get("/:id", settingController.getSetting);

router.post(
  "/",
  requireUser,
  validate(validateCreateSetting, "body"),
  settingController.createSetting
);

router.patch(
  "/:id",
  requireUser,
  validate(validateUpdateSetting, "body"),
  settingController.updateSetting
);

router.patch("/:id/activate", requireUser, settingController.activateSetting);

module.exports = router;

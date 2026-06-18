const express = require("express");
const { loginController, getMeController } = require("../controllers/auth.controller");
const { validateLogin } = require("../validators/auth.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

router.post("/login", validate(validateLogin, "body"), loginController);

// Logout is purely handled client-side by deleting the JWT
router.post("/logout", (req, res) => {
  res.json({ success: true, message: "Logged out successfully" });
});

router.get("/me", requireUser, getMeController);

module.exports = router;

const express = require("express");
const { loginController, getMeController } = require("../controllers/auth.controller");
const { validateLogin } = require("../validators/auth.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

// Per-process cap on failed logins. Bound the map even on a long-running server.
const failures = new Map();
function limitLogin(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const entry = failures.get(key);
  if (entry && entry.until > now && entry.count >= 15) {
    res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
    return res.status(429).json({ success: false, message: "Too many attempts. Try again later." });
  }
  res.once("finish", () => {
    if (res.statusCode === 200) return failures.delete(key);
    if (res.statusCode !== 401) return;
    const current = failures.get(key);
    if (current && current.until > now) current.count++;
    else {
      if (failures.size >= 5000) failures.delete(failures.keys().next().value);
      failures.set(key, { count: 1, until: now + 60000 });
    }
  });
  next();
}

router.post("/login", limitLogin, validate(validateLogin, "body"), loginController);

// Logout is purely handled client-side by deleting the JWT
router.post("/logout", (req, res) => {
  res.json({ success: true, message: "Logged out successfully" });
});

router.get("/me", requireUser, getMeController);

module.exports = router;

const express = require("express");
const {
  listUsersController,
  getUserByIdController,
  createUserController,
  updateUserController,
  resetPasswordController,
} = require("../controllers/user.controller");
const {
  validateUserQuery,
  validateCreateUser,
  validateUpdateUser,
  validateResetPassword,
} = require("../validators/user.validator");
const validate = require("../validators/validate");
const requireUser = require("../middleware/requireUser");
const requireAdmin = require("../middleware/requireAdmin");

const router = express.Router();

router.use(requireUser);
router.use(requireAdmin);

router.get("/", validate(validateUserQuery, "query"), listUsersController);
router.get("/:id", getUserByIdController);

router.post("/", validate(validateCreateUser, "body"), createUserController);
router.patch("/:id", validate(validateUpdateUser, "body"), updateUserController);
router.patch("/:id/reset-password", validate(validateResetPassword, "body"), resetPasswordController);

module.exports = router;

const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

const requireAdmin = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new AppError("Authentication required before authorization", 401);
  }

  if (req.user.role !== "admin") {
    throw new AppError("Forbidden. Admin access required.", 403);
  }

  next();
});

module.exports = requireAdmin;

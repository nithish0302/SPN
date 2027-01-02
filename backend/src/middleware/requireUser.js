const { User } = require("../models");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { verifyToken } = require("../utils/auth");

const requireUser = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith("Bearer")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    throw new AppError("Not authorized to access this route. Missing token.", 401);
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    throw new AppError("Not authorized to access this route. Invalid token.", 401);
  }

  const user = await User.findOne({ _id: decoded.id, isActive: true }).select(
    "_id name username role sessionVersion"
  );

  if (!user || (decoded.version ?? 0) !== user.sessionVersion) {
    throw new AppError("The user belonging to this token does no longer exist or is inactive.", 401);
  }

  req.user = { _id: user._id, name: user.name, username: user.username, role: user.role };
  next();
});

module.exports = requireUser;

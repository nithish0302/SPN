const { User } = require("../models");
const AppError = require("../utils/AppError");
const { comparePassword, generateToken } = require("../utils/auth");

const loginUser = async (data) => {
  const { username, password } = data;

  const user = await User.findOne({ username }).select("+passwordHash");
  if (!user || !user.isActive) {
    throw new AppError("Invalid credentials or inactive user", 401);
  }

  const isMatch = await comparePassword(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid credentials or inactive user", 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = generateToken(user._id, user.role, user.sessionVersion);

  return {
    token,
    user: {
      _id: user._id,
      name: user.name,
      username: user.username,
      role: user.role,
      lastLoginAt: user.lastLoginAt,
    },
  };
};

module.exports = {
  loginUser,
};

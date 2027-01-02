const { User } = require("../models");
const AppError = require("../utils/AppError");
const { hashPassword } = require("../utils/auth");
const { toObjectId } = require("../utils/mongooseHelpers");

const listUsers = async (filters = {}) => {
  const query = {};
  if (filters.role) query.role = filters.role;
  if (filters.isActive !== undefined) query.isActive = filters.isActive;

  return User.find(query)
    .select("-passwordHash")
    .sort({ role: 1, name: 1 })
    .populate("updatedBy", "name username");
};

const getUserById = async (id) => {
  const user = await User.findById(toObjectId(id, "user id")).select("-passwordHash").populate("updatedBy", "name username");
  if (!user) throw new AppError("User not found", 404);
  return user;
};

const createUser = async (data, adminId) => {
  const existing = await User.findOne({ username: data.username });
  if (existing) throw new AppError("Username already exists", 400);

  const hashedPassword = await hashPassword(data.password);

  const [user] = await User.create([{
    name: data.name,
    username: data.username,
    passwordHash: hashedPassword,
    role: data.role,
    isActive: data.isActive !== undefined ? data.isActive : true,
    updatedBy: adminId,
  }]);

  return getUserById(user._id);
};

const updateUser = async (id, data, adminId) => {
  const user = await User.findById(toObjectId(id, "user id"));
  if (!user) throw new AppError("User not found", 404);

  if (data.username && data.username !== user.username) {
    const existing = await User.findOne({ username: data.username });
    if (existing) throw new AppError("Username already exists", 400);
  }

  if (data.name !== undefined) user.name = data.name;
  if (data.username !== undefined) user.username = data.username;
  if (data.role !== undefined) user.role = data.role;
  if (data.isActive !== undefined) {
    if (user.isActive && !data.isActive) user.sessionVersion += 1;
    user.isActive = data.isActive;
  }

  user.updatedBy = adminId;

  await user.save();
  return getUserById(user._id);
};

const resetUserPassword = async (id, newPassword, adminId) => {
  const user = await User.findById(toObjectId(id, "user id"));
  if (!user) throw new AppError("User not found", 404);

  user.passwordHash = await hashPassword(newPassword);
  user.sessionVersion += 1;
  user.updatedBy = adminId;
  await user.save();

  return { message: "Password reset successfully" };
};

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  resetUserPassword,
};

const {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  resetUserPassword,
} = require("../services/user.service");
const asyncHandler = require("../utils/asyncHandler");

const listUsersController = asyncHandler(async (req, res) => {
  const result = await listUsers(req.validated.query);
  res.json({ success: true, data: result });
});

const getUserByIdController = asyncHandler(async (req, res) => {
  const result = await getUserById(req.params.id);
  res.json({ success: true, data: result });
});

const createUserController = asyncHandler(async (req, res) => {
  const result = await createUser(req.validated.body, req.user._id);
  res.status(201).json({ success: true, data: result });
});

const updateUserController = asyncHandler(async (req, res) => {
  const result = await updateUser(req.params.id, req.validated.body, req.user._id);
  res.json({ success: true, data: result });
});

const resetPasswordController = asyncHandler(async (req, res) => {
  const result = await resetUserPassword(req.params.id, req.validated.body.newPassword, req.user._id);
  res.json({ success: true, data: result });
});

module.exports = {
  listUsersController,
  getUserByIdController,
  createUserController,
  updateUserController,
  resetPasswordController,
};

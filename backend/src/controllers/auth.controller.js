const { loginUser } = require("../services/auth.service");
const asyncHandler = require("../utils/asyncHandler");

const loginController = asyncHandler(async (req, res) => {
  const result = await loginUser(req.validated.body);
  res.json({ success: true, data: result });
});

const getMeController = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

module.exports = {
  loginController,
  getMeController,
};

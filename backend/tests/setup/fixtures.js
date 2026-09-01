const bcrypt = require("bcryptjs");
const { generateToken } = require("../../src/utils/auth");
const {
  User,
  Customer,
  TowelType,
  Color,
  Worker,
  Machine,
} = require("../../src/models");

const createAdminUser = async (overrides = {}) => {
  const passwordHash = await bcrypt.hash("Password123!", 10);
  const user = await User.create({
    name: "Test Admin",
    username: "testadmin",
    passwordHash,
    role: "admin",
    isActive: true,
    ...overrides,
  });
  const token = generateToken(user._id, user.role);
  return { user, token };
};

const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

const createTowelType = async (userId, overrides = {}) =>
  TowelType.create({
    name: "Cotton",
    requiresWarpNumber: false,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
    ...overrides,
  });

const createColor = async (userId, overrides = {}) =>
  Color.create({
    name: "White",
    colorType: "cone",
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
    ...overrides,
  });

const createCustomer = async (userId, overrides = {}) =>
  Customer.create({
    name: `Customer ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
    ...overrides,
  });

const createWorker = async (userId, overrides = {}) =>
  Worker.create({
    name: `Worker ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
    ...overrides,
  });

const createMachine = async (userId, workerId, overrides = {}) =>
  Machine.create({
    workerId,
    machineNumber: `M-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    isActive: true,
    createdBy: userId,
    updatedBy: userId,
    ...overrides,
  });

module.exports = {
  createAdminUser,
  authHeader,
  createTowelType,
  createColor,
  createCustomer,
  createWorker,
  createMachine,
};

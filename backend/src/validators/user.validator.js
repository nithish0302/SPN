const { isValidObjectId } = require("../utils/mongooseHelpers");
const { enums } = require("../models/common");

const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const validateUserQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.role !== undefined) {
    if (!enums.userRole.includes(query.role)) {
      errors.push(`role must be one of: ${enums.userRole.join(", ")}`);
    } else {
      value.role = query.role;
    }
  }

  if (query.isActive !== undefined) {
    value.isActive = query.isActive === "true";
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateCreateUser = (body) => {
  const errors = [];
  const value = {};

  if (!body.name || trimString(body.name) === "") {
    errors.push("name is required");
  } else {
    value.name = trimString(body.name);
  }

  if (!body.username || trimString(body.username) === "") {
    errors.push("username is required");
  } else {
    value.username = trimString(body.username).toLowerCase();
  }

  if (!body.password || trimString(body.password) === "") {
    errors.push("password is required");
  } else if (body.password.length < 6) {
    errors.push("password must be at least 6 characters");
  } else {
    value.password = body.password;
  }

  if (body.role !== undefined) {
    if (!enums.userRole.includes(body.role)) {
      errors.push(`role must be one of: ${enums.userRole.join(", ")}`);
    } else {
      value.role = body.role;
    }
  } else {
    value.role = "admin";
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateUpdateUser = (body) => {
  const errors = [];
  const value = {};

  if (body.name !== undefined) {
    if (trimString(body.name) === "") errors.push("name cannot be empty");
    else value.name = trimString(body.name);
  }

  if (body.username !== undefined) {
    if (trimString(body.username) === "") errors.push("username cannot be empty");
    else value.username = trimString(body.username).toLowerCase();
  }

  if (body.role !== undefined) {
    if (!enums.userRole.includes(body.role)) {
      errors.push(`role must be one of: ${enums.userRole.join(", ")}`);
    } else {
      value.role = body.role;
    }
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateResetPassword = (body) => {
  const errors = [];
  const value = {};

  if (!body.newPassword || trimString(body.newPassword) === "") {
    errors.push("newPassword is required");
  } else if (body.newPassword.length < 6) {
    errors.push("password must be at least 6 characters");
  } else {
    value.newPassword = body.newPassword;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateUserQuery,
  validateCreateUser,
  validateUpdateUser,
  validateResetPassword,
};

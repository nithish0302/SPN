const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validatePositiveNumber = (value, fieldName, errors, { required = true } = {}) => {
  if (value === undefined || value === null) {
    if (required) errors.push(`${fieldName} is required`);
    return null;
  }
  const num = Number(value);
  if (Number.isNaN(num) || num <= 0) {
    errors.push(`${fieldName} must be a number greater than 0`);
    return null;
  }
  return num;
};

const validateNonNegativeNumber = (value, fieldName, errors, { required = true } = {}) => {
  if (value === undefined || value === null) {
    if (required) errors.push(`${fieldName} is required`);
    return null;
  }
  const num = Number(value);
  if (Number.isNaN(num) || num < 0) {
    errors.push(`${fieldName} must be a number greater than or equal to 0`);
    return null;
  }
  return num;
};

const validateObjectIdField = (value, fieldName, errors, { required = true } = {}) => {
  if (value === undefined || value === null || value === "") {
    if (required) errors.push(`${fieldName} is required`);
    return null;
  }
  if (!isValidObjectId(value)) {
    errors.push(`${fieldName} must be a valid id`);
    return null;
  }
  return value;
};

const validateConeReceipt = (body) => {
  const errors = [];
  const netWeight = validatePositiveNumber(body.netWeight, "netWeight", errors);

  const value = { netWeight };

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) || "";
    if (notes.length > 500) {
      errors.push("notes must be at most 500 characters");
    } else {
      value.notes = notes;
    }
  }

  if (!errors.length) {
    return {
      valid: true,
      value,
    };
  }

  return { valid: false, errors };
};

const validateConeIssue = (body) => {
  const errors = [];
  const workerId = validateObjectIdField(body.workerId, "workerId", errors);
  const netWeight = validatePositiveNumber(body.netWeight, "netWeight", errors);
  const warpId = validateObjectIdField(body.warpId, "warpId", errors, { required: false });

  const value = { workerId, netWeight };
  if (warpId) value.warpId = warpId;

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) || "";
    if (notes.length > 500) {
      errors.push("notes must be at most 500 characters");
    } else {
      value.notes = notes;
    }
  }

  if (body.override) {
    const overrideReason = trimString(body.override.reason) || "";
    value.override = { reason: overrideReason };
  }

  if (!errors.length) {
    return { valid: true, value };
  }

  return { valid: false, errors };
};

const validateReturnForWarp = (body) => {
  const errors = [];
  const warpId = validateObjectIdField(body.warpId, "warpId", errors);
  
  let colorName = trimString(body.colorName);
  if (!colorName) {
    errors.push("colorName is required");
  }

  const quantityKg = validatePositiveNumber(body.quantityKg, "quantityKg", errors);

  const value = { warpId, colorName, quantityKg };
  if (typeof colorName !== "string" || !Number.isFinite(quantityKg)) errors.push("Invalid movement");
  if (body.targetWarpId) {
    value.targetWarpId = validateObjectIdField(body.targetWarpId, "targetWarpId", errors);
    if (String(value.targetWarpId) === String(warpId)) errors.push("Choose a different assignment");
  }
  value.returnToStock = body.returnToStock === true;
  if (value.returnToStock && value.targetWarpId) errors.push("Choose one destination");

  if (body.movementDate) {
    const d = new Date(body.movementDate);
    if (isNaN(d.getTime())) {
      errors.push("movementDate must be a valid date");
    } else {
      value.movementDate = d;
    }
  }

  if (!errors.length) {
    return { valid: true, value };
  }
  return { valid: false, errors };
};

const validateAddForWarp = (body) => {
  // It uses the same validation logic as return
  return validateReturnForWarp(body);
};

module.exports = {
  validateConeReceipt,
  validateConeIssue,
  validateReturnForWarp,
  validateAddForWarp,
};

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
  const grossWeight = validatePositiveNumber(body.grossWeight, "grossWeight", errors);
  const cardboardWeight = validateNonNegativeNumber(body.cardboardWeight, "cardboardWeight", errors);

  if (!errors.length) {
    return {
      valid: true,
      value: { grossWeight, cardboardWeight },
    };
  }

  return { valid: false, errors };
};

const validateConeIssue = (body) => {
  const errors = [];
  const workerId = validateObjectIdField(body.workerId, "workerId", errors);
  const netWeight = validatePositiveNumber(body.netWeight, "netWeight", errors);

  const value = { workerId, netWeight };

  if (body.override) {
    const overrideReason = trimString(body.override.reason) || "";
    value.override = { reason: overrideReason };
  }

  if (!errors.length) {
    return { valid: true, value };
  }

  return { valid: false, errors };
};

module.exports = {
  validateConeReceipt,
  validateConeIssue,
};

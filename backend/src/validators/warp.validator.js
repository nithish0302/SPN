const { enums } = require("../models/common");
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

const validateCreateWarp = (body) => {
  const errors = [];
  const towelTypeId = validateObjectIdField(body.towelTypeId, "towelTypeId", errors);
  const colorId = validateObjectIdField(body.colorId, "colorId", errors);
  const weight = validatePositiveNumber(body.weight, "weight", errors);
  const length = validatePositiveNumber(body.length, "length", errors);

  const value = {};

  if (body.warpNumber !== undefined && body.warpNumber !== null && body.warpNumber !== "") {
    const warpNumber = trimString(body.warpNumber);
    if (warpNumber.length > 50) errors.push("warpNumber must be at most 50 characters");
    else value.warpNumber = warpNumber;
  }

  if (body.beamNumber !== undefined && body.beamNumber !== null && body.beamNumber !== "") {
    const beamNumber = trimString(body.beamNumber);
    if (beamNumber.length > 50) errors.push("beamNumber must be at most 50 characters");
    else value.beamNumber = beamNumber;
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (!errors.length) {
    return {
      valid: true,
      value: {
        towelTypeId,
        colorId,
        weight,
        length,
        ...value,
      },
    };
  }

  return { valid: false, errors };
};

const validateAssignWarp = (body) => {
  const errors = [];
  const workerId = validateObjectIdField(body.workerId, "workerId", errors);
  const machineNumber = trimString(body.machineNumber);

  if (!machineNumber) errors.push("machineNumber is required");
  else if (machineNumber.length > 50) {
    errors.push("machineNumber must be at most 50 characters");
  }

  if (!errors.length) {
    return { valid: true, value: { workerId, machineNumber } };
  }

  return { valid: false, errors };
};

const validateTransferWarp = (body) => {
  const errors = [];
  const toWorkerId = validateObjectIdField(body.toWorkerId, "toWorkerId", errors);
  const toMachineNumber = trimString(body.toMachineNumber);

  if (!toMachineNumber) errors.push("toMachineNumber is required");
  else if (toMachineNumber.length > 50) {
    errors.push("toMachineNumber must be at most 50 characters");
  }

  if (!errors.length) {
    return { valid: true, value: { toWorkerId, toMachineNumber } };
  }

  return { valid: false, errors };
};

const validateCompleteWarp = (body) => {
  const errors = [];
  const value = {};

  if (body.completedDate !== undefined && body.completedDate !== null && body.completedDate !== "") {
    const completedDate = new Date(body.completedDate);
    if (Number.isNaN(completedDate.getTime())) {
      errors.push("completedDate must be a valid date");
    } else {
      value.completedDate = completedDate;
    }
  } else {
    value.completedDate = new Date();
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateWarpQuery = (query) => {
  const errors = [];
  const value = {};

  const idFields = [
    ["workerId", "workerId"],
    ["machineId", "machineId"],
    ["colorId", "colorId"],
    ["towelTypeId", "towelTypeId"],
  ];

  for (const [key, label] of idFields) {
    if (query[key] !== undefined) {
      if (!isValidObjectId(query[key])) {
        errors.push(`${label} must be a valid id`);
      } else {
        value[key] = query[key];
      }
    }
  }

  if (query.status !== undefined) {
    const status = trimString(query.status)?.toLowerCase();
    if (!enums.warpStatus.includes(status)) {
      errors.push(`status must be one of: ${enums.warpStatus.join(", ")}`);
    } else {
      value.status = status;
    }
  }

  if (query.search !== undefined) {
    const search = trimString(query.search);
    if (search) value.search = search;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateCreateWarp,
  validateAssignWarp,
  validateTransferWarp,
  validateCompleteWarp,
  validateWarpQuery,
};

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
  const weight = validatePositiveNumber(body.weight, "weight", errors, { required: false });
  const length = validatePositiveNumber(body.length, "length", errors, { required: false });
  const targetTowels = validatePositiveNumber(body.targetTowels, "targetTowels", errors);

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

  if (body.wrapStockId !== undefined && body.wrapStockId !== null && body.wrapStockId !== "") {
    if (!isValidObjectId(body.wrapStockId)) errors.push("wrapStockId must be a valid id");
    else value.wrapStockId = body.wrapStockId;
  }

  if (!errors.length) {
    return {
      valid: true,
      value: {
        towelTypeId,
        colorId,
        weight,
        length,
        targetTowels,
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
  const reason = trimString(body.reason);

  if (!toMachineNumber) errors.push("toMachineNumber is required");
  else if (toMachineNumber.length > 50) {
    errors.push("toMachineNumber must be at most 50 characters");
  }

  if (!reason) errors.push("reason is required for warp transfer");
  else if (reason.length > 500) {
    errors.push("reason must be at most 500 characters");
  }

  if (!errors.length) {
    return { valid: true, value: { toWorkerId, toMachineNumber, reason } };
  }

  return { valid: false, errors };
};

const validateUpdateWarp = (body) => {
  const errors = [];
  const value = {};

  if (body.colorId !== undefined && body.colorId !== null && body.colorId !== "") {
    if (!isValidObjectId(body.colorId)) errors.push("colorId must be a valid id");
    else value.colorId = body.colorId;
  }

  if (body.targetTowels !== undefined) {
    const n = Number(body.targetTowels);
    if (Number.isNaN(n) || n <= 0) errors.push("targetTowels must be a number greater than 0");
    else value.targetTowels = n;
  }

  if (body.beamNumber !== undefined && body.beamNumber !== null && body.beamNumber !== "") {
    const beamNumber = trimString(body.beamNumber);
    if (beamNumber.length > 50) errors.push("beamNumber must be at most 50 characters");
    else value.beamNumber = beamNumber;
  }

  if (body.length !== undefined) {
    const n = Number(body.length);
    if (Number.isNaN(n) || n <= 0) errors.push("length must be a number greater than 0");
    else value.length = n;
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (!Object.keys(value).length) errors.push("at least one field must be provided");

  return errors.length ? { valid: false, errors } : { valid: true, value };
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

  if (body.completionReason !== undefined && body.completionReason !== null && body.completionReason !== "") {
    const r = trimString(body.completionReason);
    if (r.length > 500) errors.push("completionReason must be at most 500 characters");
    else value.completionReason = r;
  }

  if (body.shortageQuantity !== undefined && body.shortageQuantity !== null && body.shortageQuantity !== "") {
    const sq = Number(body.shortageQuantity);
    if (Number.isNaN(sq) || sq < 0 || !Number.isInteger(sq)) {
      errors.push("shortageQuantity must be a positive integer");
    } else {
      value.shortageQuantity = sq;
    }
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
  validateUpdateWarp,
  validateAssignWarp,
  validateTransferWarp,
  validateCompleteWarp,
  validateWarpQuery,
};

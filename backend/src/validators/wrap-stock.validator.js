const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateCreateWrapStock = (body) => {
  const errors = [];
  const value = {};

  if (!body.towelTypeId) errors.push("towelTypeId is required");
  else if (!isValidObjectId(body.towelTypeId)) errors.push("towelTypeId must be a valid id");
  else value.towelTypeId = body.towelTypeId;

  if (!body.colorId) errors.push("colorId is required");
  else if (!isValidObjectId(body.colorId)) errors.push("colorId must be a valid id");
  else value.colorId = body.colorId;

  if (body.beamNumber !== undefined && body.beamNumber !== null && body.beamNumber !== "") {
    const bn = trimString(body.beamNumber);
    if (bn.length > 50) errors.push("beamNumber must be at most 50 characters");
    else value.beamNumber = bn;
  }

  if (body.meter === undefined || body.meter === null) {
    errors.push("meter is required");
  } else {
    const n = Number(body.meter);
    if (Number.isNaN(n) || n <= 0) errors.push("meter must be a number greater than 0");
    else value.meter = n;
  }

  if (body.weight === undefined || body.weight === null) {
    errors.push("weight is required");
  } else {
    const n = Number(body.weight);
    if (Number.isNaN(n) || n <= 0) errors.push("weight must be a number greater than 0");
    else value.weight = n;
  }

  if (body.notes !== undefined) {
    value.notes = trimString(body.notes) ?? "";
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateWrapStockQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.status !== undefined) {
    const allowed = ["available", "in-use", "consumed"];
    if (!allowed.includes(query.status)) {
      errors.push(`status must be one of: ${allowed.join(", ")}`);
    } else {
      value.status = query.status;
    }
  } else {
    value.status = "available";
  }

  if (query.towelTypeId !== undefined) {
    if (!isValidObjectId(query.towelTypeId)) errors.push("towelTypeId must be a valid id");
    else value.towelTypeId = query.towelTypeId;
  }

  if (query.colorId !== undefined) {
    if (!isValidObjectId(query.colorId)) errors.push("colorId must be a valid id");
    else value.colorId = query.colorId;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateCreateWrapStock,
  validateWrapStockQuery,
};

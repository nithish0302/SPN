const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateTowelStockQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.towelTypeId !== undefined) {
    if (!isValidObjectId(query.towelTypeId)) {
      errors.push("towelTypeId must be a valid id");
    } else {
      value.towelTypeId = query.towelTypeId;
    }
  }

  if (query.colorId !== undefined) {
    if (!isValidObjectId(query.colorId)) {
      errors.push("colorId must be a valid id");
    } else {
      value.colorId = query.colorId;
    }
  }

  if (query.inStockOnly !== undefined) {
    const val = trimString(query.inStockOnly)?.toLowerCase();
    if (val === "true" || val === "1") {
      value.inStockOnly = true;
    } else if (val === "false" || val === "0") {
      value.inStockOnly = false;
    } else {
      errors.push("inStockOnly must be a boolean (true/false)");
    }
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateMovementQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (Number.isNaN(limit) || !Number.isInteger(limit) || limit <= 0) {
      errors.push("limit must be a positive integer");
    } else {
      value.limit = limit;
    }
  } else {
    value.limit = 50;
  }

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (Number.isNaN(page) || !Number.isInteger(page) || page <= 0) {
      errors.push("page must be a positive integer");
    } else {
      value.page = page;
    }
  } else {
    value.page = 1;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateTowelStockQuery,
  validateMovementQuery,
};

const { enums } = require("../models/common");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateCreateColor = (body) => {
  const errors = [];
  const name = trimString(body.name);
  const colorType = trimString(body.colorType)?.toLowerCase();

  if (!name) errors.push("name is required");
  else if (name.length > 100) errors.push("name must be at most 100 characters");

  if (!colorType) errors.push("colorType is required");
  else if (!enums.colorType.includes(colorType)) {
    errors.push(`colorType must be one of: ${enums.colorType.join(", ")}`);
  }

  const validSubTypes = ['cotton', 'catlook', 'both'];
  let colorSubType = 'both';
  if (body.colorSubType !== undefined) {
    const sub = trimString(body.colorSubType)?.toLowerCase();
    if (!validSubTypes.includes(sub)) {
      errors.push(`colorSubType must be one of: ${validSubTypes.join(", ")}`);
    } else {
      colorSubType = sub;
    }
  }

  const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;

  if (!errors.length) {
    return {
      valid: true,
      value: { name, colorType, colorSubType, isActive },
    };
  }

  return { valid: false, errors };
};

const validateUpdateColor = (body) => {
  const errors = [];
  const value = {};

  if (body.name !== undefined) {
    const name = trimString(body.name);
    if (!name) errors.push("name cannot be empty");
    else if (name.length > 100) errors.push("name must be at most 100 characters");
    else value.name = name;
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  if (body.colorSubType !== undefined) {
    const validSubTypes = ['cotton', 'catlook', 'both'];
    const sub = trimString(body.colorSubType)?.toLowerCase();
    if (!validSubTypes.includes(sub)) {
      errors.push(`colorSubType must be one of: ${validSubTypes.join(", ")}`);
    } else {
      value.colorSubType = sub;
    }
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateColorQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.colorType !== undefined) {
    const colorType = trimString(query.colorType)?.toLowerCase();
    if (!enums.colorType.includes(colorType)) {
      errors.push(`colorType must be one of: ${enums.colorType.join(", ")}`);
    } else {
      value.colorType = colorType;
    }
  }

  if (query.isActive !== undefined) {
    if (query.isActive === "true") value.isActive = true;
    else if (query.isActive === "false") value.isActive = false;
    else errors.push("isActive must be true or false");
  }

  if (query.search !== undefined) {
    const search = trimString(query.search);
    if (search) value.search = search;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateCreateColor,
  validateUpdateColor,
  validateColorQuery,
};

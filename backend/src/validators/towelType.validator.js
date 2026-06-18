const {
  inferRequiresWarpNumberForName,
  validateRequiresWarpNumberForName,
} = require("../utils/towelTypeRules");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateCreateTowelType = (body) => {
  const errors = [];
  const name = trimString(body.name);

  if (!name) errors.push("name is required");
  else if (name.length > 100) errors.push("name must be at most 100 characters");

  const value = { name };

  value.requiresWarpNumber = inferRequiresWarpNumberForName(
    name,
    body.requiresWarpNumber !== undefined
      ? Boolean(body.requiresWarpNumber)
      : undefined
  );

  const ruleError = validateRequiresWarpNumberForName(
    name,
    value.requiresWarpNumber
  );
  if (ruleError) errors.push(ruleError);

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateUpdateTowelType = (body) => {
  const errors = [];
  const value = {};

  if (body.name !== undefined) {
    const name = trimString(body.name);
    if (!name) errors.push("name cannot be empty");
    else if (name.length > 100) errors.push("name must be at most 100 characters");
    else value.name = name;
  }

  if (body.requiresWarpNumber !== undefined || body.name !== undefined) {
    const resolvedName = value.name ?? body.name;
    value.requiresWarpNumber = inferRequiresWarpNumberForName(
      resolvedName,
      body.requiresWarpNumber !== undefined
        ? Boolean(body.requiresWarpNumber)
        : undefined
    );

    const ruleError = validateRequiresWarpNumberForName(
      resolvedName,
      value.requiresWarpNumber
    );
    if (ruleError) errors.push(ruleError);
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateTowelTypeQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.isActive !== undefined) {
    if (query.isActive === "true") value.isActive = true;
    else if (query.isActive === "false") value.isActive = false;
    else errors.push("isActive must be true or false");
  }

  if (query.requiresWarpNumber !== undefined) {
    if (query.requiresWarpNumber === "true") value.requiresWarpNumber = true;
    else if (query.requiresWarpNumber === "false") value.requiresWarpNumber = false;
    else errors.push("requiresWarpNumber must be true or false");
  }

  if (query.search !== undefined) {
    const search = trimString(query.search);
    if (search) value.search = search;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateStatusToggle = (body) => {
  if (body.isActive === undefined) {
    return { valid: false, errors: ["isActive is required"] };
  }
  return { valid: true, value: { isActive: Boolean(body.isActive) } };
};

module.exports = {
  validateCreateTowelType,
  validateUpdateTowelType,
  validateTowelTypeQuery,
  validateStatusToggle,
};

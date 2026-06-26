const mongoose = require("mongoose");
const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateObjectIdArray = (ids, fieldName, errors, { required = true } = {}) => {
  if (ids === undefined || ids === null) {
    if (required) errors.push(`${fieldName} is required`);
    return null;
  }

  if (!Array.isArray(ids) || !ids.length) {
    errors.push(`${fieldName} must be a non-empty array`);
    return null;
  }

  const unique = [...new Set(ids.map(String))];
  if (unique.length !== ids.length) {
    errors.push(`${fieldName} must not contain duplicates`);
  }

  for (const id of ids) {
    if (!isValidObjectId(id)) {
      errors.push(`${fieldName} contains an invalid id`);
      break;
    }
  }

  return errors.length
    ? null
    : ids.map((id) => new mongoose.Types.ObjectId(id));
};

const validateCreateWorker = (body) => {
  const errors = [];
  const name = trimString(body.name);

  if (!name) errors.push("name is required");
  else if (name.length > 150) errors.push("name must be at most 150 characters");

  const capableTowelTypeIds = validateObjectIdArray(
    body.capableTowelTypeIds,
    "capableTowelTypeIds",
    errors
  );

  if (body.initialPerTowelRate !== undefined) {
    const rate = Number(body.initialPerTowelRate);
    if (Number.isNaN(rate) || rate < 0) {
      errors.push("initialPerTowelRate must be a number >= 0");
    }
  } else {
    errors.push("initialPerTowelRate is required");
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
  }

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
  }

  if (body.effectiveFrom !== undefined) {
    const effectiveFrom = new Date(body.effectiveFrom);
    if (Number.isNaN(effectiveFrom.getTime())) {
      errors.push("effectiveFrom must be a valid date");
    }
  }

  if (!errors.length) {
    const value = {
      name,
      capableTowelTypeIds,
      initialPerTowelRate: Number(body.initialPerTowelRate),
      notes: trimString(body.notes) ?? "",
      phone: trimString(body.phone) ?? "",
      effectiveFrom: body.effectiveFrom
        ? new Date(body.effectiveFrom)
        : new Date(),
    };
    return { valid: true, value };
  }

  return { valid: false, errors };
};

const validateUpdateWorker = (body) => {
  const errors = [];
  const value = {};

  if (body.name !== undefined) {
    const name = trimString(body.name);
    if (!name) errors.push("name cannot be empty");
    else if (name.length > 150) errors.push("name must be at most 150 characters");
    else value.name = name;
  }

  if (body.capableTowelTypeIds !== undefined) {
    const capableTowelTypeIds = validateObjectIdArray(
      body.capableTowelTypeIds,
      "capableTowelTypeIds",
      errors
    );
    if (capableTowelTypeIds) value.capableTowelTypeIds = capableTowelTypeIds;
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
    else value.phone = phone;
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateWorkerQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.isActive !== undefined) {
    if (query.isActive === "true") value.isActive = true;
    else if (query.isActive === "false") value.isActive = false;
    else errors.push("isActive must be true or false");
  }

  if (query.towelTypeId !== undefined) {
    if (!isValidObjectId(query.towelTypeId)) {
      errors.push("towelTypeId must be a valid id");
    } else {
      value.towelTypeId = query.towelTypeId;
    }
  }

  if (query.search !== undefined) {
    const search = trimString(query.search);
    if (search) value.search = search;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateCreateMachine = (body) => {
  const errors = [];
  const machineNumber = trimString(body.machineNumber);

  if (!machineNumber) errors.push("machineNumber is required");
  else if (machineNumber.length > 50) {
    errors.push("machineNumber must be at most 50 characters");
  }

  const value = { machineNumber };

  if (body.label !== undefined) {
    const label = trimString(body.label) ?? "";
    if (label.length > 100) errors.push("label must be at most 100 characters");
    else value.label = label;
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateUpdateMachine = (body) => {
  const errors = [];
  const value = {};

  if (body.machineNumber !== undefined) {
    const machineNumber = trimString(body.machineNumber);
    if (!machineNumber) errors.push("machineNumber cannot be empty");
    else if (machineNumber.length > 50) {
      errors.push("machineNumber must be at most 50 characters");
    } else value.machineNumber = machineNumber;
  }

  if (body.label !== undefined) {
    const label = trimString(body.label) ?? "";
    if (label.length > 100) errors.push("label must be at most 100 characters");
    else value.label = label;
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateCreateWorkerRate = (body) => {
  const errors = [];
  const perTowelRate = Number(body.perTowelRate);

  if (Number.isNaN(perTowelRate) || perTowelRate < 0) {
    errors.push("perTowelRate must be a number >= 0");
  }

  if (!body.effectiveFrom) {
    errors.push("effectiveFrom is required");
  } else {
    const effectiveFrom = new Date(body.effectiveFrom);
    if (Number.isNaN(effectiveFrom.getTime())) {
      errors.push("effectiveFrom must be a valid date");
    } else if (!errors.length) {
      return {
        valid: true,
        value: { perTowelRate, effectiveFrom },
      };
    }
  }

  return { valid: false, errors };
};

const validateStatusToggle = (body) => {
  if (body.isActive === undefined) {
    return { valid: false, errors: ["isActive is required"] };
  }
  return { valid: true, value: { isActive: Boolean(body.isActive) } };
};

module.exports = {
  validateCreateWorker,
  validateUpdateWorker,
  validateWorkerQuery,
  validateCreateMachine,
  validateUpdateMachine,
  validateCreateWorkerRate,
  validateStatusToggle,
};

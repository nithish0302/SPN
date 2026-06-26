const { enums } = require("../models/common");
const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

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

const validateRecordProduction = (body) => {
  const errors = [];
  const value = {};

  const machineId = validateObjectIdField(body.machineId, "machineId", errors);
  if (machineId) value.machineId = machineId;

  if (body.productionDate === undefined || body.productionDate === null || body.productionDate === "") {
    errors.push("productionDate is required");
  } else {
    const productionDate = new Date(body.productionDate);
    if (Number.isNaN(productionDate.getTime())) {
      errors.push("productionDate must be a valid date");
    } else {
      value.productionDate = productionDate;
    }
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (!body.rows || !Array.isArray(body.rows) || body.rows.length === 0) {
    errors.push("rows must be a non-empty array");
  } else {
    value.rows = [];
    body.rows.forEach((row, index) => {
      const rowErrors = [];
      const rowValue = {};

      const towelTypeId = validateObjectIdField(row.towelTypeId, `rows[${index}].towelTypeId`, rowErrors);
      if (towelTypeId) rowValue.towelTypeId = towelTypeId;

      if (row.goodQuantity === undefined || row.goodQuantity === null) {
        rowErrors.push(`rows[${index}].goodQuantity is required`);
      } else {
        const qty = Number(row.goodQuantity);
        if (Number.isNaN(qty) || !Number.isInteger(qty) || qty < 0) {
          rowErrors.push(`rows[${index}].goodQuantity must be a non-negative integer`);
        } else {
          rowValue.goodQuantity = qty;
        }
      }

      if (row.defectiveQuantity !== undefined && row.defectiveQuantity !== null) {
        const dqty = Number(row.defectiveQuantity);
        if (Number.isNaN(dqty) || !Number.isInteger(dqty) || dqty < 0) {
          rowErrors.push(`rows[${index}].defectiveQuantity must be a non-negative integer`);
        } else {
          rowValue.defectiveQuantity = dqty;
        }
      } else {
        rowValue.defectiveQuantity = 0;
      }

      if (rowValue.goodQuantity !== undefined && rowValue.defectiveQuantity !== undefined) {
        rowValue.quantity = rowValue.goodQuantity + rowValue.defectiveQuantity;
        if (rowValue.quantity <= 0) {
          rowErrors.push(`rows[${index}] total quantity must be greater than 0`);
        }
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
      } else {
        value.rows.push(rowValue);
      }
    });
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateEditProduction = (body) => {
  const errors = [];
  const value = {};

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (!body.rows || !Array.isArray(body.rows) || body.rows.length === 0) {
    errors.push("rows must be a non-empty array");
  } else {
    value.rows = [];
    body.rows.forEach((row, index) => {
      const rowErrors = [];
      const rowValue = {};

      const towelTypeId = validateObjectIdField(row.towelTypeId, `rows[${index}].towelTypeId`, rowErrors);
      if (towelTypeId) rowValue.towelTypeId = towelTypeId;

      if (row.goodQuantity === undefined || row.goodQuantity === null) {
        rowErrors.push(`rows[${index}].goodQuantity is required`);
      } else {
        const qty = Number(row.goodQuantity);
        if (Number.isNaN(qty) || !Number.isInteger(qty) || qty < 0) {
          rowErrors.push(`rows[${index}].goodQuantity must be a non-negative integer`);
        } else {
          rowValue.goodQuantity = qty;
        }
      }

      if (row.defectiveQuantity !== undefined && row.defectiveQuantity !== null) {
        const dqty = Number(row.defectiveQuantity);
        if (Number.isNaN(dqty) || !Number.isInteger(dqty) || dqty < 0) {
          rowErrors.push(`rows[${index}].defectiveQuantity must be a non-negative integer`);
        } else {
          rowValue.defectiveQuantity = dqty;
        }
      } else {
        rowValue.defectiveQuantity = 0;
      }

      if (rowValue.goodQuantity !== undefined && rowValue.defectiveQuantity !== undefined) {
        rowValue.quantity = rowValue.goodQuantity + rowValue.defectiveQuantity;
        if (rowValue.quantity <= 0) {
          rowErrors.push(`rows[${index}] total quantity must be greater than 0`);
        }
      }

      if (rowErrors.length > 0) {
        errors.push(...rowErrors);
      } else {
        value.rows.push(rowValue);
      }
    });
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateVoidProduction = (body) => {
  const errors = [];
  const value = {};

  if (body.reason === undefined || body.reason === null || body.reason === "") {
    errors.push("reason is required");
  } else {
    const reason = trimString(body.reason);
    if (reason.length > 500) errors.push("reason must be at most 500 characters");
    else value.reason = reason;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateProductionQuery = (query) => {
  const errors = [];
  const value = {};

  const idFields = [
    ["warpId", "warpId"],
    ["workerId", "workerId"],
    ["machineId", "machineId"],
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
    if (!enums.productionStatus.includes(status)) {
      errors.push(`status must be one of: ${enums.productionStatus.join(", ")}`);
    } else {
      value.status = status;
    }
  }

  if (query.startDate !== undefined) {
    const startDate = new Date(query.startDate);
    if (Number.isNaN(startDate.getTime())) {
      errors.push("startDate must be a valid date");
    } else {
      value.startDate = startDate;
    }
  }

  if (query.endDate !== undefined) {
    const endDate = new Date(query.endDate);
    if (Number.isNaN(endDate.getTime())) {
      errors.push("endDate must be a valid date");
    } else {
      value.endDate = endDate;
    }
  }

  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    errors.push("startDate cannot be after endDate");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateRecordProduction,
  validateEditProduction,
  validateVoidProduction,
  validateProductionQuery,
};

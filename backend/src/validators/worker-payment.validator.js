const { isValidObjectId } = require("../utils/mongooseHelpers");
const { enums } = require("../models/common");

const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const parseDate = (dateStr) => {
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

const validateWorkerPaymentQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.workerId !== undefined) {
    if (!isValidObjectId(query.workerId)) errors.push("workerId must be a valid id");
    else value.workerId = query.workerId;
  }

  if (query.status !== undefined) {
    if (!enums.recordStatus.includes(query.status)) {
      errors.push(`status must be one of: ${enums.recordStatus.join(", ")}`);
    } else {
      value.status = query.status;
    }
  }

  if (query.startDate !== undefined) {
    const d = parseDate(query.startDate);
    if (!d) errors.push("startDate must be a valid date");
    else value.startDate = d;
  }

  if (query.endDate !== undefined) {
    const d = parseDate(query.endDate);
    if (!d) errors.push("endDate must be a valid date");
    else {
      d.setHours(23, 59, 59, 999);
      value.endDate = d;
    }
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateCreateWorkerPayment = (body) => {
  const errors = [];
  const value = {};

  if (!isValidObjectId(body.workerId)) {
    errors.push("workerId is required and must be a valid id");
  } else {
    value.workerId = body.workerId;
  }

  if (!body.paymentDate) {
    errors.push("paymentDate is required");
  } else {
    const d = parseDate(body.paymentDate);
    if (!d) errors.push("paymentDate must be a valid date");
    else value.paymentDate = d;
  }

  if (body.productionDate) {
    const d = parseDate(body.productionDate);
    if (!d) errors.push("productionDate must be a valid date");
    else value.productionDate = d;
  }

  if (body.paymentMethod !== undefined) {
    if (!enums.paymentMethod.includes(body.paymentMethod)) {
      errors.push(`paymentMethod must be one of: ${enums.paymentMethod.join(", ")}`);
    } else {
      value.paymentMethod = body.paymentMethod;
    }
  }

  if (body.amount === undefined || body.amount === null) {
    errors.push("amount is required");
  } else {
    const amt = Number(body.amount);
    if (Number.isNaN(amt) || amt <= 0) {
      errors.push("amount must be a positive number");
    } else {
      value.amount = amt;
    }
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes);
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateVoidWorkerPayment = (body) => {
  const errors = [];
  const value = {};

  if (body.reason === undefined || body.reason === null || trimString(body.reason) === "") {
    errors.push("reason is required");
  } else {
    const reason = trimString(body.reason);
    if (reason.length > 500) errors.push("reason must be at most 500 characters");
    else value.reason = reason;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateWorkerPaymentQuery,
  validateCreateWorkerPayment,
  validateVoidWorkerPayment,
};

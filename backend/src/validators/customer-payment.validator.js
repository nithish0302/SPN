const { isValidObjectId } = require("../utils/mongooseHelpers");
const { enums } = require("../models/common");

const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const parseDate = (dateStr) => {
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) && d.toISOString().slice(0,10) === dateStr ? d : null;
};

const validateCustomerPaymentQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.customerId !== undefined) {
    if (!isValidObjectId(query.customerId)) errors.push("customerId must be a valid id");
    else value.customerId = query.customerId;
  }

  if (query.invoiceId !== undefined) {
    if (!isValidObjectId(query.invoiceId)) errors.push("invoiceId must be a valid id");
    else value.invoiceId = query.invoiceId;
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

const validateAllocation = (alloc, index, errors, valueAllocations) => {
  if (!alloc || typeof alloc !== "object") return errors.push("Invalid allocation");
  const valueAlloc = {};

  if (!isValidObjectId(alloc.invoiceId)) {
    errors.push(`allocations[${index}].invoiceId must be a valid id`);
  } else {
    valueAlloc.invoiceId = alloc.invoiceId;
  }

  if (alloc.allocatedAmount === undefined || alloc.allocatedAmount === null) {
    errors.push(`allocations[${index}].allocatedAmount is required`);
  } else {
    const amt = Number(alloc.allocatedAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      errors.push(`allocations[${index}].allocatedAmount must be a positive number`);
    } else {
      valueAlloc.allocatedAmount = amt;
    }
  }

  valueAllocations.push(valueAlloc);
};

const validateCreateCustomerPayment = (body) => {
  const errors = [];
  const value = {};

  if (!isValidObjectId(body.customerId)) {
    errors.push("customerId is required and must be a valid id");
  } else {
    value.customerId = body.customerId;
  }

  if (!body.paymentDate) {
    errors.push("paymentDate is required");
  } else {
    const d = parseDate(body.paymentDate);
    if (!d) errors.push("paymentDate must be a valid date");
    else value.paymentDate = d;
  }

  if (body.paymentMethod !== undefined) {
    if (!enums.paymentMethod.includes(body.paymentMethod)) {
      errors.push(`paymentMethod must be one of: ${enums.paymentMethod.join(", ")}`);
    } else {
      value.paymentMethod = body.paymentMethod;
    }
  }

  if (body.totalAmount === undefined || body.totalAmount === null) {
    errors.push("totalAmount is required");
  } else {
    const total = Number(body.totalAmount);
    if (Number.isNaN(total) || total <= 0) {
      errors.push("totalAmount must be a positive number");
    } else {
      value.totalAmount = total;
    }
  }

  if (body.notes != null) {
    if (typeof body.notes !== "string" || body.notes.trim().length > 500) {
      errors.push("notes must be text of at most 500 characters");
    } else {
      value.notes = body.notes.trim();
    }
  }

  if (!Array.isArray(body.allocations) || body.allocations.length === 0) {
    errors.push("allocations must be a non-empty array");
  } else {
    value.allocations = [];
    body.allocations.forEach((alloc, index) => validateAllocation(alloc, index, errors, value.allocations));
    
    // Validate strict equality: sum of allocations === totalAmount
    if (value.totalAmount !== undefined && value.allocations.length === body.allocations.length) {
      const sum = value.allocations.reduce((acc, curr) => acc + curr.allocatedAmount, 0);
      // use a small epsilon for floating point math comparison
      if (Math.abs(sum - value.totalAmount) > 0.001) {
        errors.push(`Sum of allocatedAmounts (${sum.toFixed(2)}) must exactly equal totalAmount (${value.totalAmount.toFixed(2)})`);
      }
    }
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateVoidCustomerPayment = (body) => {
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
  validateCustomerPaymentQuery,
  validateCreateCustomerPayment,
  validateVoidCustomerPayment,
};

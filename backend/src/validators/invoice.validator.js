const { isValidObjectId } = require("../utils/mongooseHelpers");
const { enums } = require("../models/common");

const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const parseDate = (dateStr) => {
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

const validateInvoiceQuery = (query) => {
  const errors = [];
  const value = {};

  if (query.customerId !== undefined) {
    if (!isValidObjectId(query.customerId)) errors.push("customerId must be a valid id");
    else value.customerId = query.customerId;
  }

  if (query.status !== undefined) {
    if (!enums.invoiceStatus.includes(query.status)) {
      errors.push(`status must be one of: ${enums.invoiceStatus.join(", ")}`);
    } else {
      value.status = query.status;
    }
  }

  if (query.paymentStatus !== undefined) {
    if (!enums.paymentStatus.includes(query.paymentStatus)) {
      errors.push(`paymentStatus must be one of: ${enums.paymentStatus.join(", ")}`);
    } else {
      value.paymentStatus = query.paymentStatus;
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

  if (query.page !== undefined) {
    const page = Number(query.page);
    if (Number.isInteger(page) && page > 0) value.page = page;
    else errors.push("page must be a positive integer");
  }

  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (Number.isInteger(limit) && limit > 0) value.limit = limit;
    else errors.push("limit must be a positive integer");
  }

  if (query.search !== undefined) {
    value.search = trimString(query.search);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateRow = (row, index, errors, valueRows) => {
  const valueRow = {};

  if (!isValidObjectId(row.towelTypeId)) {
    errors.push(`rows[${index}].towelTypeId must be a valid id`);
  } else {
    valueRow.towelTypeId = row.towelTypeId;
  }

  if (row.description === undefined || row.description === null || trimString(row.description) === "") {
    errors.push(`rows[${index}].description is required`);
  } else {
    valueRow.description = trimString(row.description);
  }

  if (row.hsnCode !== undefined) {
    valueRow.hsnCode = trimString(row.hsnCode);
  } else {
    valueRow.hsnCode = "520811";
  }

  if (row.quantity === undefined || row.quantity === null) {
    errors.push(`rows[${index}].quantity is required`);
  } else {
    const qty = Number(row.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      errors.push(`rows[${index}].quantity must be a positive integer`);
    } else {
      valueRow.quantity = qty;
    }
  }

  if (row.rate !== undefined) {
    const rate = Number(row.rate);
    if (Number.isNaN(rate) || rate < 0) {
      errors.push(`rows[${index}].rate must be a positive number`);
    } else {
      valueRow.rate = rate;
    }
  }

  valueRows.push(valueRow);
};

const validateCreateInvoice = (body) => {
  const errors = [];
  const value = {};

  if (!isValidObjectId(body.customerId)) {
    errors.push("customerId is required and must be a valid id");
  } else {
    value.customerId = body.customerId;
  }

  if (!body.invoiceDate) {
    errors.push("invoiceDate is required");
  } else {
    const d = parseDate(body.invoiceDate);
    if (!d) errors.push("invoiceDate must be a valid date");
    else value.invoiceDate = d;
  }

  if (body.consigneeName !== undefined) {
    const name = trimString(body.consigneeName);
    if (name.length > 200) errors.push("consigneeName must be at most 200 characters");
    else value.consigneeName = name;
  }

  if (body.consigneeAddress !== undefined) {
    const address = trimString(body.consigneeAddress);
    if (address.length > 500) errors.push("consigneeAddress must be at most 500 characters");
    else value.consigneeAddress = address;
  }

  if (body.vehicleNumber !== undefined) {
    const vn = trimString(body.vehicleNumber);
    if (vn.length > 50) errors.push("vehicleNumber must be at most 50 characters");
    else value.vehicleNumber = vn;
  }

  if (body.sgstAmount !== undefined) {
    const tax = Number(body.sgstAmount);
    if (Number.isNaN(tax) || tax < 0) errors.push("sgstAmount must be a non-negative number");
    else value.sgstAmount = tax;
  } else {
    value.sgstAmount = 0;
  }

  if (body.cgstAmount !== undefined) {
    const tax = Number(body.cgstAmount);
    if (Number.isNaN(tax) || tax < 0) errors.push("cgstAmount must be a non-negative number");
    else value.cgstAmount = tax;
  } else {
    value.cgstAmount = 0;
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes);
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (!Array.isArray(body.rows) || body.rows.length === 0) {
    errors.push("rows must be a non-empty array");
  } else {
    value.rows = [];
    body.rows.forEach((row, index) => validateRow(row, index, errors, value.rows));
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateEditInvoice = (body) => {
  return validateCreateInvoice(body);
};

const validateVoidInvoice = (body) => {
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
  validateInvoiceQuery,
  validateCreateInvoice,
  validateEditInvoice,
  validateVoidInvoice,
};

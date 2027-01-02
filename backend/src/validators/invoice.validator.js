const { isValidObjectId } = require("../utils/mongooseHelpers");
const { enums } = require("../models/common");

const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const parseDate = (dateStr) => {
  const d = new Date(dateStr);
  return typeof dateStr === "string" && Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === dateStr ? d : null;
};

const parseUtcDayBoundary = (dateStr, boundary = "start") => {
  if (typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const candidate = new Date(
      boundary === "end"
        ? Date.UTC(year, month - 1, day, 23, 59, 59, 999)
        : Date.UTC(year, month - 1, day, 0, 0, 0, 0)
    );
    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      return null;
    }
    return candidate;
  }
  const parsed = parseDate(trimmed);
  if (!parsed) return null;
  if (boundary === "end") {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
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
    const d = parseUtcDayBoundary(query.startDate, "start");
    if (!d) errors.push("startDate must be a valid date");
    else value.startDate = d;
  }

  if (query.endDate !== undefined) {
    const d = parseUtcDayBoundary(query.endDate, "end");
    if (!d) errors.push("endDate must be a valid date");
    else value.endDate = d;
  }

  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    errors.push("startDate cannot be after endDate");
  }

  if (query.sortOrder !== undefined) {
    const sortOrder = trimString(query.sortOrder)?.toLowerCase();
    if (sortOrder !== "asc" && sortOrder !== "desc") {
      errors.push("sortOrder must be one of: asc, desc");
    } else {
      value.sortOrder = sortOrder;
    }
  } else {
    value.sortOrder = "desc";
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
    if (typeof query.search !== "string" || query.search.length > 200) errors.push("Invalid search");
    else value.search = trimString(query.search);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateRow = (row, index, errors, valueRows) => {
  if (!row || typeof row !== "object") return errors.push("Invalid invoice row");
  const valueRow = {};

  if (!isValidObjectId(row.towelTypeId)) {
    errors.push(`rows[${index}].towelTypeId must be a valid id`);
  } else {
    valueRow.towelTypeId = row.towelTypeId;
  }

  if (typeof row.description !== "string" || trimString(row.description) === "") {
    errors.push(`rows[${index}].description is required`);
  } else {
    valueRow.description = trimString(row.description);
  }

  if (row.hsnCode === undefined) {
    valueRow.hsnCode = "520811";
  } else if (typeof row.hsnCode !== "string" || !row.hsnCode.trim()) {
    errors.push(`rows[${index}].hsnCode is required`);
  } else {
    valueRow.hsnCode = row.hsnCode.trim();
  }

  if (row.quantity === undefined || row.quantity === null) {
    errors.push(`rows[${index}].quantity is required`);
  } else {
    const qty = typeof row.quantity === "number" ? row.quantity :
      typeof row.quantity === "string" && /^\d+$/.test(row.quantity) ? Number(row.quantity) : NaN;
    if (!Number.isSafeInteger(qty) || qty <= 0) {
      errors.push(`rows[${index}].quantity must be a positive integer`);
    } else {
      valueRow.quantity = qty;
    }
  }

  {
    const rate = Number(row.rate);
    if (!["number", "string"].includes(typeof row.rate) || !/^\d+(\.\d{1,2})?$/.test(String(row.rate)) ||
        rate <= 0 || !Number.isSafeInteger(Math.round(rate * 100) * valueRow.quantity)) {
      errors.push(`rows[${index}].rate must be positive with at most two decimal places`);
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
    if (typeof name !== "string" || name.length > 200) errors.push("consigneeName must be at most 200 characters");
    else value.consigneeName = name;
  }

  if (body.consigneeAddress !== undefined) {
    const address = trimString(body.consigneeAddress);
    if (typeof address !== "string" || address.length > 500) errors.push("consigneeAddress must be at most 500 characters");
    else value.consigneeAddress = address;
  }

  if (typeof body.vehicleNumber !== "string" || !body.vehicleNumber.trim()) errors.push("Vehicle number is required");
  else {
    const vn = trimString(body.vehicleNumber);
    if (typeof vn !== "string" || vn.length > 50) errors.push("vehicleNumber must be at most 50 characters");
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
    if (typeof notes !== "string" || notes.length > 500) errors.push("notes must be at most 500 characters");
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
  const result = validateCreateInvoice(body);
  if (result.valid) result.value.version = body.version;
  return result;
};

const validateVoidInvoice = (body) => {
  const errors = [];
  const value = {};

  if (body.reason === undefined || body.reason === null || trimString(body.reason) === "") {
    errors.push("reason is required");
  } else {
    const reason = trimString(body.reason);
    if (typeof reason !== "string" || reason.length > 500) errors.push("reason must be at most 500 characters");
    else value.reason = reason;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateExportInvoices = (query) => {
  const errors = [];
  const hasMonthParams = query.month !== undefined || query.year !== undefined;
  const hasRangeParams = query.startDate !== undefined || query.endDate !== undefined;

  if (!hasMonthParams && !hasRangeParams) {
    errors.push("Provide either month and year, or startDate and endDate");
    return { valid: false, errors };
  }

  if (hasMonthParams && hasRangeParams) {
    errors.push("Provide either month/year or startDate/endDate, not both");
    return { valid: false, errors };
  }

  if (hasMonthParams) {
    const month = Number(query.month);
    const year = Number(query.year);
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      errors.push("month must be an integer between 1 and 12");
    }
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      errors.push("year must be a valid 4-digit year");
    }
    if (errors.length) return { valid: false, errors };

    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
    return { valid: true, value: { mode: "monthly", month, year, startDate, endDate } };
  }

  const startDate = parseUtcDayBoundary(query.startDate, "start");
  const endDate = parseUtcDayBoundary(query.endDate, "end");

  if (!startDate) errors.push("startDate is required and must be a valid date");
  if (!endDate) errors.push("endDate is required and must be a valid date");

  if (startDate && endDate && startDate > endDate) {
    errors.push("From date cannot be later than To date");
  }

  return errors.length
    ? { valid: false, errors }
    : { valid: true, value: { mode: "range", startDate, endDate } };
};

module.exports = {
  validateInvoiceQuery,
  validateExportInvoices,
  validateCreateInvoice,
  validateEditInvoice,
  validateVoidInvoice,
};

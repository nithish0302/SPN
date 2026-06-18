const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateBankDetails = (bankDetails, errors, prefix = "bankDetails") => {
  if (bankDetails === undefined || bankDetails === null) return null;

  if (typeof bankDetails !== "object" || Array.isArray(bankDetails)) {
    errors.push(`${prefix} must be an object`);
    return null;
  }

  const result = {};
  const fields = {
    accountName: 200,
    accountNumber: 50,
    bankName: 200,
    ifsc: 20,
  };

  for (const [field, max] of Object.entries(fields)) {
    if (bankDetails[field] !== undefined) {
      const val = trimString(bankDetails[field]) ?? "";
      if (val.length > max) {
        errors.push(`${prefix}.${field} must be at most ${max} characters`);
      } else {
        result[field] = val;
      }
    }
  }

  return result;
};

const validateCreateSetting = (body) => {
  const errors = [];
  const companyName = trimString(body.companyName);

  if (!companyName) errors.push("companyName is required");
  else if (companyName.length > 200) {
    errors.push("companyName must be at most 200 characters");
  }

  const value = { companyName };

  if (body.address !== undefined) {
    const address = trimString(body.address) ?? "";
    if (address.length > 500) errors.push("address must be at most 500 characters");
    else value.address = address;
  }

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
    else value.phone = phone;
  }

  if (body.gstNumber !== undefined) {
    const gstNumber = trimString(body.gstNumber) ?? "";
    if (gstNumber.length > 50) errors.push("gstNumber must be at most 50 characters");
    else value.gstNumber = gstNumber;
  }

  if (body.logo !== undefined) {
    value.logo = body.logo ? trimString(body.logo) : null;
  }

  const bankDetails = validateBankDetails(body.bankDetails, errors);
  if (bankDetails) value.bankDetails = bankDetails;

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateUpdateSetting = (body) => {
  const errors = [];
  const value = {};

  if (body.companyName !== undefined) {
    const companyName = trimString(body.companyName);
    if (!companyName) errors.push("companyName cannot be empty");
    else if (companyName.length > 200) {
      errors.push("companyName must be at most 200 characters");
    } else value.companyName = companyName;
  }

  if (body.address !== undefined) {
    const address = trimString(body.address) ?? "";
    if (address.length > 500) errors.push("address must be at most 500 characters");
    else value.address = address;
  }

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
    else value.phone = phone;
  }

  if (body.gstNumber !== undefined) {
    const gstNumber = trimString(body.gstNumber) ?? "";
    if (gstNumber.length > 50) errors.push("gstNumber must be at most 50 characters");
    else value.gstNumber = gstNumber;
  }

  if (body.logo !== undefined) {
    value.logo = body.logo ? trimString(body.logo) : null;
  }

  if (body.bankDetails !== undefined) {
    const bankDetails = validateBankDetails(body.bankDetails, errors);
    if (bankDetails) value.bankDetails = bankDetails;
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateCreateSetting,
  validateUpdateSetting,
};

const { isValidObjectId } = require("../utils/mongooseHelpers");

const trimString = (value) =>
  typeof value === "string" ? value.trim() : value;

const validateCreateCustomer = (body) => {
  const errors = [];
  const name = trimString(body.name);

  if (!name) errors.push("name is required");
  else if (name.length > 200) errors.push("name must be at most 200 characters");

  const value = { name };

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
    else value.phone = phone;
  } else {
    value.phone = "";
  }

  if (body.address !== undefined) {
    const address = trimString(body.address) ?? "";
    if (address.length > 500) errors.push("address must be at most 500 characters");
    else value.address = address;
  } else {
    value.address = "";
  }

  if (body.shipToName !== undefined) {
    const shipToName = trimString(body.shipToName) ?? '';
    if (shipToName.length > 200)
      errors.push('shipToName must be at most 200 characters');
    else value.shipToName = shipToName;
  }

  if (body.shipToAddress !== undefined) {
    const shipToAddress = trimString(body.shipToAddress) ?? '';
    if (shipToAddress.length > 300)
      errors.push('shipToAddress must be at most 300 characters');
    else value.shipToAddress = shipToAddress;
  }

  if (body.state !== undefined) {
    const state = trimString(body.state) ?? 'Tamil Nadu';
    if (state.length > 100) errors.push('state must be at most 100 characters');
    else value.state = state;
  }

  if (body.stateCode !== undefined) {
    const stateCode = trimString(body.stateCode) ?? '33';
    if (stateCode.length > 10) errors.push('stateCode must be at most 10 characters');
    else value.stateCode = stateCode;
  }

  if (body.pincode !== undefined) {
    const pincode = trimString(body.pincode) ?? '';
    if (pincode.length > 6) errors.push('pincode must be at most 6 characters');
    else value.pincode = pincode;
  }

  if (body.gstNumber !== undefined) {
    const gstNumber = trimString(body.gstNumber) ?? "";
    if (gstNumber.length > 20) errors.push("gstNumber must be at most 20 characters");
    else value.gstNumber = gstNumber;
  } else {
    value.gstNumber = "";
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (body.rates !== undefined) {
    if (!Array.isArray(body.rates)) {
      errors.push("rates must be an array");
    } else {
      value.rates = body.rates.map(r => ({
        towelTypeId: isValidObjectId(r?.towelTypeId) ? r.towelTypeId : undefined,
        towelTypeName: trimString(r?.towelTypeName),
        ratePerTowel: Number(r?.ratePerTowel)
      })).filter(r => r.towelTypeName && !Number.isNaN(r.ratePerTowel));
    }
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateUpdateCustomer = (body) => {
  const errors = [];
  const value = {};

  if (body.name !== undefined) {
    const name = trimString(body.name);
    if (!name) errors.push("name cannot be empty");
    else if (name.length > 200) errors.push("name must be at most 200 characters");
    else value.name = name;
  }

  if (body.phone !== undefined) {
    const phone = trimString(body.phone) ?? "";
    if (phone.length > 20) errors.push("phone must be at most 20 characters");
    else value.phone = phone;
  }

  if (body.address !== undefined) {
    const address = trimString(body.address) ?? "";
    if (address.length > 500) errors.push("address must be at most 500 characters");
    else value.address = address;
  }

  if (body.shipToName !== undefined) {
    const shipToName = trimString(body.shipToName) ?? '';
    if (shipToName.length > 200)
      errors.push('shipToName must be at most 200 characters');
    else value.shipToName = shipToName;
  }

  if (body.shipToAddress !== undefined) {
    const shipToAddress = trimString(body.shipToAddress) ?? '';
    if (shipToAddress.length > 300)
      errors.push('shipToAddress must be at most 300 characters');
    else value.shipToAddress = shipToAddress;
  }

  if (body.state !== undefined) {
    const state = trimString(body.state) ?? 'Tamil Nadu';
    if (state.length > 100) errors.push('state must be at most 100 characters');
    else value.state = state;
  }

  if (body.stateCode !== undefined) {
    const stateCode = trimString(body.stateCode) ?? '33';
    if (stateCode.length > 10) errors.push('stateCode must be at most 10 characters');
    else value.stateCode = stateCode;
  }

  if (body.pincode !== undefined) {
    const pincode = trimString(body.pincode) ?? '';
    if (pincode.length > 6) errors.push('pincode must be at most 6 characters');
    else value.pincode = pincode;
  }

  if (body.gstNumber !== undefined) {
    const gstNumber = trimString(body.gstNumber) ?? "";
    if (gstNumber.length > 20) errors.push("gstNumber must be at most 20 characters");
    else value.gstNumber = gstNumber;
  }

  if (body.isActive !== undefined) {
    value.isActive = Boolean(body.isActive);
  }

  if (body.notes !== undefined) {
    const notes = trimString(body.notes) ?? "";
    if (notes.length > 500) errors.push("notes must be at most 500 characters");
    else value.notes = notes;
  }

  if (body.rates !== undefined) {
    if (!Array.isArray(body.rates)) {
      errors.push("rates must be an array");
    } else {
      value.rates = body.rates.map(r => ({
        towelTypeId: isValidObjectId(r?.towelTypeId) ? r.towelTypeId : undefined,
        towelTypeName: trimString(r?.towelTypeName),
        ratePerTowel: Number(r?.ratePerTowel)
      })).filter(r => r.towelTypeName && !Number.isNaN(r.ratePerTowel));
    }
  }

  if (!Object.keys(value).length) {
    errors.push("at least one field must be provided");
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

const validateCustomerQuery = (query) => {
  const errors = [];
  const value = {};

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

const validateCreateCustomerRate = (body) => {
  const errors = [];

  if (!body.towelTypeId || !isValidObjectId(body.towelTypeId)) {
    errors.push("towelTypeId is required and must be a valid id");
  }

  if (body.colorId !== undefined && body.colorId !== null && body.colorId !== "") {
    if (!isValidObjectId(body.colorId)) {
      errors.push("colorId must be a valid id");
    }
  }

  const rate = Number(body.rate);
  if (Number.isNaN(rate) || rate < 0) {
    errors.push("rate must be a number >= 0");
  }

  if (!body.effectiveFrom) {
    errors.push("effectiveFrom is required");
  } else {
    const effectiveFrom = new Date(body.effectiveFrom);
    if (Number.isNaN(effectiveFrom.getTime())) {
      errors.push("effectiveFrom must be a valid date");
    } else if (!errors.length) {
      const value = {
        towelTypeId: body.towelTypeId,
        rate,
        effectiveFrom,
      };

      if (body.colorId !== undefined && body.colorId !== null && body.colorId !== "") {
        value.colorId = body.colorId;
      }

      return { valid: true, value };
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
  validateCreateCustomer,
  validateUpdateCustomer,
  validateCustomerQuery,
  validateCreateCustomerRate,
  validateStatusToggle,
};

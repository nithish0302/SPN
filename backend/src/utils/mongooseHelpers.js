const mongoose = require("mongoose");
const AppError = require("./AppError");

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const toObjectId = (id, fieldName = "id") => {
  if (!isValidObjectId(id)) {
    throw new AppError(`Invalid ${fieldName}`, 400);
  }
  return new mongoose.Types.ObjectId(id);
};

const handleMongooseError = (error) => {
  if (error.name === "ValidationError") {
    const details = Object.values(error.errors).map((e) => e.message);
    return new AppError("Validation failed", 400, details);
  }

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "field";
    return new AppError(`Duplicate value for ${field}`, 409);
  }

  return error;
};

module.exports = {
  isValidObjectId,
  toObjectId,
  handleMongooseError,
};

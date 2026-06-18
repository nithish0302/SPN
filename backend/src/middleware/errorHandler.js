const AppError = require("../utils/AppError");
const { handleMongooseError } = require("../utils/mongooseHelpers");

const errorHandler = (err, req, res, next) => {
  const normalized = err.isOperational ? err : handleMongooseError(err);

  const statusCode = normalized.statusCode || 500;
  const message = normalized.message || "Internal server error";

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(normalized.details ? { errors: normalized.details } : {}),
  });
};

module.exports = errorHandler;

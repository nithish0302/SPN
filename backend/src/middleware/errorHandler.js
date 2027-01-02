const AppError = require("../utils/AppError");
const { handleMongooseError } = require("../utils/mongooseHelpers");

const errorHandler = (err, req, res, next) => {
  const normalized = err.isOperational ? err : handleMongooseError(err);

  const statusCode = normalized.statusCode || 500;
  const message = statusCode >= 500 ? "Internal server error" : normalized.message;

  if (statusCode >= 500) {
    console.error("Request failed", req.method, err.name, err.code);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(statusCode < 500 && normalized.details ? { errors: normalized.details } : {}),
  });
};

module.exports = errorHandler;

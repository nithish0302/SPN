const AppError = require("../utils/AppError");

const validate = (schemaFn, source = "body") => (req, res, next) => {
  const result = schemaFn(req[source] ?? {}, req);

  if (!result.valid) {
    throw new AppError("Validation failed", 400, result.errors);
  }

  req.validated = req.validated || {};
  req.validated[source] = result.value;
  next();
};

module.exports = validate;

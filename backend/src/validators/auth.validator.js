const trimString = (value) => (typeof value === "string" ? value.trim() : value);

const validateLogin = (body) => {
  const errors = [];
  const value = {};

  if (!body.username || trimString(body.username) === "") {
    errors.push("username is required");
  } else {
    value.username = trimString(body.username).toLowerCase();
  }

  if (!body.password || trimString(body.password) === "") {
    errors.push("password is required");
  } else {
    value.password = body.password;
  }

  return errors.length ? { valid: false, errors } : { valid: true, value };
};

module.exports = {
  validateLogin,
};

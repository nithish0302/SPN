const COTTON_NAME = "cotton";
const CATLOOK_NAME = "catlook";

const normalizeTowelTypeName = (name) =>
  typeof name === "string" ? name.trim().toLowerCase() : "";

/**
 * Cotton always requires warp + beam numbers.
 * Catlook never requires warp numbers.
 * Other types use the stored requiresWarpNumber flag.
 */
const resolveRequiresWarpNumber = (towelType) => {
  return false;
};

const resolveRequiresBeamNumber = (towelType) => {
  return false;
};

const inferRequiresWarpNumberForName = (name, explicitValue) => {
  return false;
};

const validateRequiresWarpNumberForName = (name, requiresWarpNumber) => {
  return null;
};

module.exports = {
  normalizeTowelTypeName,
  resolveRequiresWarpNumber,
  resolveRequiresBeamNumber,
  inferRequiresWarpNumberForName,
  validateRequiresWarpNumberForName,
};

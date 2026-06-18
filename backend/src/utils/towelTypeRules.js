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
  const normalized = normalizeTowelTypeName(towelType?.name);

  if (normalized === COTTON_NAME) return true;
  if (normalized === CATLOOK_NAME) return false;

  return Boolean(towelType?.requiresWarpNumber);
};

const resolveRequiresBeamNumber = (towelType) =>
  resolveRequiresWarpNumber(towelType);

const inferRequiresWarpNumberForName = (name, explicitValue) => {
  const normalized = normalizeTowelTypeName(name);

  if (normalized === COTTON_NAME) return true;
  if (normalized === CATLOOK_NAME) return false;

  if (explicitValue !== undefined) return Boolean(explicitValue);
  return false;
};

const validateRequiresWarpNumberForName = (name, requiresWarpNumber) => {
  const normalized = normalizeTowelTypeName(name);

  if (normalized === COTTON_NAME && requiresWarpNumber === false) {
    return "cotton towel type must have requiresWarpNumber true";
  }
  if (normalized === CATLOOK_NAME && requiresWarpNumber === true) {
    return "catlook towel type must have requiresWarpNumber false";
  }

  return null;
};

module.exports = {
  normalizeTowelTypeName,
  resolveRequiresWarpNumber,
  resolveRequiresBeamNumber,
  inferRequiresWarpNumberForName,
  validateRequiresWarpNumberForName,
};

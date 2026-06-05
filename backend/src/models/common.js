const mongoose = require("mongoose");

const auditFields = {
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
};

const enums = {
  colorType: ["warp", "cone"],
  towelType: ["cotton", "catlook"],
  warpCapability: ["cotton", "catlook", "both"],
  warpStatus: ["active", "completed"],
  productionStatus: ["active", "voided"],
  invoiceStatus: ["draft", "finalized", "voided"],
  paymentStatus: ["unpaid", "partial", "paid"],
  customerPaymentType: ["full", "partial"],
  recordStatus: ["active", "voided"],
  coneMovementType: ["receipt", "issue"],
  towelMovementType: ["production_in", "invoice_out", "invoice_reversal"],
  paymentMethod: ["cash", "bank_transfer", "upi"],
  userRole: ["admin"],
  referenceType: ["productionEntry", "invoice"],
};

module.exports = {
  auditFields,
  enums,
};

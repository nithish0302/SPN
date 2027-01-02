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

const towelTypeRefFields = {
  towelTypeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "TowelType",
    required: true,
  },
  towelTypeName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
};

const enums = {
  colorType: ["warp", "cone"],
  warpStatus: ["active", "completed"],
  productionStatus: ["active", "voided"],
  invoiceStatus: ["paid", "draft", "finalized", "voided"],
  paymentStatus: ["unpaid", "partial", "paid"],
  customerPaymentType: ["full", "partial"],
  recordStatus: ["active", "voided"],
  coneMovementType: ["receipt", "issue", "return", "reassign_in", "adjustment"],
  towelMovementType: ["production_in", "production_reversal", "invoice_out", "invoice_reversal", "manual_addition"],
  paymentMethod: ["cash", "bank_transfer", "upi"],
  userRole: ["admin", "worker"],
  referenceType: ["productionEntry", "invoice", "manual"],
};

module.exports = {
  auditFields,
  towelTypeRefFields,
  enums,
};

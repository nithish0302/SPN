const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const customerPaymentSchema = new mongoose.Schema(
  {
    groupId: String,
    requestDigest: { type: String, select: false },
    submissionKey: { type: String, unique: true, sparse: true, select: false },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      default: null,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    paymentDate: {
      type: Date,
      required: true,
    },
    paymentMode: {
      type: String,
      enum: ["NEFT", "Cash", "Cheque", "UPI"],
      default: "NEFT",
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    status: {
      type: String,
      enum: enums.recordStatus,
      default: "active",
    },
    voidedAt: {
      type: Date,
      default: null,
    },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    voidReason: {
      type: String,
      default: null,
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "customerPayments",
  }
);

customerPaymentSchema.index({ customerId: 1, paymentDate: -1 });
customerPaymentSchema.index({ status: 1 });

module.exports = mongoose.model("CustomerPayment", customerPaymentSchema);

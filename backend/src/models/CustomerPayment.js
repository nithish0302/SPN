const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const customerPaymentSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    paymentDate: {
      type: Date,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: enums.paymentMethod,
      default: null,
    },
    paymentType: {
      type: String,
      enum: enums.customerPaymentType,
      required: true,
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
      required: true,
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
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "customerPayments",
  }
);

customerPaymentSchema.index({ invoiceId: 1 });
customerPaymentSchema.index({ customerId: 1, paymentDate: -1 });
customerPaymentSchema.index({ status: 1 });

module.exports = mongoose.model("CustomerPayment", customerPaymentSchema);

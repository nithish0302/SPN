const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const paymentAllocationSchema = new mongoose.Schema(
  {
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Invoice",
      required: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    allocatedAmount: {
      type: Number,
      required: true,
      min: 0.0001,
    },
  },
  { _id: true }
);

const customerPaymentSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    allocations: {
      type: [paymentAllocationSchema],
      required: true,
      validate: {
        validator: (items) => Array.isArray(items) && items.length >= 1,
        message: "at least one allocation is required",
      },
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

customerPaymentSchema.index({ "allocations.invoiceId": 1 });
customerPaymentSchema.index({ customerId: 1, paymentDate: -1 });
customerPaymentSchema.index({ status: 1 });

module.exports = mongoose.model("CustomerPayment", customerPaymentSchema);

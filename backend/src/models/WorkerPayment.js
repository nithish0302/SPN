const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const workerPaymentSchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    workerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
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
    productionDate: {
      type: Date,
      required: false,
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
    collection: "workerPayments",
  }
);

workerPaymentSchema.index({ workerId: 1, paymentDate: -1 });
workerPaymentSchema.index({ status: 1 });

module.exports = mongoose.model("WorkerPayment", workerPaymentSchema);

const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    gstNumber: {
      type: String,
      trim: true,
      maxlength: 30,
      default: null,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    shipToName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: null,
    },
    shipToAddress: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    state: {
      type: String,
      trim: true,
      maxlength: 100,
      default: 'Tamil Nadu',
    },
    stateCode: {
      type: String,
      trim: true,
      maxlength: 10,
      default: '33',
    },
    pincode: {
      type: String,
      trim: true,
      maxlength: 6,
      default: null,
    },
    totalInvoiced: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    pendingBalance: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    rates: {
      type: [
        {
          towelTypeId: { type: mongoose.Schema.Types.ObjectId, ref: "TowelType" },
          towelTypeName: { type: String, required: true },
          ratePerTowel: { type: Number, required: true }
        }
      ],
      default: [],
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "customers",
  }
);

customerSchema.index({ name: 1 });
customerSchema.index({ isActive: 1 });

module.exports = mongoose.model("Customer", customerSchema);

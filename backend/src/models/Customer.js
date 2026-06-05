const mongoose = require("mongoose");
const { auditFields } = require("./common");

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
    },
    address: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    gstNumber: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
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
customerSchema.index({ phone: 1 }, { sparse: true });

module.exports = mongoose.model("Customer", customerSchema);

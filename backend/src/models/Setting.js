const mongoose = require("mongoose");
const { auditFields } = require("./common");

const bankDetailsSchema = new mongoose.Schema(
  {
    accountName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    accountNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },
    bankName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    ifsc: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
    },
  },
  { _id: false }
);

const settingSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
    },
    gstNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },
    bankDetails: {
      type: bankDetailsSchema,
      default: () => ({}),
    },
    logo: {
      type: String,
      trim: true,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "settings",
  }
);

settingSchema.index({ isActive: 1 });

module.exports = mongoose.model("Setting", settingSchema);

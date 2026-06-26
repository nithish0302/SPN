const mongoose = require("mongoose");
const { auditFields } = require("./common");

const wrapStockSchema = new mongoose.Schema(
  {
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
    colorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Color",
      required: true,
    },
    colorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    beamNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },
    meter: {
      type: Number,
      required: true,
      min: 0,
    },
    weight: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["available", "in-use", "consumed"],
      default: "available",
      required: true,
    },
    assignedWarpId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Warp",
      default: null,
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
    collection: "wrapstocks",
  }
);

wrapStockSchema.index({ towelTypeId: 1, status: 1 });
wrapStockSchema.index({ colorId: 1, status: 1 });
wrapStockSchema.index({ status: 1 });

module.exports = mongoose.model("WrapStock", wrapStockSchema);

const mongoose = require("mongoose");
const { auditFields } = require("./common");

const towelTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 100,
    },
    requiresWarpNumber: {
      type: Boolean,
      default: false,
      required: true,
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
    collection: "towelTypes",
  }
);

towelTypeSchema.index({ name: 1 }, { unique: true });
towelTypeSchema.index({ isActive: 1 });
towelTypeSchema.index({ requiresWarpNumber: 1, isActive: 1 });

module.exports = mongoose.model("TowelType", towelTypeSchema);

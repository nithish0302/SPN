const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const colorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    colorType: {
      type: String,
      enum: enums.colorType,
      required: true,
    },
    colorSubType: {
      type: String,
      enum: ['cotton', 'catlook', 'both'],
      default: 'both',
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
    collection: "colors",
  }
);

colorSchema.index({ name: 1, colorType: 1 }, { unique: true });
colorSchema.index({ colorType: 1, isActive: 1 });

module.exports = mongoose.model("Color", colorSchema);

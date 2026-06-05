const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const workerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 150,
    },
    warpCapability: {
      type: String,
      enum: enums.warpCapability,
      required: true,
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
    collection: "workers",
  }
);

workerSchema.index({ name: 1 }, { unique: true });
workerSchema.index({ isActive: 1 });
workerSchema.index({ warpCapability: 1, isActive: 1 });

module.exports = mongoose.model("Worker", workerSchema);

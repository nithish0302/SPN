const mongoose = require("mongoose");
const { auditFields } = require("./common");

const workerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 150,
    },
    capableTowelTypeIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "TowelType",
        },
      ],
      required: true,
      validate: {
        validator: (ids) => Array.isArray(ids) && ids.length >= 1,
        message: "at least one capable towel type is required",
      },
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    totalEarnings: {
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
      min: 0,
    },
    notes: {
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
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "workers",
  }
);

workerSchema.index({ name: 1 }, { unique: true });
workerSchema.index({ isActive: 1 });
workerSchema.index({ capableTowelTypeIds: 1, isActive: 1 });

module.exports = mongoose.model("Worker", workerSchema);

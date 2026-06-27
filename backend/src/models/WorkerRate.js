const mongoose = require("mongoose");

const workerRateSchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    perTowelRate: {
      type: Number,
      required: true,
      min: 0,
    },
    effectiveFrom: {
      type: Date,
      required: true,
    },
    effectiveTo: {
      type: Date,
      default: null,
    },
    towelTypeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TowelType",
      default: null,
    },
    towelTypeName: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "workerRates",
  }
);

workerRateSchema.index({ workerId: 1, towelTypeId: 1, effectiveFrom: -1 });
workerRateSchema.index(
  { workerId: 1, towelTypeId: 1, effectiveTo: 1 },
  { sparse: true }
);

workerRateSchema.pre("validate", function () {
  if (this.effectiveTo && this.effectiveTo < this.effectiveFrom) {
    this.invalidate(
      "effectiveTo",
      "effectiveTo must be greater than or equal to effectiveFrom"
    );
  }
});

module.exports = mongoose.model("WorkerRate", workerRateSchema);

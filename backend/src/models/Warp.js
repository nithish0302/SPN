const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const transferHistorySchema = new mongoose.Schema(
  {
    fromWorkerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    fromMachineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      required: true,
    },
    fromMachineNumber: {
      type: String,
      required: true,
      trim: true,
    },
    toWorkerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    toMachineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      required: true,
    },
    toMachineNumber: {
      type: String,
      required: true,
      trim: true,
    },
    transferredAt: {
      type: Date,
      required: true,
    },
    transferredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: true }
);

const warpSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: enums.towelType,
      required: true,
    },
    warpNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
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
    weight: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    length: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    status: {
      type: String,
      enum: enums.warpStatus,
      default: "active",
      required: true,
    },
    assignedWorkerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      default: null,
    },
    assignedMachineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      default: null,
    },
    assignedMachineNumber: {
      type: String,
      trim: true,
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    transferHistory: {
      type: [transferHistorySchema],
      default: [],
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
    collection: "warps",
  }
);

warpSchema.index(
  { warpNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { type: "cotton" },
  }
);
warpSchema.index({ status: 1, type: 1 });
warpSchema.index({
  assignedWorkerId: 1,
  assignedMachineId: 1,
  status: 1,
});
warpSchema.index({ colorId: 1 });

warpSchema.pre("validate", function (next) {
  if (this.type === "cotton") {
    if (!this.warpNumber || !this.warpNumber.trim()) {
      this.invalidate("warpNumber", "warpNumber is required for cotton warps");
    }
  } else if (this.type === "catlook") {
    if (this.warpNumber) {
      this.invalidate("warpNumber", "warpNumber must not be set for catlook warps");
    }
  }

  const isAssigned =
    this.assignedWorkerId || this.assignedMachineId || this.assignedMachineNumber;

  if (this.status === "completed") {
    if (this.assignedWorkerId || this.assignedMachineId || this.assignedMachineNumber) {
      this.invalidate(
        "status",
        "assignment fields must be null when warp status is completed"
      );
    }
  } else if (isAssigned) {
    if (!this.assignedWorkerId || !this.assignedMachineId || !this.assignedMachineNumber) {
      this.invalidate(
        "assignedWorkerId",
        "assignedWorkerId, assignedMachineId, and assignedMachineNumber are all required when assigned"
      );
    }
  }

  next();
});

module.exports = mongoose.model("Warp", warpSchema);

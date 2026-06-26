const mongoose = require("mongoose");
const { auditFields, towelTypeRefFields, enums } = require("./common");
const {
  resolveRequiresWarpNumber,
  resolveRequiresBeamNumber,
} = require("../utils/towelTypeRules");

const assignmentHistorySchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    machineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Machine",
      required: true,
    },
    machineNumber: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      enum: ["assigned", "transferred"],
      required: true,
    },
    assignedAt: {
      type: Date,
      required: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: true }
);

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
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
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
    ...towelTypeRefFields,
    warpNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },
    beamNumber: {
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
    targetTowels: {
      type: Number,
      required: true,
      min: 1,
    },
    goodProduced: {
      type: Number,
      default: 0,
      min: 0,
    },
    defectiveProduced: {
      type: Number,
      default: 0,
      min: 0,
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
    completionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    shortageQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    completionNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    assignmentHistory: {
      type: [assignmentHistorySchema],
      default: [],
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
    partialFilterExpression: {
      warpNumber: { $exists: true, $type: "string", $ne: "" },
    },
  }
);
warpSchema.index({ status: 1, towelTypeId: 1 });
warpSchema.index({
  assignedWorkerId: 1,
  assignedMachineId: 1,
  status: 1,
});
warpSchema.index({ colorId: 1 });

warpSchema.pre("validate", async function () {
  const TowelType = mongoose.model("TowelType");
  const towelType = await TowelType.findById(this.towelTypeId).select(
    "name requiresWarpNumber isActive"
  );

  if (!towelType) {
    this.invalidate("towelTypeId", "towelTypeId must reference a valid towel type");
    return;
  }

  const requiresWarpNumber = resolveRequiresWarpNumber(towelType);
  const requiresBeamNumber = resolveRequiresBeamNumber(towelType);

  if (requiresWarpNumber) {
    if (!this.warpNumber || !this.warpNumber.trim()) {
      this.invalidate(
        "warpNumber",
        "warpNumber is required for cotton towel type"
      );
    }
    if (!this.beamNumber || !this.beamNumber.trim()) {
      this.invalidate(
        "beamNumber",
        "beamNumber is required for cotton towel type"
      );
    }
  } else {
    if (this.warpNumber) {
      this.invalidate(
        "warpNumber",
        "warpNumber must not be set for this towel type"
      );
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
});

module.exports = mongoose.model("Warp", warpSchema);

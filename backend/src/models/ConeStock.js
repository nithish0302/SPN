const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const coneOverrideSchema = new mongoose.Schema(
  {
    used: {
      type: Boolean,
      required: true,
    },
    exceededBy: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    authorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: false }
);

const coneMovementSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: enums.coneMovementType,
      required: true,
    },
    grossWeight: {
      type: Number,
      min: 0.0001,
      default: null,
    },
    cardboardWeight: {
      type: Number,
      min: 0,
      default: null,
    },
    netWeight: {
      type: Number,
      required: true,
      min: 0.0001,
    },
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      default: null,
    },
    stockBefore: {
      type: Number,
      required: true,
      min: 0,
    },
    stockAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    override: {
      type: coneOverrideSchema,
      default: null,
    },
    movementAt: {
      type: Date,
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: true }
);

const coneStockSchema = new mongoose.Schema(
  {
    colorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Color",
      required: true,
      unique: true,
    },
    colorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    netWeightOnHand: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    totalNetReceived: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    totalNetIssued: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    movements: {
      type: [coneMovementSchema],
      default: [],
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "coneStocks",
  }
);

coneStockSchema.index({ colorId: 1 }, { unique: true });
coneStockSchema.index({ netWeightOnHand: 1 });
coneStockSchema.index({ "movements.movementAt": -1 });

coneMovementSchema.pre("validate", function (next) {
  if (this.type === "receipt") {
    if (this.grossWeight == null || this.grossWeight <= 0) {
      this.invalidate("grossWeight", "grossWeight is required for receipt movements");
    }
    if (this.cardboardWeight == null || this.cardboardWeight < 0) {
      this.invalidate(
        "cardboardWeight",
        "cardboardWeight is required for receipt movements"
      );
    }
    const expectedNet = this.grossWeight - this.cardboardWeight;
    if (Math.abs(this.netWeight - expectedNet) > 0.0001) {
      this.invalidate(
        "netWeight",
        "netWeight must equal grossWeight minus cardboardWeight for receipts"
      );
    }
  } else if (this.type === "issue") {
    if (!this.workerId) {
      this.invalidate("workerId", "workerId is required for issue movements");
    }
  }
  next();
});

module.exports = mongoose.model("ConeStock", coneStockSchema);

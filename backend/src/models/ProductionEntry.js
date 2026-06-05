const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const rateSnapshotSchema = new mongoose.Schema(
  {
    perTowelRate: {
      type: Number,
      required: true,
      min: 0,
    },
    workerRateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkerRate",
      required: true,
    },
    effectiveFrom: {
      type: Date,
      required: true,
    },
  },
  { _id: false }
);

const productionRowSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: enums.towelType,
      required: true,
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
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "quantity must be an integer",
      },
    },
    rateSnapshot: {
      type: rateSnapshotSchema,
      required: true,
    },
    earningsAmount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: true }
);

const editHistorySchema = new mongoose.Schema(
  {
    previousRows: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    newRows: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    previousTotalQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    newTotalQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    previousTotalEarnings: {
      type: Number,
      required: true,
      min: 0,
    },
    newTotalEarnings: {
      type: Number,
      required: true,
      min: 0,
    },
    editedAt: {
      type: Date,
      required: true,
    },
    editedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { _id: true }
);

const productionEntrySchema = new mongoose.Schema(
  {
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
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    workerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    productionDate: {
      type: Date,
      required: true,
    },
    rows: {
      type: [productionRowSchema],
      required: true,
      validate: {
        validator: (rows) => Array.isArray(rows) && rows.length >= 1,
        message: "at least one production row is required",
      },
    },
    totalQuantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "totalQuantity must be an integer",
      },
    },
    totalEarningsAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: enums.productionStatus,
      default: "active",
      required: true,
    },
    voidedAt: {
      type: Date,
      default: null,
    },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    voidReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    editHistory: {
      type: [editHistorySchema],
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
    collection: "productionEntries",
  }
);

productionEntrySchema.index({ machineNumber: 1, productionDate: -1 });
productionEntrySchema.index({ machineId: 1, productionDate: -1 });
productionEntrySchema.index({ workerId: 1, productionDate: -1 });
productionEntrySchema.index({
  "rows.type": 1,
  "rows.colorId": 1,
  productionDate: -1,
});
productionEntrySchema.index({ status: 1 });

productionRowSchema.pre("validate", function (next) {
  const expected =
    this.quantity * this.rateSnapshot.perTowelRate;
  if (Math.abs(this.earningsAmount - expected) > 0.0001) {
    this.invalidate(
      "earningsAmount",
      "earningsAmount must equal quantity times rateSnapshot.perTowelRate"
    );
  }
  next();
});

productionEntrySchema.pre("validate", function (next) {
  const rowQtySum = this.rows.reduce((sum, row) => sum + row.quantity, 0);
  const rowEarningsSum = this.rows.reduce(
    (sum, row) => sum + row.earningsAmount,
    0
  );

  if (this.totalQuantity !== rowQtySum) {
    this.invalidate(
      "totalQuantity",
      "totalQuantity must equal the sum of row quantities"
    );
  }
  if (Math.abs(this.totalEarningsAmount - rowEarningsSum) > 0.0001) {
    this.invalidate(
      "totalEarningsAmount",
      "totalEarningsAmount must equal the sum of row earningsAmount values"
    );
  }
  next();
});

module.exports = mongoose.model("ProductionEntry", productionEntrySchema);

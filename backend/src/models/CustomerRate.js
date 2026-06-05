const mongoose = require("mongoose");
const { enums } = require("./common");

const customerRateSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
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
    rate: {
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
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "customerRates",
  }
);

customerRateSchema.index({
  customerId: 1,
  type: 1,
  colorId: 1,
  effectiveFrom: -1,
});
customerRateSchema.index(
  { customerId: 1, effectiveTo: 1 },
  { sparse: true }
);

customerRateSchema.pre("validate", function (next) {
  if (this.effectiveTo && this.effectiveTo < this.effectiveFrom) {
    this.invalidate(
      "effectiveTo",
      "effectiveTo must be greater than or equal to effectiveFrom"
    );
  }
  next();
});

module.exports = mongoose.model("CustomerRate", customerRateSchema);

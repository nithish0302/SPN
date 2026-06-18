const mongoose = require("mongoose");
const { towelTypeRefFields } = require("./common");

const customerRateSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    ...towelTypeRefFields,
    colorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Color",
      default: null,
    },
    colorName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: null,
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
  towelTypeId: 1,
  colorId: 1,
  effectiveFrom: -1,
});
customerRateSchema.index(
  { customerId: 1, effectiveTo: 1 },
  { sparse: true }
);

customerRateSchema.pre("validate", function () {
  if (this.effectiveTo && this.effectiveTo < this.effectiveFrom) {
    this.invalidate(
      "effectiveTo",
      "effectiveTo must be greater than or equal to effectiveFrom"
    );
  }
});

module.exports = mongoose.model("CustomerRate", customerRateSchema);

const mongoose = require("mongoose");
const { enums } = require("./common");

const towelMovementSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: enums.towelMovementType,
      required: true,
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
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    referenceType: {
      type: String,
      enum: enums.referenceType,
      required: true,
    },
    stockBefore: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "stockBefore must be an integer",
      },
    },
    stockAfter: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "stockAfter must be an integer",
      },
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

const towelStockSchema = new mongoose.Schema(
  {
    stockKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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
    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "quantity must be an integer",
      },
    },
    totalProduced: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "totalProduced must be an integer",
      },
    },
    totalInvoiced: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "totalInvoiced must be an integer",
      },
    },
    movements: {
      type: [towelMovementSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: "towelStocks",
  }
);

towelStockSchema.index({ stockKey: 1 }, { unique: true });
towelStockSchema.index({ type: 1, colorId: 1 }, { unique: true });
towelStockSchema.index({ quantity: 1 });
towelStockSchema.index({ "movements.movementAt": -1 });

module.exports = mongoose.model("TowelStock", towelStockSchema);

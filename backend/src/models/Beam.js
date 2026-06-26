const mongoose = require("mongoose");

const beamSchema = new mongoose.Schema(
  {
    beamNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 50,
    },
    status: {
      type: String,
      enum: ["available", "in-use"],
      default: "available",
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
  },
  {
    timestamps: true,
    collection: "beams",
  }
);

beamSchema.index({ beamNumber: 1 }, { unique: true });
beamSchema.index({ status: 1 });

module.exports = mongoose.model("Beam", beamSchema);

const mongoose = require("mongoose");
const { auditFields } = require("./common");

const machineSchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Worker",
      required: true,
    },
    machineNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "machines",
  }
);

machineSchema.index({ workerId: 1, machineNumber: 1 }, { unique: true });
machineSchema.index({ workerId: 1, isActive: 1 });
machineSchema.index({ machineNumber: 1 });

module.exports = mongoose.model("Machine", machineSchema);

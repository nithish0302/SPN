const mongoose = require("mongoose");
const { auditFields, enums } = require("./common");

const invoiceItemSchema = new mongoose.Schema({
  towelTypeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "TowelType",
    required: true,
  },
  towelTypeName: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  hsnCode: {
    type: String,
    required: true,
    default: "520811",
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  rate: {
    type: Number,
    required: true,
    min: 0,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
});

const invoiceSchema = new mongoose.Schema(
  {
    requestDigest: { type: String, select: false },
    submissionKey: { type: String, unique: true, sparse: true, select: false },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
    },
    // Optional for bills issued before seller snapshots were introduced.
    companySnapshot: {
      type: new mongoose.Schema({
        companyName: String, address: String, gstin: String, phone: String,
        email: String, bankName: String, bankAccountHolder: String,
        bankAccountNo: String, bankIfsc: String, bankBranch: String,
        declaration: String,
      }, { _id: false }),
      default: undefined,
    },
    customerSnapshot: {
      name: { type: String, default: "" },
      address: { type: String, default: "" },
      gstin: { type: String, default: "" },
      state: { type: String, default: "Tamil Nadu" },
      stateCode: { type: String, default: "33" },
    },
    shipToSnapshot: {
      name: { type: String, default: "" },
      address: { type: String, default: "" },
      gstin: { type: String, default: "" },
      state: { type: String, default: "Tamil Nadu" },
      stateCode: { type: String, default: "33" },
    },
    items: [invoiceItemSchema],
    subTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    sgstAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    cgstAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    vehicleNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    status: {
      type: String,
      enum: ["draft", "finalized", "paid", "voided"],
      default: "draft",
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
      default: null,
    },
    ...auditFields,
  },
  {
    timestamps: true,
    collection: "invoices",
  }
);

invoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ customerId: 1, date: -1 });
invoiceSchema.index({ status: 1 });

module.exports = mongoose.model("Invoice", invoiceSchema);

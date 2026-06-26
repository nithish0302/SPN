const mongoose = require("mongoose");
const { auditFields, towelTypeRefFields, enums } = require("./common");

const lineItemSchema = new mongoose.Schema(
  {
    ...towelTypeRefFields,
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
    hsn: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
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
    rateOverridden: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const invoiceEditHistorySchema = new mongoose.Schema(
  {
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
    previousTotalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    newTotalAmount: {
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

const invoiceSchema = new mongoose.Schema(
  {
    financialYear: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "sequenceNumber must be an integer",
      },
    },
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 50,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    customerAddress: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    consigneeName: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    consigneeAddress: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    vehicleNumber: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },
    invoiceDate: {
      type: Date,
      required: true,
    },
    lineItems: {
      type: [lineItemSchema],
      required: true,
      validate: {
        validator: (items) => Array.isArray(items) && items.length >= 1,
        message: "at least one line item is required",
      },
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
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
    amountPaid: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    outstanding: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentStatus: {
      type: String,
      enum: enums.paymentStatus,
      default: "unpaid",
      required: true,
    },
    status: {
      type: String,
      enum: enums.invoiceStatus,
      default: "finalized",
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
    editHistory: {
      type: [invoiceEditHistorySchema],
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
    collection: "invoices",
  }
);

invoiceSchema.index({ invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ financialYear: 1, sequenceNumber: 1 }, { unique: true });
invoiceSchema.index({ customerId: 1, invoiceDate: -1 });
invoiceSchema.index({ paymentStatus: 1, invoiceDate: -1 });
invoiceSchema.index({ status: 1 });

lineItemSchema.pre("validate", function () {
  const expected = this.quantity * this.rate;
  if (Math.abs(this.amount - expected) > 0.0001) {
    this.invalidate("amount", "amount must equal quantity times rate");
  }
});

invoiceSchema.pre("validate", function () {
  const lineQtySum = this.lineItems.reduce(
    (sum, item) => sum + item.quantity,
    0
  );
  const lineAmountSum = this.lineItems.reduce(
    (sum, item) => sum + item.amount,
    0
  );
  const expectedTotal = this.subtotal + (this.taxAmount || 0);
  const expectedOutstanding = this.totalAmount - this.amountPaid;

  if (this.totalQuantity !== lineQtySum) {
    this.invalidate(
      "totalQuantity",
      "totalQuantity must equal the sum of line item quantities"
    );
  }
  if (Math.abs(this.subtotal - lineAmountSum) > 0.0001) {
    this.invalidate("subtotal", "subtotal must equal the sum of line item amounts");
  }
  if (Math.abs(this.totalAmount - expectedTotal) > 0.0001) {
    this.invalidate(
      "totalAmount",
      "totalAmount must equal subtotal plus taxAmount"
    );
  }
  if (this.status === "voided") return;

  if (Math.abs(this.outstanding - expectedOutstanding) > 0.0001) {
    this.invalidate(
      "outstanding",
      "outstanding must equal totalAmount minus amountPaid"
    );
  }

  if (this.amountPaid === 0) {
    if (this.paymentStatus !== "unpaid") {
      this.invalidate("paymentStatus", "paymentStatus must be unpaid when amountPaid is 0");
    }
  } else if (Math.abs(this.outstanding) < 0.0001) {
    if (this.paymentStatus !== "paid") {
      this.invalidate("paymentStatus", "paymentStatus must be paid when outstanding is 0");
    }
  } else if (this.outstanding > 0 && this.outstanding < this.totalAmount) {
    if (this.paymentStatus !== "partial") {
      this.invalidate(
        "paymentStatus",
        "paymentStatus must be partial when outstanding is between 0 and totalAmount"
      );
    }
  }
});

module.exports = mongoose.model("Invoice", invoiceSchema);

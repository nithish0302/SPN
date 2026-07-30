const mongoose = require("mongoose");
const { auditFields } = require("./common");

const companySettingsSchema = new mongoose.Schema(
  {
    companyName: { type: String, default: 'S.P.N TEX' },
    address: { type: String, default: '' },
    gstin: { type: String, default: '' },
    state: { type: String, default: 'Tamil Nadu' },
    stateCode: { type: String, default: '33' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    bankName: { type: String, default: '' },
    bankAccountHolder: { type: String, default: 'SPN TEX' },
    bankAccountNo: { type: String, default: '' },
    bankIfsc: { type: String, default: '' },
    bankBranch: { type: String, default: '' },
    declaration: { 
      type: String, 
      default: 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct'
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  {
    timestamps: true,
    collection: "companysettings",
  }
);

module.exports = mongoose.model("CompanySettings", companySettingsSchema);

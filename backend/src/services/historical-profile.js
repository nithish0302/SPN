const { readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const AppError = require("../utils/AppError");

const fields = [
  "companyName", "address", "gstin", "state", "stateCode", "phone", "email",
  "bankName", "bankAccountHolder", "bankAccountNo", "bankIfsc", "bankBranch", "declaration",
];

function parseProfile(bytes, expected) {
  if (createHash("sha256").update(bytes).digest("hex") !== expected) throw Error();
  const { version, company, invoices } = JSON.parse(bytes);
  if (version !== 1 || !Array.isArray(invoices) || !invoices.length) throw Error();
  const snapshot = {};
  for (const field of fields) {
    if (typeof company[field] !== "string" || !company[field].trim()) throw Error();
    snapshot[field] = company[field];
  }
  const numbers = new Map();
  const seen = new Set();
  for (const { id, number } of invoices) {
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id) ||
        typeof number !== "string" || !number.trim() || numbers.has(id) || seen.has(number)) throw Error();
    numbers.set(id, number);
    seen.add(number);
  }
  return { snapshot: Object.freeze(snapshot), numbers };
}

// Only decorate outgoing copies. Never set a field on a persisted Mongoose document.
function historicalInvoices(bills) {
  const file = process.env.SPN_HISTORY_FILE;
  const expected = process.env.SPN_HISTORY_SHA256;
  if ((!file && !expected) || bills.every(b => b.companySnapshot != null)) return bills;
  let profile;
  try {
    profile = parseProfile(readFileSync(file), expected);
  } catch {
    throw new AppError("Historical profile unavailable. Verify the configured file and checksum.", 409);
  }
  return bills.map(bill => {
    if (bill.companySnapshot != null) return bill;
    const number = profile.numbers.get(String(bill._id));
    if (number === undefined) return bill;
    if (number !== bill.invoiceNumber) {
      throw new AppError("Historical invoice number mismatch. Check the original bill.", 409);
    }
    const copy = typeof bill.toJSON === "function" ? bill.toJSON() : bill;
    return { ...copy, companySnapshot: profile.snapshot };
  });
}

module.exports = { historicalInvoices, fields };

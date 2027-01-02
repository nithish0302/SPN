const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createHash } = require("node:crypto");
const { historicalInvoices, fields } = require("../src/services/historical-profile");

test("historical invoice read policy", async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spn-profile-"));
  const previous = { ...process.env };
  t.after(() => {
    for (const key of ["SPN_HISTORY_FILE", "SPN_HISTORY_SHA256"]) {
      if (previous[key] == null) delete process.env[key];
      else process.env[key] = previous[key];
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const file = path.join(dir, "fixture.json");
  const invoice = Object.freeze({ _id: "a".repeat(24), invoiceNumber: "25-26/1" });
  const own = { ...invoice, companySnapshot: { bankName: "Saved" } };
  const company = Object.fromEntries(fields.map(key => [key, "Historical"]));
  const pair = { id: invoice._id, number: invoice.invoiceNumber };
  const write = (data) => {
    const text = JSON.stringify(data);
    fs.writeFileSync(file, text);
    process.env.SPN_HISTORY_FILE = file;
    process.env.SPN_HISTORY_SHA256 = createHash("sha256").update(text).digest("hex");
  };
  delete process.env.SPN_HISTORY_FILE;
  delete process.env.SPN_HISTORY_SHA256;
  assert.equal(historicalInvoices([invoice])[0], invoice);
  write({ version: 1, company: { ...company, privateField: "never expose" }, invoices: [pair] });
  const other = { ...invoice, _id: "b".repeat(24) };
  const [mapped, current, unknown] = historicalInvoices([invoice, own, other]);
  assert.deepEqual(mapped.companySnapshot, company);
  assert.equal(current, own);
  assert.equal(unknown, other);
  assert.equal(invoice.companySnapshot, undefined);
  assert.equal(historicalInvoices([{ ...invoice, toJSON: () => invoice }])[0].companySnapshot.bankName, "Historical");
  const rejects = (bill = invoice) => assert.throws(() => historicalInvoices([bill]), { statusCode: 409 });
  rejects({ ...invoice, invoiceNumber: "26-27/1" });
  fs.appendFileSync(file, " ");
  rejects();
  assert.equal(historicalInvoices([own])[0], own);
  for (const invalid of [
    { version: 1, company: {}, invoices: [pair] },
    { version: 1, company, invoices: [pair, pair] },
    { version: 1, company, invoices: [pair, { id: other._id, number: pair.number }] },
    { version: 2, company, invoices: [pair] },
  ]) {
    write(invalid);
    rejects();
  }
  fs.unlinkSync(file);
  rejects();
});

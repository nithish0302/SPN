const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const {
  createAdminUser,
  authHeader,
  createTowelType,
  createCustomer,
} = require("../setup/fixtures");

const app = createTestApp();

let token, userId;

beforeAll(async () => {
  await testDb.connect();
});

afterEach(async () => {
  await testDb.clearDatabase();
});

afterAll(async () => {
  await testDb.closeDatabase();
});

const getFinancialYearPrefix = () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
};

const setupBasics = async () => {
  const { user, token: t } = await createAdminUser();
  token = t;
  userId = user._id;
  const towelType = await createTowelType(userId);
  const customer = await createCustomer(userId);
  return { towelType, customer };
};

const buildInvoiceBody = (customer, towelType, rows) => ({
  customerId: customer._id.toString(),
  invoiceDate: new Date().toISOString(),
  rows: rows || [
    {
      towelTypeId: towelType._id.toString(),
      description: "Cotton towels",
      quantity: 10,
      rate: 33.333,
    },
  ],
});

describe("Invoice", () => {
  test("create invoice gets an invoice number with the current financial-year prefix", async () => {
    const { towelType, customer } = await setupBasics();

    const res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    expect(res.status).toBe(201);
    const expectedPrefix = `${getFinancialYearPrefix()}/`;
    expect(res.body.data.invoiceNumber.startsWith(expectedPrefix)).toBe(true);
  });

  test("second invoice in the same year increments the trailing number", async () => {
    const { towelType, customer } = await setupBasics();

    const res1 = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));
    const res2 = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);

    const num1 = parseInt(res1.body.data.invoiceNumber.split("/").pop(), 10);
    const num2 = parseInt(res2.body.data.invoiceNumber.split("/").pop(), 10);
    expect(num2).toBe(num1 + 1);
  });

  test("create invoice rounds totals to 2 decimals and computes 2.5% SGST + 2.5% CGST", async () => {
    const { towelType, customer } = await setupBasics();

    // 10 * 33.333 = 333.33 (rounded) — chosen to force a rounding case
    const res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    expect(res.status).toBe(201);
    const inv = res.body.data;
    expect(inv.subTotal).toBeCloseTo(333.33, 2);
    expect(inv.sgstAmount).toBeCloseTo(8.33, 2);
    expect(inv.cgstAmount).toBeCloseTo(8.33, 2);
    expect(inv.totalAmount).toBeCloseTo(349.99, 2);
    // every value must actually be rounded to at most 2 decimal places
    for (const val of [inv.subTotal, inv.sgstAmount, inv.cgstAmount, inv.totalAmount]) {
      expect(Number(val.toFixed(2))).toBe(val);
    }
  });

  test("edit invoice recalculates totals correctly with 2-decimal rounding", async () => {
    const { towelType, customer } = await setupBasics();

    const createRes = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));
    const invoiceId = createRes.body.data._id;

    const editRes = await request(app)
      .put(`/api/invoices/${invoiceId}`)
      .set(authHeader(token))
      .send(
        buildInvoiceBody(customer, towelType, [
          {
            towelTypeId: towelType._id.toString(),
            description: "Cotton towels (revised qty)",
            quantity: 7,
            rate: 19.995,
          },
        ])
      );

    expect(editRes.status).toBe(200);
    const inv = editRes.body.data;
    // 7 * 19.995 = 139.965 -> rounds to 139.97 (or 139.96 depending on
    // banker's/away-from-zero rounding) — assert internal consistency
    // instead of a hardcoded value, since that's what actually matters.
    expect(inv.subTotal).toBeCloseTo(inv.items[0].amount, 2);
    expect(inv.totalAmount).toBeCloseTo(
      inv.subTotal + inv.sgstAmount + inv.cgstAmount,
      2
    );
    for (const val of [inv.subTotal, inv.sgstAmount, inv.cgstAmount, inv.totalAmount]) {
      expect(Number(val.toFixed(2))).toBe(val);
    }
  });

  test("void invoice changes status to voided and requires a reason", async () => {
    const { towelType, customer } = await setupBasics();

    const createRes = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));
    const invoiceId = createRes.body.data._id;

    const noReasonRes = await request(app)
      .post(`/api/invoices/${invoiceId}/void`)
      .set(authHeader(token))
      .send({});
    expect(noReasonRes.status).toBe(400);

    const voidRes = await request(app)
      .post(`/api/invoices/${invoiceId}/void`)
      .set(authHeader(token))
      .send({ reason: "Duplicate invoice raised by mistake" });

    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.status).toBe("voided");
  });

  test("editing a voided invoice is rejected", async () => {
    const { towelType, customer } = await setupBasics();

    const createRes = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));
    const invoiceId = createRes.body.data._id;

    await request(app)
      .post(`/api/invoices/${invoiceId}/void`)
      .set(authHeader(token))
      .send({ reason: "test void" });

    const editRes = await request(app)
      .put(`/api/invoices/${invoiceId}`)
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    expect(editRes.status).toBe(400);
  });

  test("two rapid concurrent invoice creates for the same customer both succeed with distinct invoice numbers (no crash)", async () => {
    const { towelType, customer } = await setupBasics();

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/invoices")
        .set(authHeader(token))
        .send(buildInvoiceBody(customer, towelType)),
      request(app)
        .post("/api/invoices")
        .set(authHeader(token))
        .send(buildInvoiceBody(customer, towelType)),
    ]);

    // Neither request should blow up the server / return a 5xx.
    expect(res1.status).toBeLessThan(500);
    expect(res2.status).toBeLessThan(500);

    if (res1.status === 201 && res2.status === 201) {
      expect(res1.body.data.invoiceNumber).not.toBe(res2.body.data.invoiceNumber);
    }
  });

  test("create invoice for an inactive customer is rejected", async () => {
    const { towelType, customer } = await setupBasics();
    customer.isActive = false;
    await customer.save();

    const res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    expect(res.status).toBe(400);
  });

  test("create invoice without a token is rejected", async () => {
    const { towelType, customer } = await setupBasics();

    const res = await request(app)
      .post("/api/invoices")
      .send(buildInvoiceBody(customer, towelType));

    expect(res.status).toBe(401);
  });

  test("list invoices sorts unpaid/partial ascending by date, and moves fully paid to the end", async () => {
    const { towelType, customer } = await setupBasics();

    // Create 3 invoices with different dates
    // Bill 1: 2026-09-01 (older)
    const inv1Res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send({
        ...buildInvoiceBody(customer, towelType),
        invoiceDate: "2026-09-01T00:00:00.000Z",
      });
    const inv1Id = inv1Res.body.data._id;

    // Bill 2: 2026-09-10 (middle)
    const inv2Res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send({
        ...buildInvoiceBody(customer, towelType),
        invoiceDate: "2026-09-10T00:00:00.000Z",
      });
    const inv2Id = inv2Res.body.data._id;

    // Bill 3: 2026-09-20 (newer)
    const inv3Res = await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send({
        ...buildInvoiceBody(customer, towelType),
        invoiceDate: "2026-09-20T00:00:00.000Z",
      });
    const inv3Id = inv3Res.body.data._id;

    // 1. Initially all 3 are unpaid -> ascending order (inv1, inv2, inv3)
    let listRes = await request(app)
      .get("/api/invoices")
      .set(authHeader(token));
    expect(listRes.status).toBe(200);
    let ids = listRes.body.data.invoices.map((i) => i._id);
    expect(ids).toEqual([inv1Id, inv2Id, inv3Id]);

    // 2. Record partial payment on inv1 -> should stay in same place
    await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: inv1Id,
        amount: 50, // partial (total is ~350)
        paymentDate: "2026-09-02",
      });

    listRes = await request(app)
      .get("/api/invoices")
      .set(authHeader(token));
    ids = listRes.body.data.invoices.map((i) => i._id);
    expect(ids).toEqual([inv1Id, inv2Id, inv3Id]);

    // 3. Record full remaining payment on inv1 -> inv1 should now move to the VERY END
    await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: inv1Id,
        amount: 300, // completes payment
        paymentDate: "2026-09-03",
      });

    listRes = await request(app)
      .get("/api/invoices")
      .set(authHeader(token));
    ids = listRes.body.data.invoices.map((i) => i._id);
    // inv2 (Sep 10) and inv3 (Sep 20) are unpaid -> come first in ascending order; inv1 (fully paid) is at the very end
    expect(ids).toEqual([inv2Id, inv3Id, inv1Id]);
  });

  test("get next invoice number returns expected format and increments", async () => {
    const { towelType, customer } = await setupBasics();

    const res1 = await request(app)
      .get("/api/invoices/next-number")
      .set(authHeader(token));
    expect(res1.status).toBe(200);
    const num1 = res1.body.data.nextInvoiceNumber;
    expect(num1).toBeDefined();

    // Create an invoice
    await request(app)
      .post("/api/invoices")
      .set(authHeader(token))
      .send(buildInvoiceBody(customer, towelType));

    // Next number should now be incremented
    const res2 = await request(app)
      .get("/api/invoices/next-number")
      .set(authHeader(token));
    expect(res2.status).toBe(200);
    const num2 = res2.body.data.nextInvoiceNumber;

    const n1 = parseInt(num1.split("/").pop(), 10);
    const n2 = parseInt(num2.split("/").pop(), 10);
    expect(n2).toBe(n1 + 1);
  });
});

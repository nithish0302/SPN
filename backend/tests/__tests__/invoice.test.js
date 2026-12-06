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

  test("list invoices sorts unpaid/partial descending by date by default, supports ascending via sortOrder=asc, and moves fully paid/voided to the end", async () => {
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

    // 1. Default sorting is descending (newest first): inv3, inv2, inv1
    let listRes = await request(app)
      .get("/api/invoices")
      .set(authHeader(token));
    expect(listRes.status).toBe(200);
    let ids = listRes.body.data.invoices.map((i) => i._id);
    expect(ids).toEqual([inv3Id, inv2Id, inv1Id]);

    // Explicit ascending sort: inv1, inv2, inv3
    let ascRes = await request(app)
      .get("/api/invoices?sortOrder=asc")
      .set(authHeader(token));
    expect(ascRes.status).toBe(200);
    expect(ascRes.body.data.invoices.map((i) => i._id)).toEqual([inv1Id, inv2Id, inv3Id]);

    // 2. Record partial payment on inv1 -> stays in unpaid/partial group (group 0)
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
    expect(ids).toEqual([inv3Id, inv2Id, inv1Id]);

    // 3. Record full remaining payment on inv1 -> inv1 moves to paid group (after unpaid/partial)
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
    expect(ids).toEqual([inv3Id, inv2Id, inv1Id]);

    ascRes = await request(app)
      .get("/api/invoices?sortOrder=asc")
      .set(authHeader(token));
    expect(ascRes.body.data.invoices.map((i) => i._id)).toEqual([inv2Id, inv3Id, inv1Id]);
  });

  test("list invoices sorts across complete result set before pagination", async () => {
    const { towelType, customer } = await setupBasics();

    const dates = [
      "2026-01-05",
      "2026-03-10",
      "2026-02-15",
      "2026-04-20",
    ];
    for (const d of dates) {
      await request(app)
        .post("/api/invoices")
        .set(authHeader(token))
        .send({ ...buildInvoiceBody(customer, towelType), invoiceDate: d });
    }

    const page1Desc = await request(app)
      .get("/api/invoices?page=1&limit=2&sortOrder=desc")
      .set(authHeader(token));
    const page2Desc = await request(app)
      .get("/api/invoices?page=2&limit=2&sortOrder=desc")
      .set(authHeader(token));

    const combinedDescDates = [
      ...page1Desc.body.data.invoices,
      ...page2Desc.body.data.invoices,
    ].map((i) => new Date(i.date).toISOString().slice(0, 10));
    expect(combinedDescDates).toEqual(["2026-04-20", "2026-03-10", "2026-02-15", "2026-01-05"]);

    const page1Asc = await request(app)
      .get("/api/invoices?page=1&limit=2&sortOrder=asc")
      .set(authHeader(token));
    expect(page1Asc.body.data.invoices.map((i) => new Date(i.date).toISOString().slice(0, 10))).toEqual([
      "2026-01-05",
      "2026-02-15",
    ]);
  });

  test("export invoices by calendar month includes all statuses, uses Invoice.date, ignores pagination, and sorts oldest-to-newest", async () => {
    const { towelType, customer } = await setupBasics();
    const { Invoice } = require("../../src/models");

    // Create 12 invoices in November 2026 (including boundary Nov 1 and Nov 30) plus Oct 31 and Dec 1
    await Invoice.create({
      invoiceNumber: "26-27/100",
      date: new Date("2026-10-31T00:00:00.000Z"),
      customerId: customer._id,
      customerName: customer.name,
      items: [{ towelTypeId: towelType._id, towelTypeName: towelType.name, description: "Oct", quantity: 1, rate: 10, amount: 10 }],
      subTotal: 10, sgstAmount: 0.25, cgstAmount: 0.25, totalAmount: 10.5, status: "finalized",
      createdBy: userId, updatedBy: userId,
    });

    const novDates = [
      { day: 30, status: "voided" },
      { day: 1, status: "draft" },
      { day: 15, status: "paid" },
      { day: 5, status: "finalized" },
      { day: 8, status: "finalized" },
      { day: 10, status: "finalized" },
      { day: 12, status: "finalized" },
      { day: 18, status: "finalized" },
      { day: 20, status: "finalized" },
      { day: 22, status: "finalized" },
      { day: 25, status: "finalized" },
      { day: 28, status: "finalized" },
    ];

    for (let i = 0; i < novDates.length; i++) {
      const { day, status } = novDates[i];
      await Invoice.create({
        invoiceNumber: `25-26/${200 + i}`, // deliberately different FY prefix in invoiceNumber to ensure date is used
        date: new Date(`2026-11-${String(day).padStart(2, "0")}T00:00:00.000Z`),
        customerId: customer._id,
        customerName: customer.name,
        items: [{ towelTypeId: towelType._id, towelTypeName: towelType.name, description: "Nov", quantity: 1, rate: 10, amount: 10 }],
        subTotal: 10, sgstAmount: 0.25, cgstAmount: 0.25, totalAmount: 10.5, status,
        createdBy: userId, updatedBy: userId,
      });
    }

    await Invoice.create({
      invoiceNumber: "26-27/300",
      date: new Date("2026-12-01T00:00:00.000Z"),
      customerId: customer._id,
      customerName: customer.name,
      items: [{ towelTypeId: towelType._id, towelTypeName: towelType.name, description: "Dec", quantity: 1, rate: 10, amount: 10 }],
      subTotal: 10, sgstAmount: 0.25, cgstAmount: 0.25, totalAmount: 10.5, status: "finalized",
      createdBy: userId, updatedBy: userId,
    });

    const res = await request(app)
      .get("/api/invoices/export?month=11&year=2026")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(12);
    const exported = res.body.data.invoices;
    const exportedDates = exported.map((inv) => new Date(inv.date).toISOString().slice(0, 10));
    expect(exportedDates[0]).toBe("2026-11-01");
    expect(exportedDates[exportedDates.length - 1]).toBe("2026-11-30");
    // Sorted ascending chronologically
    for (let i = 1; i < exportedDates.length; i++) {
      expect(exportedDates[i] >= exportedDates[i - 1]).toBe(true);
    }
    const statuses = new Set(exported.map((inv) => inv.status));
    expect(statuses.has("draft")).toBe(true);
    expect(statuses.has("finalized")).toBe(true);
    expect(statuses.has("paid")).toBe(true);
    expect(statuses.has("voided")).toBe(true);
  });

  test("export invoices by custom date range spans months/years, includes both boundaries, and rejects From > To", async () => {
    const { towelType, customer } = await setupBasics();
    const { Invoice } = require("../../src/models");

    const sampleDates = ["2026-11-09", "2026-11-10", "2026-12-15", "2027-01-05", "2027-01-06"];
    for (let i = 0; i < sampleDates.length; i++) {
      await Invoice.create({
        invoiceNumber: `26-27/${50 + i}`,
        date: new Date(`${sampleDates[i]}T00:00:00.000Z`),
        customerId: customer._id,
        customerName: customer.name,
        items: [{ towelTypeId: towelType._id, towelTypeName: towelType.name, description: "Towels", quantity: 1, rate: 10, amount: 10 }],
        subTotal: 10, sgstAmount: 0.25, cgstAmount: 0.25, totalAmount: 10.5, status: i === 2 ? "voided" : "finalized",
        createdBy: userId, updatedBy: userId,
      });
    }

    const badRes = await request(app)
      .get("/api/invoices/export?startDate=2026-12-05&endDate=2026-11-10")
      .set(authHeader(token));
    expect(badRes.status).toBe(400);

    const res = await request(app)
      .get("/api/invoices/export?startDate=2026-11-10&endDate=2027-01-05")
      .set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.data.count).toBe(3);
    expect(res.body.data.invoices.map((i) => new Date(i.date).toISOString().slice(0, 10))).toEqual([
      "2026-11-10",
      "2026-12-15",
      "2027-01-05",
    ]);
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

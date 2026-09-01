const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const {
  createAdminUser,
  authHeader,
  createTowelType,
  createCustomer,
} = require("../setup/fixtures");
const { Customer, Invoice } = require("../../src/models");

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

beforeEach(async () => {
  const { user, token: t } = await createAdminUser();
  token = t;
  userId = user._id;
});

const makeInvoice = async (customer, towelType, totalAmount = 500) =>
  Invoice.create({
    invoiceNumber: `TEST/${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date(),
    customerId: customer._id,
    customerName: customer.name,
    items: [
      {
        towelTypeId: towelType._id,
        towelTypeName: towelType.name,
        description: "Towels",
        quantity: 50,
        rate: totalAmount / 52.5, // reverse-engineer roughly, exact value not important
        amount: totalAmount,
      },
    ],
    subTotal: totalAmount,
    sgstAmount: 0,
    cgstAmount: 0,
    totalAmount,
    totalPaid: 0,
    status: "finalized",
    createdBy: userId,
    updatedBy: userId,
  });

describe("Record payment (POST /api/payments)", () => {
  test("recording a partial payment updates customer.pendingBalance and invoice.totalPaid, leaves invoice unpaid", async () => {
    const towelType = await createTowelType(userId);
    const customer = await createCustomer(userId, {
      totalInvoiced: 500,
      totalPaid: 0,
      pendingBalance: 500,
    });
    const invoice = await makeInvoice(customer, towelType, 500);

    const res = await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: invoice._id.toString(),
        amount: 200,
        paymentDate: new Date().toISOString(),
        paymentMode: "NEFT",
      });

    expect(res.status).toBe(201);

    const updatedCustomer = await Customer.findById(customer._id);
    const updatedInvoice = await Invoice.findById(invoice._id);

    expect(updatedCustomer.totalPaid).toBe(200);
    expect(updatedCustomer.pendingBalance).toBe(300);
    expect(updatedInvoice.totalPaid).toBe(200);
    expect(updatedInvoice.status).not.toBe("paid");
  });

  test("recording a payment that covers the full invoice amount auto-sets invoice status to 'paid'", async () => {
    const towelType = await createTowelType(userId);
    const customer = await createCustomer(userId, {
      totalInvoiced: 500,
      totalPaid: 0,
      pendingBalance: 500,
    });
    const invoice = await makeInvoice(customer, towelType, 500);

    const res = await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: invoice._id.toString(),
        amount: 500,
        paymentDate: new Date().toISOString(),
        paymentMode: "Cash",
      });

    expect(res.status).toBe(201);

    const updatedInvoice = await Invoice.findById(invoice._id);
    expect(updatedInvoice.totalPaid).toBe(500);
    expect(updatedInvoice.status).toBe("paid");
  });

  test("two partial payments that together cover the invoice total mark it paid on the second payment", async () => {
    const towelType = await createTowelType(userId);
    const customer = await createCustomer(userId, {
      totalInvoiced: 500,
      totalPaid: 0,
      pendingBalance: 500,
    });
    const invoice = await makeInvoice(customer, towelType, 500);

    await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: invoice._id.toString(),
        amount: 300,
        paymentDate: new Date().toISOString(),
      });

    const res2 = await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        invoiceId: invoice._id.toString(),
        amount: 200,
        paymentDate: new Date().toISOString(),
      });

    expect(res2.status).toBe(201);
    const updatedInvoice = await Invoice.findById(invoice._id);
    expect(updatedInvoice.totalPaid).toBe(500);
    expect(updatedInvoice.status).toBe("paid");
  });

  test("payment with amount <= 0 is rejected", async () => {
    const customer = await createCustomer(userId);

    const res = await request(app)
      .post("/api/payments")
      .set(authHeader(token))
      .send({
        customerId: customer._id.toString(),
        amount: 0,
        paymentDate: new Date().toISOString(),
      });

    expect(res.status).toBe(400);
  });

  test("payment without a token is rejected", async () => {
    const customer = await createCustomer(userId);

    const res = await request(app).post("/api/payments").send({
      customerId: customer._id.toString(),
      amount: 100,
      paymentDate: new Date().toISOString(),
    });

    expect(res.status).toBe(401);
  });
});

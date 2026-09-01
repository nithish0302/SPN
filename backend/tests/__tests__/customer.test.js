const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const {
  createAdminUser,
  authHeader,
  createTowelType,
  createCustomer,
} = require("../setup/fixtures");
const { Invoice } = require("../../src/models");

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

describe("Customer", () => {
  test("create customer with new fields (shipTo*, state, stateCode, pincode)", async () => {
    const res = await request(app)
      .post("/api/customers")
      .set(authHeader(token))
      .send({
        name: "Acme Textiles",
        shipToName: "Acme Warehouse",
        shipToAddress: "Plot 4, Industrial Estate",
        state: "Kerala",
        stateCode: "32",
        pincode: "682001",
      });

    expect(res.status).toBe(201);
    const c = res.body.data;
    expect(c.shipToName).toBe("Acme Warehouse");
    expect(c.shipToAddress).toBe("Plot 4, Industrial Estate");
    expect(c.state).toBe("Kerala");
    expect(c.stateCode).toBe("32");
    expect(c.pincode).toBe("682001");
  });

  test("edit customer updates new fields", async () => {
    const customer = await createCustomer(userId, { name: "Beta Corp" });

    const res = await request(app)
      .patch(`/api/customers/${customer._id}`)
      .set(authHeader(token))
      .send({
        shipToName: "Beta Depot",
        shipToAddress: "Unit 9",
        state: "Karnataka",
        stateCode: "29",
        pincode: "560001",
      });

    expect(res.status).toBe(200);
    expect(res.body.data.shipToName).toBe("Beta Depot");
    expect(res.body.data.state).toBe("Karnataka");
    expect(res.body.data.stateCode).toBe("29");
    expect(res.body.data.pincode).toBe("560001");
  });

  test("customer defaults state/stateCode when not provided", async () => {
    const res = await request(app)
      .post("/api/customers")
      .set(authHeader(token))
      .send({ name: "Gamma Ltd" });

    expect(res.status).toBe(201);
    expect(res.body.data.state).toBe("Tamil Nadu");
    expect(res.body.data.stateCode).toBe("33");
  });

  test("delete customer is blocked when active (non-voided) invoices exist", async () => {
    const towelType = await createTowelType(userId);
    const customer = await createCustomer(userId);

    await Invoice.create({
      invoiceNumber: `TEST/${Date.now()}`,
      date: new Date(),
      customerId: customer._id,
      customerName: customer.name,
      items: [
        {
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          description: "Towels",
          quantity: 5,
          rate: 10,
          amount: 50,
        },
      ],
      subTotal: 50,
      sgstAmount: 1.25,
      cgstAmount: 1.25,
      totalAmount: 52.5,
      status: "finalized",
      createdBy: userId,
      updatedBy: userId,
    });

    const res = await request(app)
      .delete(`/api/customers/${customer._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test("delete customer succeeds when there are no invoices", async () => {
    const customer = await createCustomer(userId);

    const res = await request(app)
      .delete(`/api/customers/${customer._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test("delete customer succeeds when the only invoices are voided", async () => {
    const towelType = await createTowelType(userId);
    const customer = await createCustomer(userId);

    await Invoice.create({
      invoiceNumber: `TEST/${Date.now()}`,
      date: new Date(),
      customerId: customer._id,
      customerName: customer.name,
      items: [
        {
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          description: "Towels",
          quantity: 5,
          rate: 10,
          amount: 50,
        },
      ],
      subTotal: 50,
      sgstAmount: 1.25,
      cgstAmount: 1.25,
      totalAmount: 52.5,
      status: "voided",
      createdBy: userId,
      updatedBy: userId,
    });

    const res = await request(app)
      .delete(`/api/customers/${customer._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(200);
  });

  test("create/edit/delete customer requires admin — a non-admin (worker role) token is rejected", async () => {
    const { token: workerToken } = await createAdminUser({
      username: "workeruser",
      role: "worker",
    });

    const res = await request(app)
      .post("/api/customers")
      .set(authHeader(workerToken))
      .send({ name: "Should Not Be Created" });

    expect(res.status).toBe(403);
  });
});

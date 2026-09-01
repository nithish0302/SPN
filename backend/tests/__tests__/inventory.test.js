const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const {
  createAdminUser,
  authHeader,
  createColor,
  createWorker,
  createTowelType,
} = require("../setup/fixtures");
const { ConeStock, WrapStock } = require("../../src/models");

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

describe("Cone stock — receipt / issue", () => {
  test("recording a receipt increases netWeightOnHand", async () => {
    const color = await createColor(userId, { colorType: "cone" });

    const res = await request(app)
      .post(`/api/cone-stocks/${color._id}/receipt`)
      .set(authHeader(token))
      .send({ netWeight: 50, notes: "initial stock" });

    expect(res.status).toBe(201);
    expect(res.body.data.netWeightOnHand).toBe(50);
  });

  test("issuing more than available stock without override is rejected (400), stock unchanged", async () => {
    const color = await createColor(userId, { colorType: "cone" });
    const worker = await createWorker(userId);

    await request(app)
      .post(`/api/cone-stocks/${color._id}/receipt`)
      .set(authHeader(token))
      .send({ netWeight: 10 });

    const res = await request(app)
      .post(`/api/cone-stocks/${color._id}/issue`)
      .set(authHeader(token))
      .send({ workerId: worker._id.toString(), netWeight: 999 });

    expect(res.status).toBe(400);

    const stock = await ConeStock.findOne({ colorId: color._id });
    expect(stock.netWeightOnHand).toBe(10);
  });

  test("two concurrent issue requests against the same limited stock do not produce a negative or corrupted balance", async () => {
    const color = await createColor(userId, { colorType: "cone" });
    const worker = await createWorker(userId);

    await request(app)
      .post(`/api/cone-stocks/${color._id}/receipt`)
      .set(authHeader(token))
      .send({ netWeight: 100 });

    // Two simultaneous issues of 60 each against a 100kg balance: at most
    // one should be allowed to succeed without override (60 + 60 > 100).
    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/cone-stocks/${color._id}/issue`)
        .set(authHeader(token))
        .send({ workerId: worker._id.toString(), netWeight: 60 }),
      request(app)
        .post(`/api/cone-stocks/${color._id}/issue`)
        .set(authHeader(token))
        .send({ workerId: worker._id.toString(), netWeight: 60 }),
    ]);

    // Neither request should crash the server with a 5xx.
    expect(res1.status).toBeLessThan(500);
    expect(res2.status).toBeLessThan(500);

    const stock = await ConeStock.findOne({ colorId: color._id });

    // The final balance must reflect exactly the successful issues — no
    // lost updates, no double-counting, and never negative.
    expect(stock.netWeightOnHand).toBeGreaterThanOrEqual(0);
    const successCount = [res1, res2].filter((r) => r.status === 201).length;
    expect(stock.netWeightOnHand).toBe(100 - successCount * 60);
  });

  test("two concurrent receipts against the same color both land without a lost update", async () => {
    const color = await createColor(userId, { colorType: "cone" });

    // seed the ConeStock document first (receipt creates it on first call)
    await request(app)
      .post(`/api/cone-stocks/${color._id}/receipt`)
      .set(authHeader(token))
      .send({ netWeight: 10 });

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/cone-stocks/${color._id}/receipt`)
        .set(authHeader(token))
        .send({ netWeight: 25 }),
      request(app)
        .post(`/api/cone-stocks/${color._id}/receipt`)
        .set(authHeader(token))
        .send({ netWeight: 25 }),
    ]);

    expect(res1.status).toBeLessThan(500);
    expect(res2.status).toBeLessThan(500);

    const stock = await ConeStock.findOne({ colorId: color._id });
    const successCount = [res1, res2].filter((r) => r.status === 201).length;
    // If both "succeeded" per HTTP status, the balance must actually
    // reflect both additions (this is where a lost update would show up).
    expect(stock.netWeightOnHand).toBe(10 + successCount * 25);
  });
});

describe("Wrap stock — create (discrete roll records, no running balance in this codebase)", () => {
  test("two concurrent wrap-stock creates for the same towel type/color both persist as separate available rolls", async () => {
    const towelType = await createTowelType(userId);
    const color = await createColor(userId, { colorType: "warp" });

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/wrap-stocks")
        .set(authHeader(token))
        .send({
          towelTypeId: towelType._id.toString(),
          colorId: color._id.toString(),
          meter: 50,
          weight: 5,
        }),
      request(app)
        .post("/api/wrap-stocks")
        .set(authHeader(token))
        .send({
          towelTypeId: towelType._id.toString(),
          colorId: color._id.toString(),
          meter: 60,
          weight: 6,
        }),
    ]);

    expect(res1.status).toBeLessThan(500);
    expect(res2.status).toBeLessThan(500);

    const count = await WrapStock.countDocuments({
      towelTypeId: towelType._id,
      colorId: color._id,
    });
    expect(count).toBe(2);
  });
});

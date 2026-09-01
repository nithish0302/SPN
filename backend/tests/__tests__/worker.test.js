const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const {
  createAdminUser,
  authHeader,
  createTowelType,
  createColor,
  createWorker,
  createMachine,
} = require("../setup/fixtures");
const { Warp, ProductionEntry } = require("../../src/models");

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

describe("Worker delete", () => {
  test("blocked when worker has an active assignment (warp)", async () => {
    const towelType = await createTowelType(userId);
    const color = await createColor(userId);
    const worker = await createWorker(userId);
    const machine = await createMachine(userId, worker._id);

    await Warp.create({
      towelTypeId: towelType._id,
      towelTypeName: towelType.name,
      colorId: color._id,
      colorName: color.name,
      weight: 10,
      length: 100,
      targetTowels: 50,
      status: "active",
      assignedWorkerId: worker._id,
      assignedMachineId: machine._id,
      assignedMachineNumber: machine.machineNumber,
      assignedAt: new Date(),
      createdBy: userId,
      updatedBy: userId,
    });

    const res = await request(app)
      .delete(`/api/workers/${worker._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/active assignment/i);
  });

  test("blocked when worker has unpaid balance > 0 (earnings with no payments)", async () => {
    const towelType = await createTowelType(userId);
    const color = await createColor(userId);
    const worker = await createWorker(userId);
    const machine = await createMachine(userId, worker._id);

    await ProductionEntry.create({
      machineId: machine._id,
      machineNumber: machine.machineNumber,
      workerId: worker._id,
      workerName: worker.name,
      productionDate: new Date(),
      rows: [
        {
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          colorId: color._id,
          colorName: color.name,
          quantity: 10,
          goodQuantity: 10,
          defectiveQuantity: 0,
          rateSnapshot: {
            perTowelRate: 5,
            workerRateId: new (require("mongoose").Types.ObjectId)(),
            effectiveFrom: new Date(),
          },
          earningsAmount: 50,
        },
      ],
      totalQuantity: 10,
      totalEarningsAmount: 50,
      status: "active",
      createdBy: userId,
      updatedBy: userId,
    });

    const res = await request(app)
      .delete(`/api/workers/${worker._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/unpaid balance/i);
  });

  test("succeeds for a worker with no assignments and no balance", async () => {
    const worker = await createWorker(userId);

    const res = await request(app)
      .delete(`/api/workers/${worker._id}`)
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test("delete requires admin", async () => {
    const worker = await createWorker(userId);
    const { token: workerToken } = await createAdminUser({
      username: "notadmin",
      role: "worker",
    });

    const res = await request(app)
      .delete(`/api/workers/${worker._id}`)
      .set(authHeader(workerToken));

    expect(res.status).toBe(403);
  });
});

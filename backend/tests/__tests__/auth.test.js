const request = require("supertest");
const testDb = require("../setup/testDb");
const createTestApp = require("../setup/testApp");
const { createAdminUser, authHeader } = require("../setup/fixtures");

const app = createTestApp();

beforeAll(async () => {
  await testDb.connect();
});

afterEach(async () => {
  await testDb.clearDatabase();
});

afterAll(async () => {
  await testDb.closeDatabase();
});

describe("Auth", () => {
  test("login succeeds with correct credentials and returns a token", async () => {
    await createAdminUser();

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "testadmin", password: "Password123!" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user.username).toBe("testadmin");
  });

  test("login fails with wrong password", async () => {
    await createAdminUser();

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "testadmin", password: "wrong-password" });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test("login fails for unknown username", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "nobody", password: "whatever" });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test("login fails for a deactivated user", async () => {
    await createAdminUser({ isActive: false });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "testadmin", password: "Password123!" });

    expect(res.status).toBe(401);
  });

  test("protected route rejects request with no token", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test("protected route rejects request with an invalid/garbage token", async () => {
    const res = await request(app)
      .get("/api/auth/me")
      .set(authHeader("this.is.not-a-valid-jwt"));

    expect(res.status).toBe(401);
  });

  test("protected route accepts a valid token", async () => {
    const { token } = await createAdminUser();

    const res = await request(app).get("/api/auth/me").set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe("testadmin");
  });
});

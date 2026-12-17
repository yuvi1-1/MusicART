const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

jest.mock("../models/User");
const User = require("../models/User");
const app = require("../app");

process.env.JWT_SECRET = "test-secret";

beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => jest.resetAllMocks());

const fakeUser = { _id: "u1", username: "yuvi", email: "y@x.com", bio: "", avatarUrl: "" };

describe("POST /api/auth/register", () => {
  it("rejects missing fields", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "y@x.com" });
    expect(res.status).toBe(400);
  });

  it("rejects short passwords", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "yuvi", email: "y@x.com", password: "123" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/6 characters/);
  });

  it("rejects an existing email", async () => {
    User.findOne.mockResolvedValue(fakeUser);
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "yuvi", email: "y@x.com", password: "secret123" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("User already exists");
  });

  it("creates a user with a hashed password and returns a token", async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (data) => ({ ...fakeUser, ...data }));
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "yuvi", email: "y@x.com", password: "secret123" });
    expect(res.status).toBe(201);
    expect(jwt.verify(res.body.token, "test-secret").id).toBe("u1");
    const saved = User.create.mock.calls[0][0];
    expect(saved.password).not.toBe("secret123");
    expect(await bcrypt.compare("secret123", saved.password)).toBe(true);
    expect(res.body.user).not.toHaveProperty("password");
  });
});

describe("POST /api/auth/login", () => {
  it("rejects a wrong password", async () => {
    User.findOne.mockResolvedValue({ ...fakeUser, password: await bcrypt.hash("right-pass", 4) });
    const res = await request(app).post("/api/auth/login").send({ email: "y@x.com", password: "wrong-pass" });
    expect(res.status).toBe(400);
  });

  it("returns a token for valid credentials", async () => {
    User.findOne.mockResolvedValue({ ...fakeUser, password: await bcrypt.hash("right-pass", 4) });
    const res = await request(app).post("/api/auth/login").send({ email: "y@x.com", password: "right-pass" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });
});

describe("GET /api/auth/me (protected)", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns 401 for an invalid token", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer not-a-jwt");
    expect(res.status).toBe(401);
  });

  it("returns the current user for a valid token", async () => {
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(fakeUser) });
    const token = jwt.sign({ id: "u1" }, "test-secret");
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe("yuvi");
  });
});

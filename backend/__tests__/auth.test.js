const bcrypt = require("bcryptjs");
const { useApp } = require("./support/setup");
const User = require("../models/User");

const t = useApp();
const register = (body) => t.api.post("/api/auth/register").send({ username: "Yuvi", email: "Y@X.com", password: "secret123", ...body });

describe("register", () => {
  it("creates an account with a hashed password and a lowercase handle", async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ username: "Yuvi", handle: "yuvi", email: "y@x.com" });
    expect(res.body.user).not.toHaveProperty("password");
    const saved = await User.findOne();
    expect(await bcrypt.compare("secret123", saved.password)).toBe(true);
  });

  it.each([
    [{ email: "" }, /Fill in/],
    [{ password: "123" }, /8 characters/],
    [{ username: "no spaces" }, /letters, numbers/],
    [{ email: "nope" }, /email/],
    [{ email: { $gt: "" } }, /Fill in/],
  ])("rejects %j", async (body, message) => {
    const res = await register(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(message);
  });

  it("treats names that differ only in capitals as the same name", async () => {
    await register();
    const res = await register({ username: "YUVI", email: "other@x.com" });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/name is taken/);
  });

  it("lets only one of two simultaneous sign-ups have a name", async () => {
    const both = await Promise.all([register({ email: "a@x.com" }), register({ email: "b@x.com" })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});

describe("log in", () => {
  it("accepts the right password in any email capitals", async () => {
    await register();
    const res = await t.api.post("/api/auth/login").send({ email: "Y@x.COM", password: "secret123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("rejects a wrong password and query tricks", async () => {
    await register();
    for (const body of [{ email: "y@x.com", password: "wrong" }, { email: { $gt: "" }, password: "secret123" }]) {
      expect((await t.api.post("/api/auth/login").send(body)).status).toBe(400);
    }
  });

  it("slows down repeated attempts", async () => {
    process.env.TEST_LIMITS = "1";
    const codes = [];
    for (let i = 0; i < 21; i++) codes.push((await t.api.post("/api/auth/login").send({ email: "y@x.com", password: "x" })).status);
    delete process.env.TEST_LIMITS;
    expect(codes[19]).toBe(400);
    expect(codes[20]).toBe(429);
  });
});

it("updates the bio, and needs a valid token", async () => {
  const user = await t.signUp();
  const res = await t.api.patch("/api/auth/me").set("Authorization", user.token).send({ bio: "Plays guitar" });
  expect(res.body.user.bio).toBe("Plays guitar");
  expect((await t.api.get("/api/auth/me").set("Authorization", "Bearer nonsense")).status).toBe(401);
});

const { useApp } = require("./support/setup");
const { startFakeGoogle, CLIENT_ID } = require("./support/fakeGoogle");
const User = require("../models/User");

const t = useApp();
let google;
const as = (user, method, url, body) => t.api[method](url).set("Authorization", user.token).send(body);
const enter = (credential, username) => t.api.post("/api/auth/google").send({ credential, username });
const login = (email, password) => t.api.post("/api/auth/login").send({ email, password });

beforeAll(async () => {
  google = await startFakeGoogle();
  process.env.GOOGLE_KEYS_URL = google.url;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
beforeEach(() => (process.env.GOOGLE_CLIENT_ID = CLIENT_ID));
afterAll(() => {
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_KEYS_URL;
  return new Promise((done) => google.server.close(done));
});

it("asks new people for a name, then makes their gallery", async () => {
  const note = google.note("mina@gmail.com", { given_name: "Mína Rao" });
  const first = await enter(note);
  expect(first.body).toEqual({ needsName: true, suggestedName: "MinaRao", email: "mina@gmail.com" });
  expect(await User.countDocuments()).toBe(0);

  expect((await enter(note, "no")).status).toBe(400);
  const made = await enter(note, "mina");
  expect(made.status).toBe(201);
  expect(made.body.user).toMatchObject({ username: "mina", email: "mina@gmail.com", hasPassword: false, hasGoogle: true });

  const again = await enter(google.note("mina@gmail.com"));
  expect(again.body.user.handle).toBe("mina");
  // Google keeps the same id when someone changes their address.
  expect((await enter(google.note("new@gmail.com", { sub: "g-mina@gmail.com" }))).body.user.handle).toBe("mina");
});

it("will not take a name that is in use, and suggests a free one", async () => {
  await t.signUp("mina");
  const note = google.note("mina@gmail.com");
  expect((await enter(note, "Mina")).status).toBe(409);
  expect((await enter(note)).body.suggestedName).toMatch(/^mina\d{3,4}$/);
});

it("lets someone back in after they forget their password, and shuts out anyone who had it", async () => {
  const before = (await t.api.post("/api/auth/register").send({ username: "asha", email: "asha@gmail.com", password: "secret123" })).body;
  const back = await enter(google.note("Asha@gmail.com", { sub: "g-asha@gmail.com" }));
  expect(back.body).toMatchObject({ passwordTurnedOff: true, user: { handle: "asha", hasPassword: false } });

  expect((await as({ token: `Bearer ${before.token}` }, "get", "/api/auth/me")).status).toBe(401);
  expect((await login("asha@gmail.com", "secret123")).status).toBe(400);

  const me = { token: `Bearer ${back.body.token}` };
  const set = await as(me, "post", "/api/auth/me/password", { newPassword: "brand new one", credential: google.note("asha@gmail.com") });
  expect(set.body.user.hasPassword).toBe(true);
  expect((await login("asha@gmail.com", "brand new one")).status).toBe(200);
  expect((await enter(google.note("asha@gmail.com"))).body.passwordTurnedOff).toBeUndefined();
});

it("does not hand over an account when Google cannot be sure who owns the email now", async () => {
  await t.api.post("/api/auth/register").send({ username: "asha", email: "asha@oldcompany.com", password: "secret123" });
  expect((await enter(google.note("asha@oldcompany.com"))).status).toBe(409);
  expect((await login("asha@oldcompany.com", "secret123")).status).toBe(200);
  expect((await enter(google.note("asha@oldcompany.com", { hd: "oldcompany.com" }))).status).toBe(200);
});

it("refuses notes that are forged, old, for another site, or unverified", async () => {
  const bad = {
    "signed by someone else": google.note("a@gmail.com", {}, { key: google.stranger }),
    "from an unknown key": google.note("a@gmail.com", {}, { kid: "k9" }),
    "signed with the public key as a password": google.note("a@gmail.com", {}, { key: google.publicKey.export({ type: "spki", format: "pem" }), algorithm: "HS256" }),
    "for another site": google.note("a@gmail.com", { aud: "other.apps.googleusercontent.com" }),
    "from another issuer": google.note("a@gmail.com", { iss: "https://evil.example" }),
    expired: google.note("a@gmail.com", { exp: Math.floor(Date.now() / 1000) - 60 }),
    "with an unverified email": google.note("a@gmail.com", { email_verified: false }),
    "not a note": "hello",
    "a query": { $ne: null },
    missing: undefined,
  };
  for (const [name, note] of Object.entries(bad)) {
    expect([name, (await enter(note, "sneaky")).status]).toEqual([name, 400]);
  }
  expect(await User.countDocuments()).toBe(0);
});

it("connects Google to a password account only with the password", async () => {
  const asha = await t.signUp("asha");
  const credential = google.note("asha.other@gmail.com");
  expect((await as(asha, "post", "/api/auth/me/google", { credential, password: "wrong" })).status).toBe(400);
  expect((await as(asha, "post", "/api/auth/me/google", { credential })).status).toBe(400);
  expect((await as(asha, "post", "/api/auth/me/google", { credential, password: "secret123" })).body.user).toMatchObject({ hasGoogle: true, hasPassword: true });
  expect((await enter(credential)).body.user.handle).toBe("asha");
  expect((await login("asha@x.com", "secret123")).status).toBe(200);

  const ravi = await t.signUp("ravi");
  expect((await as(ravi, "post", "/api/auth/me/google", { credential, password: "secret123" })).status).toBe(409);
});

it("needs a fresh Google sign-in, by the same person, to delete an account", async () => {
  const { body } = await enter(google.note("mina@gmail.com"), "mina");
  const mina = { token: `Bearer ${body.token}` };
  const old = Math.floor(Date.now() / 1000) - 600;
  expect((await as(mina, "post", "/api/auth/me/delete", {})).status).toBe(400);
  expect((await as(mina, "post", "/api/auth/me/delete", { password: "" })).status).toBe(400);
  expect((await as(mina, "post", "/api/auth/me/delete", { credential: google.note("mina@gmail.com", { iat: old }) })).status).toBe(400);
  expect((await as(mina, "post", "/api/auth/me/delete", { credential: google.note("ravi@gmail.com") })).status).toBe(400);
  expect((await as(mina, "post", "/api/auth/me/delete", { credential: google.note("mina@gmail.com") })).status).toBe(200);
  expect(await User.countDocuments()).toBe(0);
});

it("stays off until it is set up, and says so when Google is down", async () => {
  expect((await t.api.get("/api/auth/options")).body).toEqual({ googleClientId: CLIENT_ID });
  google.state.fail = true;
  require("../services/google").forgetKeys();
  expect((await enter(google.note("mina@gmail.com"))).status).toBe(502);
  google.state.fail = false;
  delete process.env.GOOGLE_CLIENT_ID;
  expect((await t.api.get("/api/auth/options")).body).toEqual({ googleClientId: null });
  expect((await enter(google.note("mina@gmail.com"))).status).toBe(404);
});

it("never sends the password or Google id anywhere", async () => {
  const { body } = await enter(google.note("mina@gmail.com"), "mina");
  const asha = await t.signUp("asha");
  await t.log(asha);
  for (const [who, url] of [[asha, "/api/auth/me"], [asha, "/api/auth/me/data"], [asha, "/api/galleries/asha"], [asha, "/api/prints/recent"], [{ token: `Bearer ${body.token}` }, "/api/auth/me"]]) {
    expect(JSON.stringify((await as(who, "get", url)).body)).not.toMatch(/\$2[aby]\$|g-mina|"password"/);
  }
});

const { useApp } = require("./support/setup");
const User = require("../models/User");
const Club = require("../models/Club");
const Print = require("../models/Print");
const Follow = require("../models/Follow");
const Favorite = require("../models/Favorite");

const t = useApp();
const as = (user, method, url, body) => t.api[method](url).set("Authorization", user.token).send(body);

it("changes the password and signs out other devices", async () => {
  const phone = await t.signUp("asha");
  const login = (password) => t.api.post("/api/auth/login").send({ email: "asha@x.com", password });
  const laptop = { token: `Bearer ${(await login("secret123")).body.token}` };

  expect((await as(phone, "post", "/api/auth/me/password", { password: "wrong", newPassword: "longer secret" })).status).toBe(400);
  expect((await as(phone, "post", "/api/auth/me/password", { password: "secret123", newPassword: "short" })).status).toBe(400);
  expect((await as(phone, "post", "/api/auth/me/password", { password: { $ne: "" }, newPassword: "longer secret" })).status).toBe(400);

  const changed = await as(phone, "post", "/api/auth/me/password", { password: "secret123", newPassword: "longer secret" });
  expect(changed.status).toBe(200);
  expect((await as(laptop, "get", "/api/auth/me")).status).toBe(401);
  expect((await as({ token: `Bearer ${changed.body.token}` }, "get", "/api/auth/me")).status).toBe(200);
  expect((await login("secret123")).status).toBe(400);
  expect((await login("longer secret")).status).toBe(200);
});

it("keeps people signed in who joined before passwords could be changed", async () => {
  const asha = await t.signUp("asha");
  await User.collection.updateOne({ handle: "asha" }, { $unset: { sessions: 1 } });
  expect((await as(asha, "get", "/api/auth/me")).status).toBe(200);
});

it("gives people everything they saved, and nothing of anyone else's", async () => {
  const asha = await t.signUp("asha");
  const ravi = await t.signUp("ravi");
  await t.log(asha, { note: "only mine", noteVisibility: "me" });
  await t.log(ravi, { note: "ravi's note" });
  await as(asha, "put", "/api/people/ravi/follow");

  const { body } = await as(asha, "get", "/api/auth/me/data");
  expect(body.account).toMatchObject({ name: "asha", email: "asha@x.com" });
  expect(body.prints).toHaveLength(1);
  expect(body.prints[0]).toMatchObject({ album: "Monsoon Radio", rating: 4.5, note: "only mine", listenedOn: "2026-12-20" });
  expect(body.following).toEqual(["ravi"]);
  const text = JSON.stringify(body);
  expect(text).not.toContain("ravi's note");
  expect(text).not.toContain("ravi@x.com");
  expect(text).not.toMatch(/password|\$2[aby]\$/);
  expect((await t.api.get("/api/auth/me/data")).status).toBe(401);
});

it("deletes an account and everything in it, and leaves other people alone", async () => {
  const asha = await t.signUp("asha");
  const ravi = await t.signUp("ravi");
  await t.log(asha);
  await t.log(ravi);
  await as(asha, "put", "/api/people/ravi/follow");
  await as(ravi, "put", "/api/people/asha/follow");
  const { id } = (await as(asha, "post", "/api/clubs", { name: "Night Owls" })).body;
  await as(ravi, "post", `/api/clubs/join/${(await Club.findById(id)).inviteCode}`);
  await as(asha, "post", `/api/clubs/${id}/rounds`, { albumId: "1007" });
  await t.log(ravi, { albumId: "1007", clubId: id });

  expect((await as(asha, "post", "/api/auth/me/delete", { password: "nope" })).status).toBe(400);
  expect((await as(asha, "post", "/api/auth/me/delete", { password: "secret123" })).status).toBe(200);

  expect((await t.api.get("/api/galleries/asha")).status).toBe(404);
  expect((await as(asha, "get", "/api/auth/me")).status).toBe(401);
  expect(await User.countDocuments()).toBe(1);
  expect(await Print.countDocuments()).toBe(2);
  expect(await Follow.countDocuments()).toBe(0);
  expect(await Favorite.countDocuments()).toBe(0);
  const club = await as(ravi, "get", `/api/clubs/${id}`);
  expect(club.status).toBe(200);
  expect(club.body.club).toMatchObject({ isOwner: true });
  expect((await t.signUp("asha")).handle).toBe("asha");
});

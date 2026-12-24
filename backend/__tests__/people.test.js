const { useApp } = require("./support/setup");
const Club = require("../models/Club");
const Follow = require("../models/Follow");

const t = useApp();
const as = (user, method, url, body) => t.api[method](url).set("Authorization", user.token).send(body);
const follow = (user, handle) => as(user, "put", `/api/people/${handle}/follow`);
const names = (res) => res.body.people.map((p) => p.username);

it("follows and unfollows, and counts both sides", async () => {
  const asha = await t.signUp("Asha");
  const ravi = await t.signUp("ravi");
  expect((await follow(ravi, "asha")).body).toEqual({ followers: 1, following: 0, isFollowing: true, followsYou: false, isBlocked: false });
  expect((await as(asha, "get", "/api/galleries/ravi")).body.follow).toEqual({
    followers: 0, following: 1, isFollowing: false, followsYou: true, isBlocked: false,
  });
  expect((await t.api.get("/api/galleries/asha")).body.follow).toMatchObject({ followers: 1, isFollowing: false });

  const gone = await as(ravi, "delete", "/api/people/asha/follow");
  expect(gone.body).toMatchObject({ followers: 0, isFollowing: false });
  expect((await as(ravi, "delete", "/api/people/asha/follow")).status).toBe(200);
});

it("counts a double tap once", async () => {
  await t.signUp("asha");
  const ravi = await t.signUp("ravi");
  const taps = await Promise.all([1, 2, 3, 4].map(() => follow(ravi, "asha")));
  taps.forEach((res) => expect(res.status).toBe(200));
  expect(await Follow.countDocuments()).toBe(1);
});

it("needs an account, a real person, and someone other than yourself", async () => {
  const asha = await t.signUp("asha");
  expect((await t.api.put("/api/people/asha/follow")).status).toBe(401);
  expect((await t.api.get("/api/prints/following")).status).toBe(401);
  expect((await follow(asha, "nobody")).status).toBe(404);
  expect((await follow(asha, "asha")).status).toBe(400);
});

it("shows new prints from people you follow, and nobody else's", async () => {
  const [asha, ravi, mina] = [await t.signUp("asha"), await t.signUp("ravi"), await t.signUp("mina")];
  await t.log(asha, { note: "just for me", noteVisibility: "me" });
  await t.log(ravi);
  await t.log(mina);
  expect((await as(mina, "get", "/api/prints/following")).body).toEqual({ following: 0, prints: [] });

  await follow(mina, "asha");
  const feed = (await as(mina, "get", "/api/prints/following")).body;
  expect(feed.following).toBe(1);
  expect(feed.prints.map((p) => p.user.username)).toEqual(["asha"]);
  expect(JSON.stringify(feed)).not.toContain("just for me");
});

it("never gives away a club print before the reveal", async () => {
  const [asha, ravi, mina] = [await t.signUp("asha"), await t.signUp("ravi"), await t.signUp("mina")];
  const { id } = (await as(asha, "post", "/api/clubs", { name: "Night Owls" })).body;
  await as(ravi, "post", `/api/clubs/join/${(await Club.findById(id)).inviteCode}`);
  await as(asha, "post", `/api/clubs/${id}/rounds`, { albumId: "1007" });
  await t.log(asha, { albumId: "1007", clubId: id });

  for (const viewer of [ravi, mina]) {
    expect((await as(viewer, "get", "/api/people?q=asha")).body.people[0]).toMatchObject({ printCount: 0, latest: null });
    expect(JSON.stringify((await as(viewer, "get", "/api/people/suggested")).body)).not.toContain("Marigold");
    await follow(viewer, "asha");
    expect((await as(viewer, "get", "/api/prints/following")).body.prints).toEqual([]);
  }
  await t.log(ravi, { albumId: "1007", clubId: id });
  expect((await as(mina, "get", "/api/prints/following")).body.prints).toHaveLength(1);
});

it("lists followers and following, newest first, with their latest print", async () => {
  const [asha, ravi, mina] = [await t.signUp("asha"), await t.signUp("ravi"), await t.signUp("mina")];
  await t.log(ravi);
  await follow(ravi, "asha");
  await follow(mina, "asha");
  await follow(asha, "ravi");

  const followers = await as(asha, "get", "/api/people/asha/followers");
  expect(followers.body.owner).toEqual({ username: "asha", handle: "asha" });
  expect(names(followers)).toEqual(["mina", "ravi"]);
  expect(followers.body.people[1]).toMatchObject({ printCount: 1, isFollowing: true, latest: { rating: 4.5 } });
  expect(names(await t.api.get("/api/people/ravi/following"))).toEqual(["asha"]);
  expect((await t.api.get("/api/people/nobody/followers")).status).toBe(404);
  expect(JSON.stringify(followers.body)).not.toContain("@x.com");
});

it("finds people by the start of their name", async () => {
  await t.signUp("asha");
  await t.signUp("Ashwin");
  await t.signUp("ravi");
  expect(names(await t.api.get("/api/people?q=ASH"))).toEqual(["asha", "Ashwin"]);
  expect(names(await t.api.get("/api/people?q=%40ravi"))).toEqual(["ravi"]);
  expect(names(await t.api.get("/api/people?q=a"))).toEqual([]);
  expect(names(await t.api.get("/api/people?q=.*"))).toEqual([]);
});

it("suggests new followers, then club friends, then people who are active", async () => {
  const [me, fan, friend, active] = [await t.signUp("meera"), await t.signUp("fan"), await t.signUp("friend"), await t.signUp("active")];
  const { id } = (await as(me, "post", "/api/clubs", { name: "Night Owls" })).body;
  await as(friend, "post", `/api/clubs/join/${(await Club.findById(id)).inviteCode}`);
  await follow(fan, "meera");
  await t.log(active);
  await t.log(me);

  const suggested = async () => (await as(me, "get", "/api/people/suggested")).body.people.map((p) => [p.username, p.reason]);
  expect(await suggested()).toEqual([
    ["fan", "Follows you"],
    ["friend", "In Night Owls with you"],
    ["active", "Just heard Monsoon Radio"],
  ]);
  await follow(me, "fan");
  expect((await suggested()).map(([name]) => name)).toEqual(["friend", "active"]);
});

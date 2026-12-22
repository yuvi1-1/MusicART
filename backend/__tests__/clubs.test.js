const { useApp } = require("./support/setup");
const Club = require("../models/Club");
const Round = require("../models/Round");
const Print = require("../models/Print");

const t = useApp();
const as = (user, method, url, body) => t.api[method](url).set("Authorization", user.token).send(body);

async function club(...names) {
  const people = [];
  for (const name of names) people.push(await t.signUp(name));
  const { id } = (await as(people[0], "post", "/api/clubs", { name: "Night Owls" })).body;
  const { inviteCode } = await Club.findById(id);
  for (const p of people.slice(1)) await as(p, "post", `/api/clubs/join/${inviteCode}`);
  const see = async (p) => (await as(p, "get", `/api/clubs/${id}`)).body;
  const pick = (p, albumId = "1007") => as(p, "post", `/api/clubs/${id}/rounds`, { albumId });
  const print = (p, changes) => t.log(p, { albumId: "1007", clubId: id, note: `note by ${p.username}`, ...changes });
  return { id, inviteCode, people, see, pick, print };
}

it("hides prints everywhere until everyone is done, then reveals them", async () => {
  const c = await club("asha", "ravi");
  const [asha, ravi] = c.people;
  const stranger = await t.signUp("stranger");
  expect((await c.pick(asha)).status).toBe(201);

  const made = await c.print(asha, { rating: 1 });
  expect(made.body).toMatchObject({ revealed: false, print: { isSealed: true } });
  const { id } = made.body.print;

  const places = [`/api/prints/${id}`, "/api/prints/recent", "/api/galleries/asha", "/api/music/albums/1007", "/api/music/albums/1007/prints", `/api/clubs/${c.id}`];
  for (const url of places) {
    for (const viewer of [ravi, stranger]) {
      const text = JSON.stringify((await as(viewer, "get", url)).body);
      expect(text).not.toContain(id);
      expect(text).not.toContain("note by asha");
      expect(text).not.toMatch(/"averageRating":1/);
    }
  }
  expect((await t.api.get(`/api/prints/${id}/preview.png`)).status).toBe(404);
  expect((await t.api.get("/api/galleries/asha/preview.png")).status).toBe(404);

  // The owner still sees her own, and the club sees who is done.
  expect((await as(asha, "get", `/api/prints/${id}`)).status).toBe(200);
  expect((await as(asha, "get", "/api/galleries/asha")).body.prints).toHaveLength(1);
  const waiting = await c.see(ravi);
  expect(waiting.current.members.map((m) => [m.username, m.isDone])).toEqual([["asha", true], ["ravi", false]]);
  expect(waiting.current.myPrint).toBeNull();

  expect((await c.print(ravi)).body.revealed).toBe(true);
  const after = await c.see(ravi);
  expect(after.current).toBeNull();
  expect(after.past[0].prints.map((p) => p.user.username)).toEqual(["asha", "ravi"]);
  expect((await t.api.get(`/api/prints/${id}`)).status).toBe(200);
});

it("reveals when the last two finish at the same moment", async () => {
  const c = await club("asha", "ravi");
  await c.pick(c.people[0]);
  const both = await Promise.all(c.people.map((p) => c.print(p)));
  expect(both.some((r) => r.body.revealed)).toBe(true);
  expect(await Print.countDocuments({ sealedUntil: { $exists: true } })).toBe(0);
});

it("reveals when the week is over, even if someone never finished", async () => {
  const c = await club("asha", "ravi");
  await c.pick(c.people[0]);
  const { id } = (await c.print(c.people[0])).body.print;
  const past = new Date(Date.now() - 1000);
  await Round.updateMany({}, { endsAt: past });
  await Print.updateMany({}, { sealedUntil: past });
  expect((await c.see(c.people[1])).past[0].prints).toHaveLength(1);
  expect((await t.api.get(`/api/prints/${id}`)).status).toBe(200);
  expect((await c.print(c.people[1])).status).toBe(409);
});

it("allows one album at a time and one print each, and passes the turn on", async () => {
  const c = await club("asha", "ravi");
  const [asha, ravi] = c.people;
  expect((await c.see(asha)).club.nextPicker.username).toBe("asha");
  const picks = await Promise.all([c.pick(asha), c.pick(ravi, "1002")]);
  expect(picks.map((r) => r.status).sort()).toEqual([201, 409]);
  await Round.updateMany({}, { albumId: "1007" });

  expect((await c.print(asha)).status).toBe(201);
  expect((await c.print(asha)).status).toBe(409);
  expect((await c.print(ravi, { albumId: "1001" })).status).toBe(409);
  await c.print(ravi);
  expect((await c.see(asha)).club.nextPicker.username).toBe("ravi");
  expect((await c.pick(ravi, "1002")).status).toBe(201);
});

it("lets a wrong pick be changed until someone has made a print", async () => {
  const c = await club("asha", "ravi");
  await c.pick(c.people[0]);
  expect((await as(c.people[1], "delete", `/api/clubs/${c.id}/rounds/current`)).status).toBe(200);
  await c.pick(c.people[0], "1002");
  await c.print(c.people[0], { albumId: "1002" });
  expect((await as(c.people[1], "delete", `/api/clubs/${c.id}/rounds/current`)).status).toBe(409);
});

it("does not reveal to a club of one", async () => {
  const c = await club("asha");
  await c.pick(c.people[0]);
  expect((await c.print(c.people[0])).body.revealed).toBe(false);
});

it("keeps outsiders out", async () => {
  const c = await club("asha", "ravi");
  const stranger = await t.signUp("stranger");
  for (const [method, url] of [["get", ""], ["post", "/rounds"], ["delete", "/rounds/current"], ["delete", "/members/me"]]) {
    expect((await as(stranger, method, `/api/clubs/${c.id}${url}`, { albumId: "1007" })).status).toBe(404);
  }
  await c.pick(c.people[0]);
  expect((await c.print(stranger)).status).toBe(404);
  expect((await t.api.get(`/api/clubs/${c.id}`)).status).toBe(401);
});

it("invites people by link, up to eight", async () => {
  const c = await club("asha", "ravi", "three", "four_", "five_", "six_", "seven");
  const invite = await t.api.get(`/api/clubs/join/${c.inviteCode}`);
  expect(invite.body).toMatchObject({ name: "Night Owls", isFull: false, clubId: null });
  expect(JSON.stringify(invite.body)).not.toContain("@x.com");
  expect((await t.api.get("/api/clubs/join/wrong")).status).toBe(404);

  const last = [await t.signUp("eight"), await t.signUp("nine_")];
  const codes = await Promise.all(last.map((p) => as(p, "post", `/api/clubs/join/${c.inviteCode}`)));
  expect(codes.map((r) => r.status).sort()).toEqual([200, 400]);
  expect((await Club.findById(c.id)).members).toHaveLength(8);
  // Joining twice changes nothing.
  expect((await as(c.people[1], "post", `/api/clubs/join/${c.inviteCode}`)).body.id).toBe(c.id);
});

it("handles people leaving: the owner's role moves on, removed people cannot return, the last one closes it", async () => {
  const c = await club("asha", "ravi", "mina");
  const [asha, ravi, mina] = c.people;
  await c.pick(asha);
  await c.print(asha);
  await c.print(ravi);

  expect((await as(ravi, "delete", `/api/clubs/${c.id}/members/${mina.id}`)).status).toBe(403);
  // Mina was the only one still to finish, so removing her reveals the round.
  expect((await as(asha, "delete", `/api/clubs/${c.id}/members/${mina.id}`)).status).toBe(200);
  expect((await c.see(asha)).past[0].prints).toHaveLength(2);
  expect((await as(mina, "post", `/api/clubs/join/${c.inviteCode}`)).status).toBe(404);

  await as(asha, "delete", `/api/clubs/${c.id}/members/me`);
  expect((await c.see(ravi)).club.isOwner).toBe(true);
  await as(ravi, "delete", `/api/clubs/${c.id}/members/me`);
  expect(await Club.countDocuments()).toBe(0);
  expect(await Round.countDocuments()).toBe(0);
  expect(await Print.countDocuments()).toBe(2);
});

it("lists my clubs with what is waiting for me", async () => {
  const c = await club("asha", "ravi");
  await c.pick(c.people[0]);
  await c.print(c.people[0]);
  const mine = async (p) => (await as(p, "get", "/api/clubs")).body.clubs[0];
  expect(await mine(c.people[0])).toMatchObject({ iAmDone: true, waitingFor: 1, round: { albumName: "Marigold Static", isOpen: true } });
  expect(await mine(c.people[1])).toMatchObject({ iAmDone: false, waitingFor: 1 });
});

it("makes and keeps its own log-in secret when none is set", async () => {
  const { prepareSecret } = require("../services/secret");
  delete process.env.JWT_SECRET;
  await prepareSecret();
  const first = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  await prepareSecret();
  expect(process.env.JWT_SECRET).toBe(first);
  expect(first.length).toBeGreaterThan(40);
  process.env.JWT_SECRET = "test-secret";
});

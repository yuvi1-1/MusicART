const { useApp } = require("./support/setup");

const t = useApp();

it("makes a print that anyone can open", async () => {
  const yuvi = await t.signUp();
  const made = await t.log(yuvi);
  expect(made.status).toBe(201);
  expect(made.body.print).toMatchObject({
    albumName: "Monsoon Radio",
    favouriteTrackName: "Chai at 2 a.m.",
    listenNumber: 1,
    art: { rating: 4.5, seed: 21, bands: [92, 231, 204, 268, 187, 312, 176, 355] },
  });

  const seen = await t.api.get(`/api/prints/${made.body.print.id}`);
  expect(seen.body.print).toMatchObject({ isOwner: false, user: { handle: "yuvi" }, note: "Felt like the last train home." });
});

it("takes the album's name from the catalogue, not from the request", async () => {
  const yuvi = await t.signUp();
  const res = await t.log(yuvi, { albumId: "1002", albumName: "Something Else", favouriteTrack: null });
  expect(res.body.print.albumName).toBe("Glass Garden");
});

it("counts repeat listens", async () => {
  const yuvi = await t.signUp();
  await t.log(yuvi);
  expect((await t.log(yuvi, { seed: 99 })).body.print.listenNumber).toBe(2);
});

it("shows a private note only to its owner, everywhere", async () => {
  const yuvi = await t.signUp();
  const { id } = (await t.log(yuvi, { noteVisibility: "me", note: "secret" })).body.print;
  for (const url of [`/api/prints/${id}`, "/api/prints/recent", "/api/galleries/yuvi", "/api/music/albums/1001/prints"]) {
    expect(JSON.stringify((await t.api.get(url)).body)).not.toMatch(/secret|noteVisibility/);
    expect(JSON.stringify((await t.api.get(url).set("Authorization", yuvi.token)).body)).toMatch(/secret/);
  }
});

it.each([
  { rating: 0 }, { rating: 4.2 }, { rating: "5" }, { energy: 2 }, { light: null }, { favouriteTrack: 50 },
  { seed: 1.5 }, { listenedOn: "2999-01-01" }, { listenedOn: "soon" }, { note: "x".repeat(2001) }, { noteVisibility: "friends" },
])("rejects %j", async (change) => {
  const res = await t.log(await t.signUp(), change);
  expect(res.status).toBe(400);
  expect(res.body.message).toBeTruthy();
});

it("needs an account", async () => {
  expect((await t.api.post("/api/prints").send({})).status).toBe(401);
});

it("lets only the owner change or delete a print", async () => {
  const yuvi = await t.signUp();
  const other = await t.signUp("other");
  const { id } = (await t.log(yuvi)).body.print;
  const change = { rating: 2, energy: 0.1, light: 0.1, favouriteTrack: 0, seed: 21, listenedOn: "2026-12-19", note: "", noteVisibility: "everyone" };

  expect((await t.api.put(`/api/prints/${id}`).set("Authorization", other.token).send(change)).status).toBe(403);
  expect((await t.api.delete(`/api/prints/${id}`).set("Authorization", other.token)).status).toBe(403);

  const changed = await t.api.put(`/api/prints/${id}`).set("Authorization", yuvi.token).send(change);
  expect(changed.body.print).toMatchObject({ favouriteTrackName: "Static", art: { rating: 2, energy: 0.1 } });

  await t.api.delete(`/api/prints/${id}`).set("Authorization", yuvi.token);
  expect((await t.api.get(`/api/prints/${id}`)).status).toBe(404);
  expect((await t.api.get("/api/prints/not-an-id")).status).toBe(404);
});

it("hangs prints in the owner's gallery, newest listen first", async () => {
  const yuvi = await t.signUp();
  await t.log(yuvi, { listenedOn: "2026-11-01" });
  await t.log(yuvi, { albumId: "1002", listenedOn: "2026-12-01" });
  const res = await t.api.get("/api/galleries/YUVI");
  expect(res.body.owner.username).toBe("yuvi");
  expect(res.body.owner).not.toHaveProperty("email");
  expect(res.body.prints.map((p) => p.albumName)).toEqual(["Glass Garden", "Monsoon Radio"]);
  expect((await t.api.get("/api/galleries/nobody")).status).toBe(404);
});

it("puts everyone's prints of an album together, with the average rating", async () => {
  await t.log(await t.signUp(), { rating: 5 });
  await t.log(await t.signUp("other"), { rating: 2 });
  expect((await t.api.get("/api/music/albums/1001/prints")).body.prints).toHaveLength(2);
  expect((await t.api.get("/api/music/albums/1001")).body).toMatchObject({ printCount: 2, averageRating: 3.5 });
});

it("draws preview pictures for prints, galleries and albums", async () => {
  const yuvi = await t.signUp();
  const { id } = (await t.log(yuvi)).body.print;
  await t.log(yuvi, { albumId: "1003" });
  for (const url of [`/api/prints/${id}/preview.png`, "/api/galleries/yuvi/preview.png", "/api/music/albums/1002/preview.png"]) {
    const res = await t.api.get(url);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
    expect(res.body.readUInt32BE(16)).toBe(1200);
  }
});

it("saves an album once and removes it", async () => {
  const yuvi = await t.signUp();
  const save = () => t.api.post("/api/favorites").set("Authorization", yuvi.token).send({ albumId: "1004" });
  await save();
  await save();
  const list = () => t.api.get("/api/favorites/me").set("Authorization", yuvi.token);
  expect((await list()).body.favorites).toMatchObject([{ albumName: "Paper Planets" }]);
  await t.api.delete("/api/favorites/1004").set("Authorization", yuvi.token);
  expect((await list()).body.favorites).toHaveLength(0);
});

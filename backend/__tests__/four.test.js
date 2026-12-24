const { useApp } = require("./support/setup");

const t = useApp();
const pick = (albumId, energy = 0.2) => ({ albumId, energy, light: 0.8, seed: 5 });
const FOUR = [pick("1001"), pick("1002", 0.9), pick("1003"), pick("1004")];
const save = (user, four) => t.api.put("/api/auth/me/four").set("Authorization", user.token).send({ four });

test("four albums hang at the top of a gallery, drawn from their own songs", async () => {
  const yuvi = await t.signUp();
  const saved = await save(yuvi, FOUR);
  expect(saved.status).toBe(200);
  const { body } = await t.api.get("/api/galleries/yuvi");
  expect(body.four.map((album) => album.albumId)).toEqual(["1001", "1002", "1003", "1004"]);
  expect(body.four[1].art).toMatchObject({ energy: 0.9, light: 0.8, rating: 5, seed: 5 });
  expect(body.four[0].art.bands.length).toBeGreaterThan(0);
  expect(body.four[0].art.palette).toHaveLength(5);
});

test("a gallery with four albums has a link picture, even with no prints", async () => {
  const yuvi = await t.signUp();
  expect((await t.api.get("/api/galleries/yuvi/preview.png")).status).toBe(404);
  await save(yuvi, FOUR);
  const picture = await t.api.get("/api/galleries/yuvi/preview.png");
  expect(picture.status).toBe(200);
  expect(picture.type).toBe("image/png");
});

test("fewer than four can be saved, and all can be taken down", async () => {
  const yuvi = await t.signUp();
  expect((await save(yuvi, FOUR.slice(0, 2))).body.four).toHaveLength(2);
  expect((await save(yuvi, [])).body.four).toEqual([]);
});

test("rejects five, repeats, bad moods and nonsense", async () => {
  const yuvi = await t.signUp();
  for (const four of [[...FOUR, pick("1005")], [pick("1001"), pick("1001")], [pick("1001", 4)], [{ albumId: "1001" }], "all of them", [null]]) {
    expect((await save(yuvi, four)).status).toBe(400);
  }
  expect((await t.api.put("/api/auth/me/four").send({ four: FOUR })).status).toBe(401);
});

test("the page for picking has a sample picture", async () => {
  expect((await t.api.get("/api/music/featured/four.png")).type).toBe("image/png");
});

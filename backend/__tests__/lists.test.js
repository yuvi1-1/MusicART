const { useApp } = require("./support/setup");

const t = useApp();
const call = (user, method, path, body) => t.api[method](`/api/lists${path}`).set("Authorization", user.token).send(body);

async function setUp() {
  const [asha, ben] = [await t.signUp("asha"), await t.signUp("ben")];
  const { list } = (await call(asha, "post", "", { title: " Rainy bus rides ", about: "Window seat only", albumId: "1001" })).body;
  await call(asha, "put", `/${list.id}/albums/1002`);
  await call(asha, "put", `/${list.id}/albums/1003`);
  return { asha, ben, list, path: `/${list.id}` };
}

test("a list keeps its albums in order, and an album goes in once", async () => {
  const { asha, path } = await setUp();
  const { body } = await call(asha, "put", `${path}/albums/1002`);
  expect(body.list).toMatchObject({ title: "Rainy bus rides", count: 3, isOwner: true });
  expect(body.list.albums.map((a) => a.albumId)).toEqual(["1001", "1002", "1003"]);
  const mine = async (album) => (await call(asha, "get", `/mine?album=${album}`)).body.lists.map((l) => l.hasAlbum);
  expect([await mine("1002"), await mine("1004")]).toEqual([[true], [false]]);
  const open = (await t.api.get(`/api/lists${path}`)).body.list;
  expect(open).toMatchObject({ isOwner: false, user: { handle: "asha" }, albums: [{ name: expect.any(String), artworkUrl: expect.any(String) }, {}, {}] });
});

test("reorder, write notes and take albums out in one save", async () => {
  const { asha, path } = await setUp();
  const albums = [{ albumId: "1003", note: " Loud ", name: "Fake name" }, { albumId: "1001" }, { albumId: "1003" }, { albumId: "9999" }];
  const { body } = await call(asha, "patch", path, { title: "Dry days", albums });
  expect(body.list.title).toBe("Dry days");
  expect(body.list.albums.map((a) => [a.albumId, a.note])).toEqual([["1003", "Loud"], ["1001", ""]]);
  expect(body.list.albums[0].name).not.toBe("Fake name");
});

test("only the owner can change a list", async () => {
  const { ben, path } = await setUp();
  for (const [method, where] of [["patch", path], ["delete", path], ["put", `${path}/albums/1004`], ["delete", `${path}/albums/1001`]]) {
    expect((await call(ben, method, where, { title: "Mine" })).status).toBe(403);
  }
  expect((await t.api.post("/api/lists").send({ title: "x" })).status).toBe(401);
});

test("a private list is only there for its owner", async () => {
  const { asha, ben, path } = await setUp();
  await call(asha, "patch", path, { isPublic: false });
  expect((await call(asha, "get", path)).status).toBe(200);
  expect((await call(ben, "get", path)).status).toBe(404);
  expect((await t.api.get(`/api/lists${path}/preview.png`)).status).toBe(404);
  expect((await t.api.get("/api/lists/recent")).body.lists).toEqual([]);
  expect((await t.api.get("/api/music/albums/1001/lists")).body.lists).toEqual([]);
  expect((await t.api.get("/api/galleries/asha")).body.lists).toEqual([]);
  expect((await t.api.get("/api/galleries/asha").set("Authorization", asha.token)).body.lists).toHaveLength(1);
});

test("public lists show in galleries, on the front page and on album pages, with a picture", async () => {
  const { path } = await setUp();
  for (const where of ["/api/galleries/asha", "/api/lists/recent", "/api/music/albums/1002/lists"]) {
    expect((await t.api.get(where)).body.lists.map((l) => l.title)).toEqual(["Rainy bus rides"]);
  }
  expect((await t.api.get(`/api/lists${path}/preview.png`)).type).toBe("image/png");
});

test("rejects a missing name and long text, and goes away with its owner", async () => {
  const { asha, path } = await setUp();
  for (const body of [{}, { title: "  " }, { title: "x".repeat(81) }, { title: "ok", about: "x".repeat(301) }]) {
    expect((await call(asha, "post", "", body)).status).toBe(400);
  }
  expect((await call(asha, "patch", path, { albums: [{ albumId: "1001", note: "x".repeat(201) }] })).status).toBe(400);
  expect((await call(asha, "patch", path, { albums: "none" })).status).toBe(400);
  expect((await t.api.get("/api/lists/nonsense")).status).toBe(404);
  await t.api.post("/api/auth/me/delete").set("Authorization", asha.token).send({ password: "secret123" });
  expect((await t.api.get(`/api/lists${path}`)).status).toBe(404);
});

const { useApp } = require("./support/setup");

const t = useApp();

beforeAll(() => jest.spyOn(console, "error").mockImplementation(() => {}));

it("finds albums and remembers the search", async () => {
  const first = await t.api.get("/api/music/search?q=glass");
  expect(first.body.albums).toHaveLength(1);
  expect(first.body.albums[0]).toMatchObject({ albumId: "1002", name: "Glass Garden" });
  const calls = t.itunes.state.calls.length;
  await t.api.get("/api/music/search?q=GLASS");
  expect(t.itunes.state.calls).toHaveLength(calls);
});

it("finds an album that Apple's album search leaves out", async () => {
  t.itunes.state.missing = [1004];
  const res = await t.api.get("/api/music/search?q=paper%20planets");
  t.itunes.state.missing = [];
  expect(res.body.albums).toHaveLength(1);
  expect(res.body.albums[0]).toMatchObject({ albumId: "1004", artistName: "Ona Vale" });
});

it("asks for something to search for", async () => {
  expect((await t.api.get("/api/music/search?q=%20")).status).toBe(400);
});

it("returns an album by its id alone, with tracks in order and colours from the cover", async () => {
  const res = await t.api.get("/api/music/albums/1001");
  expect(res.status).toBe(200);
  expect(res.body.album.name).toBe("Monsoon Radio");
  expect(res.body.album.tracks.map((x) => x.name).slice(0, 2)).toEqual(["Static", "Platform 4"]);
  expect(res.body.album.palette).toHaveLength(5);
  res.body.album.palette.forEach((colour) => expect(colour).toMatch(/^#[0-9a-f]{6}$/));
});

it("fetches an album from Apple only once, even for simultaneous visitors", async () => {
  await Promise.all([1, 2, 3, 4].map(() => t.api.get("/api/music/albums/1002")));
  await t.api.get("/api/music/albums/1002");
  expect(t.itunes.state.calls).toHaveLength(1);
});

it("says so when an album does not exist", async () => {
  expect((await t.api.get("/api/music/albums/99")).status).toBe(404);
  expect((await t.api.get("/api/music/albums/abc")).status).toBe(404);
});

it("falls back to saved albums when Apple limits us", async () => {
  await t.api.get("/api/music/albums/1002");
  t.itunes.state.fail = 403;
  const known = await t.api.get("/api/music/search?q=garden");
  expect(known.body).toMatchObject({ limited: true, albums: [{ albumId: "1002" }] });
  const unknown = await t.api.get("/api/music/search?q=marigold");
  expect(unknown.status).toBe(503);
  expect(unknown.body.message).toMatch(/busy/);
});

it("stops before Apple's limit of 20 calls a minute", async () => {
  for (let i = 0; i < 25; i++) await t.api.get(`/api/music/search?q=term${i}`);
  expect(t.itunes.state.calls.length).toBeLessThan(20);
});

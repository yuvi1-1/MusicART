const YoutubeAlbum = require("../models/YoutubeAlbum");
const { startFakeYoutube } = require("./support/fakeYoutube");
const { useApp } = require("./support/setup");

const t = useApp();
let youtube;
const listen = (id = "1001") => t.api.get(`/api/music/albums/${id}/youtube`);
const searches = () => youtube.state.calls.filter((call) => call === "search").length;
const inOrder = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `song${i}`);

beforeAll(async () => {
  youtube = await startFakeYoutube();
  process.env.YOUTUBE_API_URL = youtube.url;
});
beforeEach(() => {
  youtube.reset();
  process.env.YOUTUBE_API_KEY = "test-key";
});
afterAll(() => {
  delete process.env.YOUTUBE_API_KEY;
  return new Promise((done) => youtube.server.close(done));
});

it("finds an album's songs in album order, skipping covers and extras", async () => {
  expect((await listen()).body).toEqual({ videos: inOrder });
  // Saved, so the next person does not use up a search.
  await listen();
  expect(searches()).toBe(1);
});

it("uses the playlist Wikidata knows without searching", async () => {
  youtube.state.playlists.PLmonsoon = youtube.state.playlists.PLalbum;
  await t.api.get("/api/music/albums/1001/story");
  expect((await listen()).body.videos).toEqual(inOrder);
  expect(searches()).toBe(0);
});

it("leaves out songs that cannot play here, and says no when too few are left", async () => {
  youtube.state.videos.get("song3").embeddable = false;
  expect((await listen()).body.videos).toEqual(inOrder.filter((id) => id !== "song3"));
  // An album nobody has put on YouTube, asked for twice, costs one search.
  expect((await listen("1002")).body).toEqual({ videos: [] });
  await listen("1002");
  expect(searches()).toBe(2);
});

it("checks old answers again without a search, and lets the database delete them", async () => {
  await listen();
  await YoutubeAlbum.updateOne({}, { checkedAt: new Date(Date.now() - 21 * 864e5) });
  youtube.state.videos.delete("song7");
  expect((await listen()).body.videos).toEqual(inOrder.slice(0, 7));
  expect(searches()).toBe(1);
  const index = (await YoutubeAlbum.collection.indexes()).find((i) => i.key.checkedAt);
  expect(index.expireAfterSeconds).toBeLessThan(30 * 86400);
});

it("explains when the day's searches are used up, and does not save that as an answer", async () => {
  youtube.state.fail = "quotaExceeded";
  const res = await listen();
  expect(res.status).toBe(503);
  expect(res.body.message).toMatch(/today’s YouTube searches/);
  youtube.state.fail = null;
  expect((await listen()).body.videos).toHaveLength(8);
});

it("is only offered when there is a key", async () => {
  expect((await t.api.get("/api/music/albums/1001")).body.hasYoutube).toBe(true);
  delete process.env.YOUTUBE_API_KEY;
  expect((await t.api.get("/api/music/albums/1001")).body.hasYoutube).toBe(false);
  expect((await listen()).status).toBe(404);
});

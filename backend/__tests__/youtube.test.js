const YoutubeAlbum = require("../models/YoutubeAlbum");
const { startFakeYoutube } = require("./support/fakeYoutube");
const { useApp } = require("./support/setup");
const { matchSongs, searchWords } = require("../services/youtube");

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

it("matches real film songs through different spellings and lengths", () => {
  const album = {
    name: "Rockstar (Original Motion Picture Soundtrack)",
    artistName: "A.R. Rahman",
    tracks: [["Phir Se Ud Chala", 269], ["Jo Bhi Main", 274], ["Katiya Karun", 238], ["Kun Faya Kun", 471], ["Haawa Haawa", 340], ["Tum Ko", 345], ["The Dichotomy of Fame", 161], ["Nadaan Parinde", 384], ["Tum Ho", 317], ["Saadda Haq", 363]]
      .map(([name, seconds]) => ({ name, durationMs: seconds * 1000 })),
  };
  // Titles and lengths as T-Series and others put them on YouTube.
  const videos = [
    ["Unreleased", "ahdukejk", 3478],
    ["Kun Faya Kun - 1 hour loop | Rockstar", "Loops", 3600],
    ["Kun Faya Kun (Guitar Cover) | Rockstar", "Someone", 470],
    ["ROCKSTAR: Phir Se Ud Chala (Full Song) | Ranbir Kapoor, Nargis Fakhri | A. R. Rahman, Mohit Chauhan", "T-Series", 213],
    ["Jo bhi main Lyrical Video | Rockstar | Ranbir Kapoor | A R Rahman", "T-Series", 292],
    ["Katiya Karoon Lyrical Video | Rockstar | Ranbir Kapoor | Nargis Fakhri | A R Rahman", "T-Series", 258],
    ["ROCKSTAR: Kun Faya Kun (Full Video Song) | Ranbir Kapoor | A.R. Rahman, Javed Ali, Mohit Chauhan", "T-Series", 381],
    ["\"HAAWA HAAWA Full Song Rockstar\"| Ranbir Kapoor, Nargis Fakhri", "T-Series", 313],
    ["Tum Ko Dekha Toh Ye Khayal Aaya", "Ghazals", 340],
    ["The Dichotomy of Fame Instrumental Song | Rockstar | Ranbir Kapoor, Nargis Fakhri", "T-Series", 170],
    ["ROCKSTAR: Nadaan Parinde (Lyrical Video) | Ranbir Kapoor | A.R Rahman | Mohit Chauhan, Irshad Kamil", "T-Series", 402],
    ["Rockstar: Tum Ho (Lyrical Video) Song | Ranbir Kapoor | Nargis | A R Rahman, Mohit Chauhan", "T-Series", 322],
    ["Lyrical : Sadda Haq Video Song  | Rockstar | Ranbir Kapoor | Mohit Chauhan | A.R. Rahman", "T-Series", 381],
  ].map(([title, channel, seconds], id) => ({ id, title, channel, seconds }));
  // Only "Tum Ko" is missing: the one with that name is a different song.
  expect(matchSongs(album, videos).map((video) => video?.id ?? null)).toEqual([3, 4, 5, 6, 7, null, 9, 10, 11, 12]);
});

it("searches for one artist when an album credits many", () => {
  const artistName = "Manan Bhardwaj, Vishal Mishra, Pritam, Shreyas Puranik, Harshavardhan Rameshwar & Jaani";
  expect(searchWords({ name: "ANIMAL (Deluxe Edition Album)", artistName })).toBe("ANIMAL Manan Bhardwaj full album");
  expect(searchWords({ name: "IGOR", artistName: "Tyler, The Creator" })).toBe("IGOR Tyler, The Creator full album");
});

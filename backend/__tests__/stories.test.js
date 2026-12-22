const Album = require("../models/Album");
const Print = require("../models/Print");
const { useApp } = require("./support/setup");
const { dateText, agreedDate } = require("../services/stories");

const t = useApp();
const story = async (path) => (await t.api.get(`/api/music/${path}/story`)).body.story;

it("tells the story of an album, with facts and where to play it", async () => {
  const found = await story("albums/1001");
  expect(found.text).toHaveLength(4);
  expect(found.text[0]).toMatch(/^Monsoon Radio is the second studio album/);
  expect(found.source).toEqual({ title: "Monsoon Radio", url: "https://en.wikipedia.org/wiki/Monsoon%20Radio" });
  expect(found.facts).toEqual(
    expect.arrayContaining([{ label: "Produced by", value: "Farida Sen" }, { label: "Genres", value: "Indie pop, dream pop" }, { label: "Awards", value: "Best Alternative Album" }])
  );
  // The older Spotify id is marked as wrong, so it is skipped.
  expect(found).toMatchObject({ kind: "album", spotifyId: "spotifyMonsoon1234567", youtubeId: "PLmonsoon" });
});

it("finds an album by name without mixing it up with something else", async () => {
  expect((await story("albums/1002")).source.title).toBe("Glass Garden (album)");
  // Only a film from another year, and a list of things, share these names.
  expect(await story("albums/1003")).toBeNull();
  expect(await story("albums/1006")).toBeNull();
});

it("tells the story of the film when a soundtrack has none of its own", async () => {
  const found = await story("albums/1005");
  expect(found).toMatchObject({ kind: "film", spotifyId: null, facts: [{ label: "Director", value: "Ishaan Roy" }] });
});

it("reads each story once, and tries again after Wikipedia was down", async () => {
  t.wiki.state.fail = true;
  const down = await t.api.get("/api/music/albums/1001/story");
  expect(down.status).toBe(503);
  expect(down.body.message).toBe("Wikipedia is busy, so the story is missing.");
  t.wiki.state.fail = false;
  expect((await story("albums/1001")).text).toHaveLength(4);
  const calls = t.wiki.state.calls.length;
  await story("albums/1001");
  expect(t.wiki.state.calls).toHaveLength(calls);
});

it("asks again when Wikipedia is busy for a moment", async () => {
  t.wiki.state.busy = 2;
  expect((await story("albums/1002")).source.title).toBe("Glass Garden (album)");
});

it("shows an artist with their albums, once each and newest first", async () => {
  const { body } = await t.api.get("/api/music/artists/9000");
  expect(body.artist).toMatchObject({ name: "The Late Locals", genre: "Indie Pop" });
  // The deluxe copy and an album they only appear on are left out.
  expect(body.albums.map((album) => album.name)).toEqual(["Monsoon Radio"]);
  expect(body.artist.palette).toHaveLength(5);
  expect((await t.api.get("/api/music/artists/123")).status).toBe(404);
  expect((await t.api.get("/api/music/artists/abc")).status).toBe(404);
});

it("tells the story of a band, with who is in it now", async () => {
  const found = await story("artists/9000");
  // Empty brackets left behind by a pronunciation are tidied up.
  expect(found.text[0]).toMatch(/^The Late Locals \(also written as Late Locals\) are/);
  expect(found.facts).toEqual([
    { label: "Formed", value: "2016" }, { label: "From", value: "Mumbai" }, { label: "Members", value: "Ishaan Roy, Leela Pinto" },
    { label: "Former members", value: "Dev Anand Rao" }, { label: "Genres", value: "Indie pop" },
  ]);
  expect(found.photo).toMatchObject({ credit: "Asha & Co", license: "CC BY-SA 4.0" });
  expect(found.website).toBe("https://latelocals.example");
});

it("tells the story of a person found by name", async () => {
  const found = await story("artists/9001");
  expect(found.facts).toEqual([
    { label: "Born", value: "12 March 1988" }, { label: "From", value: "Kochi" }, { label: "Plays", value: "Veena" }, { label: "Genres", value: "Ambient music" },
  ]);
  expect(found.photo).toBeNull();
});

it("counts an artist's prints, but never one still hidden by a club", async () => {
  await t.log(await t.signUp());
  const look = async () => (await t.api.get("/api/music/artists/9000")).body;
  const open = await look();
  expect(open.albums[0]).toMatchObject({ printCount: 1, averageRating: 4.5 });
  expect(open.prints).toHaveLength(1);

  await Print.updateMany({}, { sealedUntil: new Date(Date.now() + 60_000) });
  const hidden = await look();
  expect(hidden.albums[0]).toMatchObject({ printCount: 0, averageRating: null });
  expect(hidden.prints).toHaveLength(0);
});

it("fetches old copies of albums again, and keeps them if that fails", async () => {
  await t.api.get("/api/music/albums/1001");
  await Album.updateOne({ albumId: "1001" }, { $set: { detailsVersion: 1, artistId: "" } });
  t.itunes.state.fail = 503;
  expect((await t.api.get("/api/music/albums/1001")).body.album.name).toBe("Monsoon Radio");
  t.itunes.state.fail = 0;
  expect((await t.api.get("/api/music/albums/1001")).body.album.artistId).toBe("9000");
});

it("fills the front page a few albums at a time, in the chosen order", async () => {
  const names = async () => (await t.api.get("/api/music/featured")).body.albums.map((album) => album.name);
  expect(await names()).toEqual(["Concrete Summer", "Monsoon Radio", "Glass Garden", "Paper Planets"]);
  expect(await names()).toHaveLength(6);
  expect(await names()).toHaveLength(6);
});

it("writes only as much of a date as is known", () => {
  expect(dateText({ time: "+1967-01-06T00:00:00Z", precision: 11 })).toBe("6 January 1967");
  expect(dateText({ time: "+2016-05-00T00:00:00Z", precision: 10 })).toBe("May 2016");
  expect(dateText({ time: "+1960-00-00T00:00:00Z", precision: 8 })).toBeNull();
  expect(dateText(undefined)).toBeNull();
});

it("shows a date only if the article agrees with it", () => {
  const [born1966, born1967] = ["+1966-01-06T00:00:00Z", "+1967-01-06T00:00:00Z"].map((time) => ({ time, precision: 11 }));
  expect(agreedDate([born1966, born1967], ["He was born on 6 January 1967."])).toBe("6 January 1967");
  expect(agreedDate([born1966], ["He was born on 6 January 1967."])).toBeNull();
  expect(agreedDate([born1967, { time: "+1967-00-00T00:00:00Z", precision: 9 }], ["Born in 1967."])).toBe("6 January 1967");
  // With no article there is nothing to disagree with, unless there are two.
  expect(agreedDate([born1966])).toBe("6 January 1966");
  expect(agreedDate([born1966, born1967])).toBeNull();
});

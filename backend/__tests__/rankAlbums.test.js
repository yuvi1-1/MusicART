const { rankAlbums } = require("../services/rankAlbums");

const album = (albumId, name, artistName) => ({ albumId, name, artistName });
const names = (term, ...lists) => rankAlbums(term, lists).map((a) => a.name);

it("puts the album you named ahead of remixes and other albums", () => {
  const albums = [
    album("1", "Low Tide B-Sides & Remixes - EP", "Harbour Lights"),
    album("2", "Slow Boat", "Harbour Lights"),
    album("3", "Harbour Lights Low Tide (House Remix) - Single", "DJ Pier"),
  ];
  const fromSongs = [album("2", "Slow Boat", "Harbour Lights"), album("4", "Low Tide", "Harbour Lights")];
  expect(names("low tide harbour lights", albums, fromSongs)).toEqual([
    "Low Tide",
    "Low Tide B-Sides & Remixes - EP",
    "Slow Boat",
    "Harbour Lights Low Tide (House Remix) - Single",
  ]);
});

it("puts an artist's albums ahead of their singles", () => {
  expect(
    names("harbour lights", [
      album("1", "Buoy - Single", "Harbour Lights"),
      album("2", "Slow Boat", "Harbour Lights"),
      album("3", "Low Tide", "Harbour Lights"),
    ])
  ).toEqual(["Slow Boat", "Low Tide", "Buoy - Single"]);
});

it("lists an album once and keeps its best place", () => {
  const a = album("1", "First", "Someone");
  const b = album("2", "Second", "Someone");
  const c = album("3", "Third", "Someone");
  expect(names("someone", [a, b, c], [c, c, a])).toEqual(["First", "Third", "Second"]);
});

it("ignores accents, capitals and apostrophes, and reads Hindi names", () => {
  expect(names("cafe dont", [album("1", "Other", "Nobody"), album("2", "Don’t", "CAFÉ")])[0]).toBe("Don’t");
  expect(names("रात की रेल", [album("1", "दिन", "क"), album("2", "रात की रेल", "ख")])[0]).toBe("रात की रेल");
});

it("matches initials however they are typed, and film names without the soundtrack label", () => {
  const films = [
    album("1", "Monsoon (Original Motion Picture Soundtrack)", "K.J. Varma"),
    album("2", "Night Train (Original Motion Picture Soundtrack)", "K. J. Varma"),
    album("3", "Best of K.J. Varma", "K.J. Varma"),
  ];
  for (const term of ["night train kj varma", "Night Train K.J. Varma", "k j varma night train"]) {
    expect(names(term, films)[0]).toBe("Night Train (Original Motion Picture Soundtrack)");
  }
});

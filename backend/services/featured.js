const Album = require("../models/Album");
const { getAlbum } = require("./albums");

// The front page shows a different one each day. Chosen for covers with strong
// colours, and for being loved in different places and decades.
const PICKS = [
  "1440838039", // Currents, Tame Impala
  "1123241840", // Rockstar, A.R. Rahman
  "1739079974", // BRAT, Charli xcx
  "1463409338", // IGOR, Tyler, The Creator
  "1498121188", // The New Abnormal, The Strokes
  "1130322055", // Dil Se, A.R. Rahman
  "617154241", // Random Access Memories, Daft Punk
  "1428764777", // Melodrama, Lorde
  "268443092", // Kind of Blue, Miles Davis
  "1499385848", // After Hours, The Weeknd
  "1441164426", // Abbey Road, The Beatles
  "1146195596", // Blonde, Frank Ocean
];

// Only a few at a time, so the front page never uses up Apple's limit.
const FETCH_AT_ONCE = 4;

async function featuredAlbums() {
  const ids = process.env.FEATURED_ALBUMS ? process.env.FEATURED_ALBUMS.split(",") : PICKS;
  const saved = await Album.find({ albumId: { $in: ids } }).select("albumId name artistName artworkUrl palette paletteFromCover tracks.durationMs").lean();
  const missing = ids.filter((id) => !saved.some((album) => album.albumId === id)).slice(0, FETCH_AT_ONCE);
  const fetched = await Promise.allSettled(missing.map((id) => getAlbum(id)));
  return [...saved, ...fetched.filter((r) => r.status === "fulfilled").map((r) => r.value)]
    .filter((album) => album.paletteFromCover && album.tracks.length)
    .sort((a, b) => ids.indexOf(a.albumId) - ids.indexOf(b.albumId));
}

module.exports = { featuredAlbums };

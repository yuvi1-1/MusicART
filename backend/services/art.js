const ENGINE_VERSION = 1;

/** What the engine needs to draw an album with this mood. */
const artOf = (album, { energy, light, rating = 5, favouriteTrack = null, seed }) => ({
  engine: ENGINE_VERSION,
  palette: album.palette,
  bands: album.tracks.map((track) => Math.round(track.durationMs / 1000) || 180),
  energy,
  light,
  rating,
  favouriteTrack,
  seed,
});

const isMood = (value) => typeof value === "number" && value >= 0 && value <= 1;
const isSeed = (value) => Number.isInteger(value) && value >= 0 && value <= 2 ** 31;

module.exports = { artOf, isMood, isSeed };

const Album = require("../models/Album");
const Cache = require("./cache");
const itunes = require("./itunes");
const { paletteFromCover, standInPalette, PALETTE_VERSION } = require("./palette");
const { HttpError } = require("../middleware/errors");

// Raise this when we start saving something new about albums, and old copies
// are fetched again the next time someone opens them.
const DETAILS_VERSION = 2;

const searches = new Cache(500, 60 * 60 * 1000);
// Albums being fetched right now, so ten people opening a new album at the
// same moment cause one request to Apple, not ten.
const fetching = new Map();

const BUSY = "Music search is busy. Try again in a minute.";

async function readPalette(album) {
  try {
    return {
      palette: await paletteFromCover(album.artworkUrl),
      paletteFromCover: true,
      paletteVersion: PALETTE_VERSION,
    };
  } catch (error) {
    console.error(`Could not read the cover of album ${album.albumId}:`, error.message);
    return { palette: standInPalette(album.albumId), paletteFromCover: false };
  }
}

async function fetchAlbum(albumId, options) {
  let album;
  try {
    album = await itunes.lookupAlbum(albumId, options);
  } catch (error) {
    if (error instanceof itunes.BusyError) throw new HttpError(503, BUSY);
    throw new HttpError(502, "Could not reach the music catalogue. Try again.");
  }
  if (!album) throw new HttpError(404, "Album not found");

  return Album.findOneAndUpdate(
    { albumId },
    { $set: { ...album, ...(await readPalette(album)), detailsVersion: DETAILS_VERSION } },
    { upsert: true, returnDocument: "after" }
  );
}

/** The album from our database, or from Apple the first time anyone asks for it. */
async function getAlbum(albumId, options) {
  if (!/^\d{1,15}$/.test(albumId)) throw new HttpError(404, "Album not found");

  const saved = await Album.findOne({ albumId });
  if (saved && saved.detailsVersion !== DETAILS_VERSION) {
    try {
      return await fetchAlbum(albumId, options);
    } catch {
      // The copy we have is still good. Try again next time.
      return saved;
    }
  }
  if (saved) {
    const upToDate = saved.paletteFromCover && saved.paletteVersion === PALETTE_VERSION;
    if (!upToDate && saved.artworkUrl) {
      const next = await readPalette(saved);
      if (next.paletteFromCover) await saved.set(next).save();
    }
    return saved;
  }

  if (!fetching.has(albumId)) {
    fetching.set(albumId, fetchAlbum(albumId, options).finally(() => fetching.delete(albumId)));
  }
  return fetching.get(albumId);
}

/** Search Apple. If its limit is used up, search the albums we already have. */
async function searchAlbums(term) {
  const key = term.toLowerCase();
  const known = searches.get(key);
  if (known) return { albums: known, limited: false };

  try {
    const albums = await itunes.searchAlbums(term);
    searches.set(key, albums);
    return { albums, limited: false };
  } catch (error) {
    const words = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const albums = await Album.find({ $or: [{ name: words }, { artistName: words }] })
      .select("-_id albumId name artistName artistId artworkUrl genre releaseDate albumUrl")
      .limit(24)
      .lean();
    if (albums.length) return { albums, limited: true };
    if (error instanceof itunes.BusyError) throw new HttpError(503, BUSY);
    throw new HttpError(502, "Could not reach the music catalogue. Try again.");
  }
}

module.exports = { getAlbum, searchAlbums, clearSearches: () => searches.clear() };

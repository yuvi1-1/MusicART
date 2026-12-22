const Album = require("../models/Album");
const Artist = require("../models/Artist");
const Print = require("../models/Print");
const itunes = require("./itunes");
const { paletteFromCover } = require("./palette");
const { recordKey } = require("./names");
const { HttpError } = require("../middleware/errors");

const FRESH_FOR = 14 * 24 * 60 * 60 * 1000;
const fetching = new Map();

const isSmall = (album) => / - (Single|EP)$/i.test(album.name);

/** One entry per record, newest first. Apple lists clean, deluxe and regional copies too. */
function tidy(albums, artistName) {
  const seen = new Map();
  const shortestFirst = [...albums].sort((a, b) => a.name.length - b.name.length);
  for (const album of shortestFirst) {
    const key = `${recordKey({ albumName: album.name, artistName })}|${isSmall(album)}`;
    if (!seen.has(key)) seen.set(key, album);
  }
  return [...seen.values()].sort((a, b) => new Date(b.releaseDate || 0) - new Date(a.releaseDate || 0));
}

/** Colours from the album people here have drawn most, or else the newest one. */
async function pickPalette(albums) {
  const ids = albums.map((album) => album.albumId);
  const [favourite] = await Print.aggregate([
    { $match: { albumId: { $in: ids }, ...Print.open() } },
    { $sortByCount: "$albumId" },
    { $limit: 1 },
  ]);
  const chosen = albums.find((a) => a.albumId === favourite?._id) || albums.find((a) => !isSmall(a)) || albums[0];
  if (!chosen?.artworkUrl) return [];
  const saved = await Album.findOne({ albumId: chosen.albumId, paletteFromCover: true }).select("palette");
  return saved?.palette || paletteFromCover(chosen.artworkUrl).catch(() => []);
}

async function fetchArtist(artistId) {
  let found;
  try {
    found = await itunes.lookupArtist(artistId);
  } catch (error) {
    if (error instanceof itunes.BusyError) throw new HttpError(503, "Music search is busy. Try again in a minute.");
    throw new HttpError(502, "Could not reach the music catalogue. Try again.");
  }
  if (!found) throw new HttpError(404, "Artist not found");
  const albums = tidy(found.albums, found.name);
  return Artist.findOneAndUpdate(
    { artistId },
    { $set: { ...found, albums, albumsAt: new Date(), palette: await pickPalette(albums) } },
    { upsert: true, returnDocument: "after" }
  );
}

/** The artist from our database, or from Apple if ours is missing or old. */
async function getArtist(artistId) {
  if (!/^\d{1,15}$/.test(artistId)) throw new HttpError(404, "Artist not found");
  const saved = await Artist.findOne({ artistId });
  if (saved && Date.now() - saved.albumsAt < FRESH_FOR) return saved;

  if (!fetching.has(artistId)) fetching.set(artistId, fetchArtist(artistId).finally(() => fetching.delete(artistId)));
  try {
    return await fetching.get(artistId);
  } catch (error) {
    if (saved) return saved;
    throw error;
  }
}

module.exports = { getArtist };

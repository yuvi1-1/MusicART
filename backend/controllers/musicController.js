const Print = require("../models/Print");
const albums = require("../services/albums");
const { previewImage } = require("../services/previewImage");
const { toPublicPrint } = require("./printController");
const { HttpError } = require("../middleware/errors");

async function searchAlbums(req, res) {
  const term = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!term) throw new HttpError(400, "Type an album or artist to search");
  if (term.length > 80) throw new HttpError(400, "That search is too long");
  res.json(await albums.searchAlbums(term));
}

function toPublicAlbum(album) {
  return {
    albumId: album.albumId,
    name: album.name,
    artistName: album.artistName,
    artworkUrl: album.artworkUrl,
    genre: album.genre,
    releaseDate: album.releaseDate,
    albumUrl: album.albumUrl,
    tracks: album.tracks,
    palette: album.palette,
  };
}

async function getAlbum(req, res) {
  const album = await albums.getAlbum(req.params.id);
  const [stats] = await Print.aggregate([
    { $match: { albumId: album.albumId, ...Print.open() } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$art.rating" } } },
  ]);

  res.json({
    album: toPublicAlbum(album),
    printCount: stats?.count || 0,
    averageRating: stats ? Number(stats.average.toFixed(1)) : null,
  });
}

/** Everyone's print of one album. */
async function getAlbumPrints(req, res) {
  const prints = await Print.find({ albumId: req.params.id, ...Print.open() })
    .sort({ createdAt: -1 })
    .limit(120)
    .populate("user", "username handle");
  res.json({ prints: prints.filter((p) => p.user).map((p) => toPublicPrint(p, req.user)) });
}

async function getAlbumPreview(req, res) {
  const album = await albums.getAlbum(req.params.id);
  const art = {
    palette: album.palette,
    bands: bandsOf(album),
    energy: 0.2,
    light: 0.8,
    rating: 5,
    favouriteTrack: null,
    seed: Number(album.albumId) % 65536,
  };
  const png = await previewImage(`album:${album.albumId}:${album.palette.join()}`, [art]);
  res.type("png").set("Cache-Control", "public, max-age=86400, s-maxage=604800").send(png);
}

/** Track lengths in whole seconds. Tracks with no length count as three minutes. */
function bandsOf(album) {
  return album.tracks.map((track) => Math.round(track.durationMs / 1000) || 180);
}

module.exports = { searchAlbums, getAlbum, getAlbumPrints, getAlbumPreview };

const Print = require("../models/Print");
const albums = require("../services/albums");
const artists = require("../services/artists");
const { albumStory, artistStory } = require("../services/stories");
const youtube = require("../services/youtube");
const { featuredAlbums } = require("../services/featured");
const { previewImage, fourImage } = require("../services/previewImage");
const { describePrints } = require("./printController");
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
    artistId: album.artistId,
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
    hasYoutube: youtube.isOn(),
  });
}

/** Everyone's print of one album. */
async function getAlbumPrints(req, res) {
  const prints = await Print.find({ albumId: req.params.id, ...Print.open() })
    .sort({ createdAt: -1 })
    .limit(120)
    .populate("user", "username handle");
  res.json({ prints: await describePrints(prints, req.user) });
}

async function getAlbumStory(req, res) {
  res.json({ story: await albumStory(await albums.getAlbum(req.params.id)) });
}

/** One YouTube video per song, or none if the album is not there. */
async function getAlbumYoutube(req, res) {
  const album = await albums.getAlbum(req.params.id);
  res.json({ videos: await youtube.albumOnYoutube(album, album.story?.youtubeId) });
}

async function getArtist(req, res) {
  const artist = await artists.getArtist(req.params.id);
  const theirs = { albumId: { $in: artist.albums.map((album) => album.albumId) }, ...Print.open() };
  const [counts, prints] = await Promise.all([
    Print.aggregate([{ $match: theirs }, { $group: { _id: "$albumId", count: { $sum: 1 }, average: { $avg: "$art.rating" } } }]),
    Print.find(theirs).sort({ createdAt: -1 }).limit(12).populate("user", "username handle"),
  ]);
  const heard = new Map(counts.map((entry) => [entry._id, entry]));
  res.json({
    artist: { artistId: artist.artistId, name: artist.name, genre: artist.genre, appleUrl: artist.appleUrl, palette: artist.palette },
    albums: artist.albums.map((album) => ({
      albumId: album.albumId,
      name: album.name,
      artworkUrl: album.artworkUrl,
      releaseDate: album.releaseDate,
      printCount: heard.get(album.albumId)?.count || 0,
      averageRating: heard.has(album.albumId) ? Number(heard.get(album.albumId).average.toFixed(1)) : null,
    })),
    prints: await describePrints(prints, req.user),
  });
}

async function getArtistStory(req, res) {
  res.json({ story: await artistStory(await artists.getArtist(req.params.id)) });
}

/** Albums that show new people what MusicART does. */
async function getFeatured(req, res) {
  const picks = await featuredAlbums();
  res.set("Cache-Control", "public, max-age=300, s-maxage=600").json({
    albums: picks.map((album) => ({
      albumId: album.albumId,
      name: album.name,
      artistName: album.artistName,
      artworkUrl: album.artworkUrl,
      palette: album.palette,
      bands: bandsOf(album),
    })),
  });
}

/** What four albums look like together, for links to the page where you pick yours. */
async function getSampleFour(req, res) {
  const moods = [[0.2, 0.8], [0.8, 0.8], [0.85, 0.2], [0.2, 0.2]];
  const picks = (await featuredAlbums()).slice(0, 4);
  if (picks.length < 4) throw new HttpError(404, "Not ready yet");
  const arts = picks.map((album, i) => ({
    palette: album.palette, bands: bandsOf(album), energy: moods[i][0], light: moods[i][1], rating: 5, favouriteTrack: null, seed: Number(album.albumId) % 65536,
  }));
  const png = await fourImage(`four:${JSON.stringify(arts)}`, arts);
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=86400").send(png);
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

module.exports = { searchAlbums, getAlbum, getAlbumStory, getAlbumYoutube, getAlbumPrints, getAlbumPreview, getArtist, getArtistStory, getFeatured, getSampleFour };

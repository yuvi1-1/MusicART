const Print = require("../models/Print");
const albums = require("../services/albums");
const { previewImage } = require("../services/previewImage");
const { HttpError } = require("../middleware/errors");

const ENGINE_VERSION = 1;
const DAY = 24 * 60 * 60 * 1000;

/** What other people may see. Private notes only go to their owner. */
function toPublicPrint(print, viewer) {
  const isOwner = Boolean(viewer) && String(print.user._id || print.user) === String(viewer._id);
  const showNote = isOwner || print.noteVisibility === "everyone";
  return {
    id: print._id,
    user: { username: print.user.username, handle: print.user.handle },
    isOwner,
    albumId: print.albumId,
    albumName: print.albumName,
    artistName: print.artistName,
    favouriteTrackName: print.favouriteTrackName,
    listenedOn: print.listenedOn,
    listenNumber: print.listenNumber,
    note: showNote ? print.note : "",
    noteVisibility: isOwner ? print.noteVisibility : undefined,
    art: print.art,
  };
}

/** Checks what the person sent and combines it with the album's own details. */
function readLog(body, album) {
  const { rating, energy, light, favouriteTrack = null, seed, listenedOn, note = "", noteVisibility = "everyone" } = body || {};

  if (typeof rating !== "number" || rating < 0.5 || rating > 5 || !Number.isInteger(rating * 2)) {
    throw new HttpError(400, "Pick a rating from half a star to five stars");
  }
  for (const value of [energy, light]) {
    if (typeof value !== "number" || !(value >= 0 && value <= 1)) throw new HttpError(400, "Set the mood of this listen");
  }
  if (favouriteTrack !== null && !(Number.isInteger(favouriteTrack) && album.tracks[favouriteTrack])) {
    throw new HttpError(400, "Pick a favourite track from this album");
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > 2 ** 31) throw new HttpError(400, "Could not read that print. Try again.");

  const date = new Date(listenedOn);
  // Allow a day ahead, because somewhere it is already tomorrow.
  if (typeof listenedOn !== "string" || Number.isNaN(date.getTime()) || date.getTime() > Date.now() + DAY) {
    throw new HttpError(400, "Pick the day you listened, up to today");
  }
  if (typeof note !== "string" || note.length > 2000) throw new HttpError(400, "Keep your note under 2,000 characters");
  if (!["everyone", "me"].includes(noteVisibility)) throw new HttpError(400, "Choose who can read your note");

  return {
    albumId: album.albumId,
    albumName: album.name,
    artistName: album.artistName,
    favouriteTrackName: favouriteTrack === null ? "" : album.tracks[favouriteTrack].name,
    listenedOn: date,
    note,
    noteVisibility,
    art: {
      engine: ENGINE_VERSION,
      palette: album.palette,
      bands: album.tracks.map((track) => Math.round(track.durationMs / 1000) || 180),
      energy,
      light,
      rating,
      favouriteTrack,
      seed,
    },
  };
}

async function createPrint(req, res) {
  const album = await albums.getAlbum(String(req.body?.albumId ?? ""));
  if (!album.tracks.length) throw new HttpError(400, "This album has no track list, so it cannot be drawn");

  const log = readLog(req.body, album);
  const earlier = await Print.countDocuments({ user: req.user._id, albumId: album.albumId });
  const print = await Print.create({ ...log, user: req.user._id, listenNumber: earlier + 1 });
  print.user = req.user;
  res.status(201).json({ print: toPublicPrint(print, req.user) });
}

async function findOwnPrint(req) {
  const print = await Print.findById(req.params.id).populate("user", "username handle");
  if (!print?.user) throw new HttpError(404, "Print not found");
  if (String(print.user._id) !== String(req.user._id)) throw new HttpError(403, "This print belongs to someone else");
  return print;
}

async function updatePrint(req, res) {
  const print = await findOwnPrint(req);
  const album = await albums.getAlbum(print.albumId);
  const log = readLog(req.body, album);
  // Keep the colours and bands the print was first made with.
  if (print.art.bands.length === log.art.bands.length) {
    log.art.palette = print.art.palette;
    log.art.bands = print.art.bands;
  }
  print.set(log);
  await print.save();
  res.json({ print: toPublicPrint(print, req.user) });
}

async function deletePrint(req, res) {
  const print = await findOwnPrint(req);
  await print.deleteOne();
  res.json({ message: "Print deleted" });
}

async function getPrint(req, res) {
  const print = await Print.findById(req.params.id).populate("user", "username handle");
  if (!print?.user) throw new HttpError(404, "Print not found");
  res.json({ print: toPublicPrint(print, req.user) });
}

/** The newest prints by everyone, for the home page. */
async function getRecentPrints(req, res) {
  const prints = await Print.find().sort({ createdAt: -1 }).limit(24).populate("user", "username handle");
  res.json({ prints: prints.filter((p) => p.user).map((p) => toPublicPrint(p, req.user)) });
}

async function getPrintPreview(req, res) {
  const print = await Print.findById(req.params.id);
  if (!print) throw new HttpError(404, "Print not found");
  const png = await previewImage(`print:${print._id}:${print.updatedAt.getTime()}`, [print.art]);
  res.type("png").set("Cache-Control", "public, max-age=3600").send(png);
}

module.exports = {
  toPublicPrint,
  createPrint,
  updatePrint,
  deletePrint,
  getPrint,
  getRecentPrints,
  getPrintPreview,
};

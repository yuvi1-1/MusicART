const Print = require("../models/Print");
const Club = require("../models/Club");
const Follow = require("../models/Follow");
const albums = require("../services/albums");
const { latestRound, revealIfDone } = require("../services/clubs");
const { connection } = require("../services/people");
const { countsFor, removePrints } = require("../services/social");
const { artOf, isMood, isSeed } = require("../services/art");
const { previewImage } = require("../services/previewImage");
const { HttpError } = require("../middleware/errors");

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
    isSealed: isOwner && print.isSealed ? true : undefined,
    art: print.art,
  };
}

/** A wall of prints, with how many people liked and talked about each. */
async function describePrints(prints, viewer) {
  const shown = prints.filter((print) => print.user);
  const counts = await countsFor(shown, viewer);
  return shown.map((print) => ({ ...toPublicPrint(print, viewer), ...counts(print) }));
}

/** Checks what the person sent and combines it with the album's own details. */
function readLog(body, album) {
  const { rating, energy, light, favouriteTrack = null, seed, listenedOn, note = "", noteVisibility = "everyone" } = body || {};

  if (typeof rating !== "number" || rating < 0.5 || rating > 5 || !Number.isInteger(rating * 2)) {
    throw new HttpError(400, "Pick a rating from half a star to five stars");
  }
  if (!isMood(energy) || !isMood(light)) throw new HttpError(400, "Set the mood of this listen");
  if (favouriteTrack !== null && !(Number.isInteger(favouriteTrack) && album.tracks[favouriteTrack])) {
    throw new HttpError(400, "Pick a favourite track from this album");
  }
  if (!isSeed(seed)) throw new HttpError(400, "Could not read that print. Try again.");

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
    art: artOf(album, { energy, light, rating, favouriteTrack, seed }),
  };
}

/** The open round this print is for, if it was made from a club's page. */
async function findRound(req, albumId) {
  if (!req.body.clubId) return {};
  const club = await Club.findOne({ _id: req.body.clubId, members: req.user._id });
  if (!club) throw new HttpError(404, "Club not found");
  const round = await latestRound(club);
  if (!round?.isOpen || round.albumId !== albumId) throw new HttpError(409, "Your club has finished this album. Reload the club to see the reveal.");
  return { club, round };
}

async function createPrint(req, res) {
  const album = await albums.getAlbum(String(req.body?.albumId ?? ""));
  if (!album.tracks.length) throw new HttpError(400, "This album has no track list, so it cannot be drawn");

  const log = readLog(req.body, album);
  const earlier = await Print.countDocuments({ user: req.user._id, albumId: album.albumId });
  const { club, round } = await findRound(req, album.albumId);

  let print;
  try {
    print = await Print.create({
      ...log,
      user: req.user._id,
      listenNumber: earlier + 1,
      ...(round && { round: round._id, sealedUntil: round.endsAt }),
    });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "You have already made your print for this round");
    throw error;
  }

  const revealed = round ? await revealIfDone(club, round) : false;
  if (revealed) print.sealedUntil = undefined;
  print.user = req.user;
  res.status(201).json({ print: toPublicPrint(print, req.user), revealed });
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
  await removePrints({ _id: print._id });
  res.json({ message: "Print deleted" });
}

async function getPrint(req, res) {
  const print = await Print.findById(req.params.id).populate("user", "username handle");
  if (!print?.user) throw new HttpError(404, "Print not found");
  if (print.isSealed && !(req.user && print.user._id.equals(req.user._id))) {
    throw new HttpError(404, "This print is hidden until its club finishes the album");
  }
  const [[described], follow] = await Promise.all([describePrints([print], req.user), connection(print.user, req.user)]);
  res.json({ print: described, follow });
}

/** The newest prints by everyone, for the home page. */
async function getRecentPrints(req, res) {
  const prints = await Print.find(Print.open()).sort({ createdAt: -1 }).limit(24).populate("user", "username handle");
  res.json({ prints: await describePrints(prints, req.user) });
}

/** The newest prints by people you follow. */
async function getFollowedPrints(req, res) {
  const following = await Follow.distinct("following", { follower: req.user._id });
  const prints = await Print.find({ user: { $in: following }, ...Print.open() })
    .sort({ createdAt: -1 })
    .limit(60)
    .populate("user", "username handle");
  res.json({
    following: following.length,
    prints: await describePrints(prints, req.user),
  });
}

async function getPrintPreview(req, res) {
  const print = await Print.findById(req.params.id);
  if (!print || print.isSealed) throw new HttpError(404, "Print not found");
  const png = await previewImage(`print:${print._id}:${print.updatedAt.getTime()}`, [print.art]);
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=86400").send(png);
}

module.exports = {
  toPublicPrint,
  describePrints,
  createPrint,
  updatePrint,
  deletePrint,
  getPrint,
  getRecentPrints,
  getFollowedPrints,
  getPrintPreview,
};

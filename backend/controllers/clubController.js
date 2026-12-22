const Club = require("../models/Club");
const Print = require("../models/Print");
const Round = require("../models/Round");
const albums = require("../services/albums");
const { WEEK, MAX_MEMBERS, MAX_CLUBS, latestRound, finishedMembers, revealIfDone } = require("../services/clubs");
const { toPublicPrint } = require("./printController");
const { HttpError } = require("../middleware/errors");

const same = (a, b) => String(a?._id || a) === String(b?._id || b);
const person = (user) => ({ id: user._id, username: user.username, handle: user.handle });

/** The club, if this person is in it. Outsiders cannot tell that it exists. */
async function findMyClub(req) {
  const club = await Club.findOne({ _id: req.params.id, members: req.user._id }).populate("members", "username handle");
  if (!club) throw new HttpError(404, "Club not found");
  return club;
}

function describeRound(round) {
  return {
    id: round._id,
    number: round.number,
    albumId: round.albumId,
    albumName: round.albumName,
    artistName: round.artistName,
    artworkUrl: round.artworkUrl,
    pickedBy: round.pickedBy?.username || "",
    endsAt: round.endsAt,
  };
}

async function createClub(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!name || name.length > 40) throw new HttpError(400, "Give your club a name of up to 40 characters");
  if ((await Club.countDocuments({ members: req.user._id })) >= MAX_CLUBS) {
    throw new HttpError(400, `You can be in ${MAX_CLUBS} clubs at most`);
  }
  const club = await Club.create({ name, owner: req.user._id, members: [req.user._id] });
  res.status(201).json({ id: club._id });
}

/** My clubs, each with the one thing I should know about it. */
async function getMyClubs(req, res) {
  const clubs = await Club.find({ members: req.user._id }).populate("members", "username handle").sort({ createdAt: 1 });
  res.json({
    clubs: await Promise.all(
      clubs.map(async (club) => {
        const round = await latestRound(club);
        const open = Boolean(round?.isOpen);
        const done = open ? await finishedMembers(round) : new Set();
        return {
          id: club._id,
          name: club.name,
          memberCount: club.members.length,
          round: round && { id: round._id, albumId: round.albumId, albumName: round.albumName, isOpen: open },
          iAmDone: done.has(String(req.user._id)),
          waitingFor: open ? club.members.filter((m) => !done.has(String(m._id))).length : 0,
        };
      })
    ),
  });
}

async function getClub(req, res) {
  const club = await findMyClub(req);
  const rounds = await Round.find({ club: club._id }).sort({ number: -1 }).limit(53).populate("pickedBy", "username");
  const current = rounds[0]?.isOpen ? rounds[0] : null;
  const past = current ? rounds.slice(1) : rounds;

  const prints = await Print.find({ round: { $in: rounds.map((r) => r._id) } }).sort({ createdAt: 1 }).populate("user", "username handle");
  const printsOf = (round) => prints.filter((p) => p.user && same(p.round, round));
  const mine = current && printsOf(current).find((p) => same(p.user, req.user));
  const done = new Set(current ? printsOf(current).map((p) => String(p.user._id)) : []);

  res.json({
    club: {
      id: club._id,
      name: club.name,
      isOwner: same(club.owner, req.user),
      inviteCode: club.inviteCode,
      isFull: club.members.length >= MAX_MEMBERS,
      members: club.members.map(person),
      nextPicker: person(club.members[(rounds[0]?.number || 0) % club.members.length]),
    },
    // While a round is open, say who is done but never show their prints.
    current: current && {
      ...describeRound(current),
      members: club.members.map((m) => ({ ...person(m), isDone: done.has(String(m._id)) })),
      myPrint: mine ? toPublicPrint(mine, req.user) : null,
      canCancel: done.size === 0,
    },
    past: past.map((round) => ({ ...describeRound(round), prints: printsOf(round).map((p) => toPublicPrint(p, req.user)) })),
  });
}

/** What someone sees when they open an invite link. */
async function getInvite(req, res) {
  const club = await Club.findOne({ inviteCode: req.params.code }).populate("members", "username handle");
  if (!club) throw new HttpError(404, "This invite no longer works. Ask your friend for a new one.");
  const round = await latestRound(club);
  res.json({
    name: club.name,
    members: club.members.map((m) => m.username),
    albumName: round?.isOpen ? round.albumName : null,
    isFull: club.members.length >= MAX_MEMBERS,
    clubId: req.user && club.members.some((m) => same(m, req.user)) ? club._id : null,
  });
}

async function joinClub(req, res) {
  if ((await Club.countDocuments({ members: req.user._id })) >= MAX_CLUBS) {
    throw new HttpError(400, `You can be in ${MAX_CLUBS} clubs at most`);
  }
  // The size check is part of the update, so two people cannot both take the last place.
  const club = await Club.findOneAndUpdate(
    { inviteCode: req.params.code, members: { $ne: req.user._id }, [`members.${MAX_MEMBERS - 1}`]: { $exists: false } },
    { $push: { members: req.user._id } },
    { returnDocument: "after" }
  );
  if (club) return res.json({ id: club._id });

  const existing = await Club.findOne({ inviteCode: req.params.code });
  if (!existing) throw new HttpError(404, "This invite no longer works. Ask your friend for a new one.");
  if (existing.members.some((m) => same(m, req.user))) return res.json({ id: existing._id });
  throw new HttpError(400, `This club is full. Clubs have ${MAX_MEMBERS} members at most.`);
}

async function startRound(req, res) {
  const club = await findMyClub(req);
  const last = await latestRound(club);
  if (last?.isOpen) throw new HttpError(409, `Finish ${last.albumName} first`);

  const album = await albums.getAlbum(String(req.body?.albumId ?? ""));
  if (!album.tracks.length) throw new HttpError(400, "This album has no track list, so it cannot be drawn");
  try {
    const round = await Round.create({
      club: club._id,
      number: (last?.number || 0) + 1,
      albumId: album.albumId,
      albumName: album.name,
      artistName: album.artistName,
      artworkUrl: album.artworkUrl,
      pickedBy: req.user._id,
      endsAt: new Date(Date.now() + WEEK),
    });
    res.status(201).json({ id: round._id });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "Someone just picked an album. Reload to see it.");
    throw error;
  }
}

/** For a wrong pick. Only possible before anyone has made a print. */
async function cancelRound(req, res) {
  const club = await findMyClub(req);
  const round = await latestRound(club);
  if (!round?.isOpen) throw new HttpError(404, "There is no album to change");
  if (await Print.exists({ round: round._id })) throw new HttpError(409, "Someone has already made a print for this album");
  await round.deleteOne();
  res.json({ message: "Pick another album" });
}

/** Leave the club, or remove someone if you started it. */
async function removeMember(req, res) {
  const club = await findMyClub(req);
  const leaving = req.params.userId === "me" ? String(req.user._id) : req.params.userId;
  const isMe = same(leaving, req.user);
  if (!isMe && !same(club.owner, req.user)) throw new HttpError(403, "Only the person who started the club can remove people");
  if (!club.members.some((m) => same(m, leaving))) throw new HttpError(404, "That person is not in this club");

  const staying = club.members.filter((m) => !same(m, leaving));
  if (staying.length === 0) {
    const rounds = await Round.find({ club: club._id }).distinct("_id");
    await Print.updateMany({ round: { $in: rounds } }, { $unset: { sealedUntil: 1, round: 1 } });
    await Round.deleteMany({ club: club._id });
    await club.deleteOne();
    return res.json({ message: "Club closed" });
  }

  club.members = staying.map((m) => m._id);
  if (same(club.owner, leaving)) club.owner = staying[0]._id;
  // The old link would let a removed person straight back in.
  if (!isMe) club.inviteCode = Club.newInviteCode();
  await club.save();
  await revealIfDone(club, await latestRound(club));
  res.json({ message: isMe ? "You left the club" : "Member removed" });
}

module.exports = { createClub, getMyClubs, getClub, getInvite, joinClub, startRound, cancelRound, removeMember };

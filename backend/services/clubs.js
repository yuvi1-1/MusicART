const Print = require("../models/Print");
const Round = require("../models/Round");

const WEEK = 7 * 24 * 60 * 60 * 1000;
const MAX_MEMBERS = 8;
const MAX_CLUBS = 10;

const latestRound = (club) => Round.findOne({ club: club._id }).sort({ number: -1 });

/** The members who have made their print for this round. */
async function finishedMembers(round) {
  const users = await Print.distinct("user", { round: round._id });
  return new Set(users.map(String));
}

/** Uncovers the prints if everyone is done. Safe to call at any time. */
async function revealIfDone(club, round) {
  if (!round?.isOpen || club.members.length < 2) return false;
  const done = await finishedMembers(round);
  if (!club.members.every((member) => done.has(String(member._id || member)))) return false;

  await Print.updateMany({ round: round._id }, { $unset: { sealedUntil: 1 } });
  await Round.updateOne({ _id: round._id, revealedAt: null }, { $set: { revealedAt: new Date() } });
  return true;
}

/**
 * Takes someone out of a club. The last person out closes it, and their prints
 * become ordinary ones. If the founder leaves, the next member takes over.
 */
async function leaveClub(club, userId) {
  const staying = club.members.map((m) => m._id || m).filter((id) => String(id) !== String(userId));
  if (staying.length === 0) {
    const rounds = await Round.find({ club: club._id }).distinct("_id");
    await Print.updateMany({ round: { $in: rounds } }, { $unset: { sealedUntil: 1, round: 1 } });
    await Round.deleteMany({ club: club._id });
    await club.deleteOne();
    return { closed: true };
  }
  club.members = staying;
  if (String(club.owner) === String(userId)) club.owner = staying[0];
  await club.save();
  await revealIfDone(club, await latestRound(club));
  return { closed: false };
}

module.exports = { WEEK, MAX_MEMBERS, MAX_CLUBS, latestRound, finishedMembers, revealIfDone, leaveClub };

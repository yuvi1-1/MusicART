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

module.exports = { WEEK, MAX_MEMBERS, MAX_CLUBS, latestRound, finishedMembers, revealIfDone };

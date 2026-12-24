const User = require("../models/User");
const Club = require("../models/Club");
const Print = require("../models/Print");
const Follow = require("../models/Follow");
const { same, findOwner, connection, describePeople } = require("../services/people");
const { checkNotBlocked } = require("../services/social");
const { HttpError } = require("../middleware/errors");

const LIST_LIMIT = 500;
const SUGGESTIONS = 4;
const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

async function follow(req, res) {
  const owner = await findOwner(req.params.handle);
  if (same(owner, req.user)) throw new HttpError(400, "This is your own gallery");
  await checkNotBlocked(owner, req.user);
  const pair = { follower: req.user._id, following: owner._id };
  try {
    await Follow.updateOne(pair, { $setOnInsert: pair }, { upsert: true });
  } catch (error) {
    // Two quick taps can both try to add the same follow. One is enough.
    if (error.code !== 11000) throw error;
  }
  res.json(await connection(owner, req.user));
}

async function unfollow(req, res) {
  const owner = await findOwner(req.params.handle);
  await Follow.deleteOne({ follower: req.user._id, following: owner._id });
  res.json(await connection(owner, req.user));
}

/** Both lists work the same way, seen from opposite ends. */
const listOf = (mine, theirs) => async (req, res) => {
  const owner = await findOwner(req.params.handle);
  const follows = await Follow.find({ [mine]: owner._id })
    .sort({ createdAt: -1 })
    .limit(LIST_LIMIT)
    .populate(theirs, "username handle");
  const users = follows.map((entry) => entry[theirs]).filter(Boolean);
  res.json({
    owner: { username: owner.username, handle: owner.handle },
    people: await describePeople(users, req.user),
  });
};

/** People whose name starts with what was typed. */
async function searchPeople(req, res) {
  const term = typeof req.query.q === "string" ? req.query.q.trim().replace(/^@/, "").toLowerCase() : "";
  if (term.length < 2 || term.length > 30) return res.json({ people: [] });
  const start = new RegExp(`^${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  const users = await User.find({ handle: start }).sort({ handle: 1 }).limit(6).select("username handle");
  res.json({ people: await describePeople(users, req.user) });
}

/**
 * Who to follow next: people who just followed you, then people in your clubs,
 * then, until you follow a few, whoever has hung a print lately.
 */
async function suggestPeople(req, res) {
  const me = req.user._id;
  const already = await Follow.distinct("following", { follower: me });
  const skip = new Set([me, ...already].map(String));
  const found = [];
  const add = (user, reason) => {
    if (!user || skip.has(String(user._id)) || found.length >= SUGGESTIONS) return;
    skip.add(String(user._id));
    found.push({ user, reason });
  };

  const [followers, clubs] = await Promise.all([
    Follow.find({ following: me, createdAt: { $gt: new Date(Date.now() - TWO_WEEKS) } })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("follower", "username handle"),
    Club.find({ members: me }).populate("members", "username handle"),
  ]);
  followers.forEach((entry) => add(entry.follower, "Follows you"));
  clubs.forEach((club) => club.members.forEach((member) => add(member, `In ${club.name} with you`)));

  if (already.length < 3 && found.length < SUGGESTIONS) {
    const prints = await Print.find(Print.open()).sort({ createdAt: -1 }).limit(60).populate("user", "username handle");
    prints.forEach((print) => add(print.user, `Just heard ${print.albumName}`));
  }

  const people = await describePeople(found.map((entry) => entry.user), req.user);
  res.json({ people: people.map((person, i) => ({ ...person, reason: found[i].reason })) });
}

module.exports = {
  follow,
  unfollow,
  getFollowers: listOf("following", "follower"),
  getFollowing: listOf("follower", "following"),
  searchPeople,
  suggestPeople,
};

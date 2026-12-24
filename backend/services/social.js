const Block = require("../models/Block");
const Comment = require("../models/Comment");
const Follow = require("../models/Follow");
const Like = require("../models/Like");
const Print = require("../models/Print");
const { HttpError } = require("../middleware/errors");

const NEWEST = 60;

/** People this person has blocked, whose words they never see. */
const blockedBy = (user) => (user ? Block.distinct("blocked", { blocker: user._id }) : []);

/** Stops someone reaching a person who blocked them. */
async function checkNotBlocked(owner, user) {
  if (await Block.exists({ blocker: owner._id || owner, blocked: user._id })) throw new HttpError(403, "You cannot follow, like or comment here");
}

/** Comments this viewer may read: not hidden, not reported by them, not from someone they blocked. */
async function readable(viewer) {
  if (!viewer) return Comment.shown();
  return { ...Comment.shown(), user: { $nin: await blockedBy(viewer) }, reports: { $ne: viewer._id } };
}

/** How many likes and comments each print has, and whether the viewer liked it. */
async function countsFor(prints, viewer) {
  const ids = prints.map((print) => print._id);
  const per = (match) => [{ $match: { print: { $in: ids }, ...match } }, { $group: { _id: "$print", count: { $sum: 1 } } }];
  const [likes, comments, mine] = await Promise.all([
    Like.aggregate(per({})),
    Comment.aggregate(per(Comment.shown())),
    viewer ? Like.distinct("print", { user: viewer._id, print: { $in: ids } }) : [],
  ]);
  const byPrint = (rows) => new Map(rows.map((row) => [String(row._id), row.count]));
  const [likesOf, commentsOf, liked] = [byPrint(likes), byPrint(comments), new Set(mine.map(String))];
  return (print) => ({
    likes: likesOf.get(String(print._id)) || 0,
    comments: commentsOf.get(String(print._id)) || 0,
    iLike: liked.has(String(print._id)),
  });
}

/** Everything that happened around someone's prints, newest first. */
async function activityOf(me, since = new Date(0)) {
  const blocked = await blockedBy(me);
  const others = { $nin: [...blocked, me._id] };
  const newer = { createdAt: { $gt: since } };
  const spokenOn = await Comment.distinct("print", { user: me._id });
  const find = (Model, filter, person, ...more) => {
    const query = Model.find({ ...filter, ...newer }).sort({ createdAt: -1 }).limit(NEWEST).populate(person, "username handle");
    more.forEach((path) => query.populate(path, "albumName art user sealedUntil"));
    return query;
  };
  const talk = await readable(me);
  const [likes, comments, replies, follows] = await Promise.all([
    find(Like, { owner: me._id, user: others }, "user", "print"),
    find(Comment, { ...talk, owner: me._id, user: others }, "user", "print"),
    // On other people's prints, after you joined in.
    find(Comment, { ...talk, owner: { $ne: me._id }, print: { $in: spokenOn }, user: others }, "user", "print"),
    find(Follow, { following: me._id, follower: { $nin: blocked } }, "follower"),
  ]);
  const event = (kind) => (entry) => ({
    kind,
    id: `${kind}-${entry._id}`,
    at: entry.createdAt,
    person: entry.user || entry.follower,
    print: entry.print,
    text: entry.text,
  });
  return [...likes.map(event("like")), ...comments.map(event("comment")), ...replies.map(event("reply")), ...follows.map(event("follow"))]
    .filter((entry) => entry.person && (entry.kind === "follow" || entry.print))
    .sort((a, b) => b.at - a.at)
    .slice(0, NEWEST);
}

/** Cuts every tie between two people, and removes what the blocked one left behind. */
async function block(blocker, blocked) {
  const pair = { blocker: blocker._id, blocked: blocked._id };
  await Block.updateOne(pair, { $setOnInsert: pair }, { upsert: true }).catch((error) => {
    if (error.code !== 11000) throw error;
  });
  await Promise.all([
    Follow.deleteMany({ $or: [{ follower: blocker._id, following: blocked._id }, { follower: blocked._id, following: blocker._id }] }),
    Like.deleteMany({ user: blocked._id, owner: blocker._id }),
    Comment.deleteMany({ user: blocked._id, owner: blocker._id }),
  ]);
}

/** Removes a print with everything said about it. */
async function removePrints(filter) {
  const ids = await Print.distinct("_id", filter);
  await Promise.all([Like.deleteMany({ print: { $in: ids } }), Comment.deleteMany({ print: { $in: ids } })]);
  await Print.deleteMany({ _id: { $in: ids } });
}

module.exports = { checkNotBlocked, readable, countsFor, activityOf, block, removePrints };

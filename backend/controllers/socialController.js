const Block = require("../models/Block");
const Comment = require("../models/Comment");
const Like = require("../models/Like");
const Print = require("../models/Print");
const User = require("../models/User");
const { same, findOwner, connection } = require("../services/people");
const { checkNotBlocked, readable, countsFor, activityOf, block } = require("../services/social");
const { HttpError } = require("../middleware/errors");

const TEN_MINUTES = 10 * 60 * 1000;
const COMMENTS_AT_ONCE = 12;

/** A print people may like and talk about. One a club is hiding does not exist yet. */
async function findPrint(id) {
  const print = await Print.findById(id).populate("user", "username handle");
  if (!print?.user || print.isSealed) throw new HttpError(404, "Print not found");
  return print;
}

const counts = async (print, viewer) => (await countsFor([print], viewer))(print);

async function like(req, res) {
  const print = await findPrint(req.params.id);
  await checkNotBlocked(print.user, req.user);
  const mine = { print: print._id, user: req.user._id };
  await Like.updateOne(mine, { $setOnInsert: { ...mine, owner: print.user._id } }, { upsert: true }).catch((error) => {
    // Two quick taps are one like.
    if (error.code !== 11000) throw error;
  });
  res.json(await counts(print, req.user));
}

async function unlike(req, res) {
  const print = await findPrint(req.params.id);
  await Like.deleteOne({ print: print._id, user: req.user._id });
  res.json(await counts(print, req.user));
}

function describeComment(comment, print, viewer) {
  const isMine = same(comment.user, viewer);
  return {
    id: comment._id,
    user: { username: comment.user.username, handle: comment.user.handle },
    text: comment.text,
    at: comment.createdAt,
    isMine,
    canDelete: isMine || same(print.user, viewer),
  };
}

async function getComments(req, res) {
  const print = await findPrint(req.params.id);
  const comments = await Comment.find({ print: print._id, ...(await readable(req.user)) })
    .sort({ createdAt: 1 })
    .limit(300)
    .populate("user", "username handle");
  res.json({ comments: comments.filter((c) => c.user).map((c) => describeComment(c, print, req.user)) });
}

async function addComment(req, res) {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) throw new HttpError(400, "Write something first");
  if (text.length > 500) throw new HttpError(400, "Keep comments under 500 characters");
  const print = await findPrint(req.params.id);
  await checkNotBlocked(print.user, req.user);
  const lately = await Comment.countDocuments({ user: req.user._id, createdAt: { $gt: new Date(Date.now() - TEN_MINUTES) } });
  if (lately >= COMMENTS_AT_ONCE) throw new HttpError(429, "That is a lot of comments. Take a short break and try again.");

  const comment = await Comment.create({ user: req.user._id, print: print._id, owner: print.user._id, text });
  comment.user = req.user;
  res.status(201).json({ comment: describeComment(comment, print, req.user) });
}

async function deleteComment(req, res) {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw new HttpError(404, "Comment not found");
  const me = String(req.user._id);
  if (String(comment.user) !== me && String(comment.owner) !== me) throw new HttpError(403, "This comment belongs to someone else");
  await comment.deleteOne();
  res.json({ message: "Comment deleted" });
}

/** Hides it from the person reporting at once, and from everyone if others agree. */
async function reportComment(req, res) {
  const comment = await Comment.findById(req.params.id);
  if (!comment) throw new HttpError(404, "Comment not found");
  if (String(comment.user) === String(req.user._id)) throw new HttpError(400, "This is your own comment");
  await Comment.updateOne({ _id: comment._id }, { $addToSet: { reports: req.user._id } });
  res.json({ message: "Thanks. You will not see that comment again." });
}

async function getActivity(req, res) {
  const events = await activityOf(req.user);
  res.json({
    seenAt: req.user.seenActivityAt || null,
    events: events.map(({ print, person, ...event }) => ({
      ...event,
      person: { username: person.username, handle: person.handle },
      print: print && { id: print._id, albumName: print.albumName, art: print.art },
    })),
  });
}

async function getUnread(req, res) {
  const events = await activityOf(req.user, req.user.seenActivityAt || req.user.createdAt);
  res.json({ count: events.length });
}

async function markSeen(req, res) {
  await User.updateOne({ _id: req.user._id }, { $set: { seenActivityAt: new Date() } });
  res.json({ count: 0 });
}

async function blockPerson(req, res) {
  const owner = await findOwner(req.params.handle);
  if (same(owner, req.user)) throw new HttpError(400, "You cannot block yourself");
  await block(req.user, owner);
  res.json(await connection(owner, req.user));
}

async function unblockPerson(req, res) {
  const owner = await findOwner(req.params.handle);
  await Block.deleteOne({ blocker: req.user._id, blocked: owner._id });
  res.json(await connection(owner, req.user));
}

async function getBlocked(req, res) {
  const blocks = await Block.find({ blocker: req.user._id }).sort({ createdAt: -1 }).populate("blocked", "username handle");
  res.json({ people: blocks.filter((b) => b.blocked).map((b) => ({ username: b.blocked.username, handle: b.blocked.handle })) });
}

module.exports = {
  like, unlike, getComments, addComment, deleteComment, reportComment,
  getActivity, getUnread, markSeen, blockPerson, unblockPerson, getBlocked,
};

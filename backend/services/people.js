const User = require("../models/User");
const Print = require("../models/Print");
const Follow = require("../models/Follow");
const Block = require("../models/Block");
const { HttpError } = require("../middleware/errors");

const same = (a, b) => Boolean(a && b) && String(a._id) === String(b._id);

async function findOwner(handle) {
  const owner = await User.findOne({ handle: handle.toLowerCase() });
  if (!owner) throw new HttpError(404, "There is no gallery with that name");
  return owner;
}

/** How a gallery's owner and the person looking at it are connected. */
async function connection(owner, viewer) {
  const other = viewer && !same(owner, viewer);
  const [followers, following, isFollowing, followsYou, isBlocked] = await Promise.all([
    Follow.countDocuments({ following: owner._id }),
    Follow.countDocuments({ follower: owner._id }),
    other ? Follow.exists({ follower: viewer._id, following: owner._id }) : null,
    other ? Follow.exists({ follower: owner._id, following: viewer._id }) : null,
    other ? Block.exists({ blocker: viewer._id, blocked: owner._id }) : null,
  ]);
  return { followers, following, isFollowing: Boolean(isFollowing), followsYou: Boolean(followsYou), isBlocked: Boolean(isBlocked) };
}

/** People as a list shows them: their name, and their newest print as a face. */
async function describePeople(users, viewer) {
  const ids = users.map((user) => user._id);
  const [prints, followed] = await Promise.all([
    Print.aggregate([
      { $match: { user: { $in: ids }, ...Print.open() } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$user", count: { $sum: 1 }, art: { $first: "$art" } } },
    ]),
    viewer ? Follow.distinct("following", { follower: viewer._id, following: { $in: ids } }) : [],
  ]);
  const printsOf = new Map(prints.map((entry) => [String(entry._id), entry]));
  const isFollowed = new Set(followed.map(String));

  return users.map((user) => ({
    username: user.username,
    handle: user.handle,
    printCount: printsOf.get(String(user._id))?.count || 0,
    latest: printsOf.get(String(user._id))?.art || null,
    isFollowing: isFollowed.has(String(user._id)),
  }));
}

module.exports = { same, findOwner, connection, describePeople };

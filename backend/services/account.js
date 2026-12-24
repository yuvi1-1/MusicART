const Block = require("../models/Block");
const Club = require("../models/Club");
const Comment = require("../models/Comment");
const Favorite = require("../models/Favorite");
const Follow = require("../models/Follow");
const Like = require("../models/Like");
const List = require("../models/List");
const Print = require("../models/Print");
const { leaveClub } = require("./clubs");
const { removePrints } = require("./social");

/** Everything MusicART has saved about someone, in a form they can read and keep. */
async function exportAccount(user) {
  const [prints, saved, following, followers, clubs, lists, likes, comments, blocks, { formOf }] = await Promise.all([
    Print.find({ user: user._id }).sort({ listenedOn: 1, createdAt: 1 }),
    Favorite.find({ user: user._id }).sort({ createdAt: 1 }),
    Follow.find({ follower: user._id }).populate("following", "handle"),
    Follow.find({ following: user._id }).populate("follower", "handle"),
    Club.find({ members: user._id }),
    List.find({ user: user._id }).sort({ createdAt: 1 }),
    Like.find({ user: user._id }).sort({ createdAt: 1 }).populate("print", "albumName artistName"),
    Comment.find({ user: user._id }).sort({ createdAt: 1 }).populate("print", "albumName artistName"),
    Block.find({ blocker: user._id }).populate("blocked", "handle"),
    import("../../shared/print-engine.mjs"),
  ]);
  return {
    exportedAt: new Date(),
    account: { name: user.username, email: user.email, bio: user.bio, joined: user.createdAt, usesGoogle: Boolean(user.googleId) },
    prints: prints.map((print) => ({
      album: print.albumName,
      artist: print.artistName,
      appleAlbumId: print.albumId,
      listenedOn: print.listenedOn.toISOString().slice(0, 10),
      listenNumber: print.listenNumber,
      rating: print.art.rating,
      mood: { form: formOf(print.art.energy, print.art.light), calmToWild: print.art.energy, heavyToLight: print.art.light },
      favouriteSong: print.favouriteTrackName,
      note: print.note,
      noteVisibleTo: print.noteVisibility,
      colours: print.art.palette,
    })),
    savedAlbums: saved.map((album) => ({ album: album.albumName, artist: album.artistName, appleAlbumId: album.albumId })),
    following: following.filter((f) => f.following).map((f) => f.following.handle),
    followers: followers.filter((f) => f.follower).map((f) => f.follower.handle),
    clubs: clubs.map((club) => club.name),
    fourAlbums: (user.four || []).map((pick) => ({ album: pick.albumName, artist: pick.artistName, appleAlbumId: pick.albumId })),
    lists: lists.map((list) => ({
      title: list.title,
      about: list.about,
      visibleTo: list.isPublic ? "everyone" : "me",
      albums: list.albums.map((entry) => ({ album: entry.name, artist: entry.artistName, appleAlbumId: entry.albumId, note: entry.note })),
    })),
    likedPrints: likes.filter((l) => l.print).map((l) => ({ album: l.print.albumName, artist: l.print.artistName, printId: l.print._id })),
    comments: comments.filter((c) => c.print).map((c) => ({ onPrintOf: c.print.albumName, text: c.text, writtenAt: c.createdAt })),
    blocked: blocks.filter((b) => b.blocked).map((b) => b.blocked.handle),
  };
}

/** Removes a person and everything they made. The account goes last, so a failure can be retried. */
async function deleteAccount(user) {
  for (const club of await Club.find({ members: user._id })) await leaveClub(club, user._id);
  await Promise.all([
    removePrints({ user: user._id }),
    Like.deleteMany({ user: user._id }),
    Comment.deleteMany({ user: user._id }),
    Comment.updateMany({ reports: user._id }, { $pull: { reports: user._id } }),
    List.deleteMany({ user: user._id }),
    Block.deleteMany({ $or: [{ blocker: user._id }, { blocked: user._id }] }),
    Favorite.deleteMany({ user: user._id }),
    Follow.deleteMany({ $or: [{ follower: user._id }, { following: user._id }] }),
  ]);
  await user.deleteOne();
}

module.exports = { exportAccount, deleteAccount };

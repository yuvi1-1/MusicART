const Club = require("../models/Club");
const Favorite = require("../models/Favorite");
const Follow = require("../models/Follow");
const Print = require("../models/Print");
const { leaveClub } = require("./clubs");

/** Everything MusicART has saved about someone, in a form they can read and keep. */
async function exportAccount(user) {
  const [prints, saved, following, followers, clubs, { formOf }] = await Promise.all([
    Print.find({ user: user._id }).sort({ listenedOn: 1, createdAt: 1 }),
    Favorite.find({ user: user._id }).sort({ createdAt: 1 }),
    Follow.find({ follower: user._id }).populate("following", "handle"),
    Follow.find({ following: user._id }).populate("follower", "handle"),
    Club.find({ members: user._id }),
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
  };
}

/** Removes a person and everything they made. The account goes last, so a failure can be retried. */
async function deleteAccount(user) {
  for (const club of await Club.find({ members: user._id })) await leaveClub(club, user._id);
  await Promise.all([
    Print.deleteMany({ user: user._id }),
    Favorite.deleteMany({ user: user._id }),
    Follow.deleteMany({ $or: [{ follower: user._id }, { following: user._id }] }),
  ]);
  await user.deleteOne();
}

module.exports = { exportAccount, deleteAccount };

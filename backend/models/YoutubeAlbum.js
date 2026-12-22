const mongoose = require("mongoose");

// Where to hear an album on YouTube. YouTube lets apps keep what its API says
// for at most 30 days, so the database deletes each of these a day early.
// https://developers.google.com/youtube/terms/developer-policies
const DAY = 24 * 60 * 60;

const youtubeAlbumSchema = new mongoose.Schema({
  albumId: { type: String, required: true, unique: true },
  // One video per song, in album order. Empty when the album was not found.
  videos: { type: [String], default: [] },
  // Which version of the matching found them (MATCH_VERSION).
  version: { type: Number },
  checkedAt: { type: Date, required: true, expires: 29 * DAY },
});

module.exports = mongoose.model("YoutubeAlbum", youtubeAlbumSchema);

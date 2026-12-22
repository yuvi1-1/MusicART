const mongoose = require("mongoose");

// Our own copy of an artist and their albums, for the same reason as Album.
const artistSchema = new mongoose.Schema(
  {
    artistId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    genre: { type: String, default: "" },
    appleUrl: { type: String, default: "" },
    albums: [
      {
        _id: false,
        albumId: String,
        name: String,
        artworkUrl: String,
        releaseDate: Date,
      },
    ],
    albumsAt: { type: Date, required: true },
    // Colours for their page, from the cover of one of their albums.
    palette: { type: [String], default: [] },

    // See services/stories.js
    story: { type: mongoose.Schema.Types.Mixed },
    storyAt: { type: Date },
    storyVersion: { type: Number },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Artist", artistSchema);

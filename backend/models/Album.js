const mongoose = require("mongoose");

// Our own copy of an album. Apple allows only about 20 requests a minute for
// the whole site, so each album is fetched once and then read from here.
const albumSchema = new mongoose.Schema(
  {
    albumId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    artistName: { type: String, required: true },
    artistId: { type: String, default: "" },
    artworkUrl: { type: String, default: "" },
    genre: { type: String, default: "" },
    releaseDate: { type: Date },
    albumUrl: { type: String, default: "" },

    tracks: [
      {
        _id: false,
        id: String,
        name: String,
        durationMs: Number,
        previewUrl: String,
      },
    ],

    // Five colours taken from the cover: [paper, shade, main, accent, ink].
    palette: { type: [String], required: true },
    // False when the cover could not be read and stand-in colours were used.
    paletteFromCover: { type: Boolean, default: false },
    // Which version of the colour picker chose them (PALETTE_VERSION).
    paletteVersion: { type: Number, default: 1 },
    // Which version of the details above was saved (DETAILS_VERSION).
    detailsVersion: { type: Number, default: 1 },

    // What Wikipedia and Wikidata say about it. See services/stories.js
    story: { type: mongoose.Schema.Types.Mixed },
    storyAt: { type: Date },
    storyVersion: { type: Number },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Album", albumSchema);

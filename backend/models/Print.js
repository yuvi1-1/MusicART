const mongoose = require("mongoose");

// One listen, and the artwork it made. Replaces the old Review and DiaryEntry.
const printSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    albumId: { type: String, required: true },
    albumName: { type: String, required: true },
    artistName: { type: String, required: true },
    favouriteTrackName: { type: String, default: "" },

    listenedOn: { type: Date, required: true },
    // 1 for the first time this person logged the album, 2 for the second...
    listenNumber: { type: Number, default: 1 },

    note: { type: String, default: "", trim: true, maxlength: 2000 },
    noteVisibility: { type: String, enum: ["everyone", "me"], default: "everyone" },

    // Everything the print engine needs. Saved with the print so it never
    // changes, even if the album's details do. See shared/print-engine.mjs.
    art: {
      _id: false,
      type: {
        engine: { type: Number, required: true },
        palette: { type: [String], required: true },
        bands: { type: [Number], required: true },
        energy: { type: Number, required: true, min: 0, max: 1 },
        light: { type: Number, required: true, min: 0, max: 1 },
        rating: { type: Number, required: true, min: 0.5, max: 5 },
        favouriteTrack: { type: Number, default: null },
        seed: { type: Number, required: true },
      },
      required: true,
    },

    // Set by scripts/migrate-to-prints.js so running it twice is safe.
    migratedFrom: { type: String },
  },
  {
    timestamps: true,
  }
);

printSchema.index({ user: 1, listenedOn: -1 });
printSchema.index({ albumId: 1, createdAt: -1 });
printSchema.index({ createdAt: -1 });
printSchema.index({ migratedFrom: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Print", printSchema);

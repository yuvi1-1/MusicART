const mongoose = require("mongoose");

// One album in a club's history. Prints for it stay hidden until everyone has
// made one, or until endsAt, whichever comes first.
const roundSchema = new mongoose.Schema(
  {
    club: { type: mongoose.Schema.Types.ObjectId, ref: "Club", required: true },
    number: { type: Number, required: true },
    albumId: { type: String, required: true },
    albumName: { type: String, required: true },
    artistName: { type: String, required: true },
    artworkUrl: { type: String, default: "" },
    pickedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    endsAt: { type: Date, required: true },
    // Set when the last member finishes early.
    revealedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// Two people picking at the same moment cannot both start round 5.
roundSchema.index({ club: 1, number: 1 }, { unique: true });

roundSchema.virtual("isOpen").get(function () {
  return !this.revealedAt && this.endsAt > new Date();
});

module.exports = mongoose.model("Round", roundSchema);

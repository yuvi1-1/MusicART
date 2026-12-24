const mongoose = require("mongoose");

const MOST_ALBUMS = 100;

const listSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: {
      type: String,
      required: [true, "Give your list a name"],
      trim: true,
      maxlength: [80, "Keep the name under 80 characters"],
    },
    about: { type: String, default: "", trim: true, maxlength: [300, "Keep the description under 300 characters"] },
    isPublic: { type: Boolean, default: true },
    // In the order the person chose. Copied from Album, so a list opens fast.
    albums: [
      {
        _id: false,
        albumId: { type: String, required: true },
        name: String,
        artistName: String,
        artworkUrl: String,
        palette: [String],
        note: { type: String, default: "", trim: true, maxlength: [200, "Keep notes under 200 characters"] },
      },
    ],
  },
  { timestamps: true }
);

listSchema.index({ user: 1, updatedAt: -1 });
listSchema.index({ "albums.albumId": 1, updatedAt: -1 });
listSchema.index({ isPublic: 1, updatedAt: -1 });

module.exports = mongoose.model("List", listSchema);
module.exports.MOST_ALBUMS = MOST_ALBUMS;

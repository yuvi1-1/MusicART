const mongoose = require("mongoose");

const likeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    print: { type: mongoose.Schema.Types.ObjectId, ref: "Print", required: true },
    // Whose print it is, so their activity page is one quick lookup.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

likeSchema.index({ print: 1, user: 1 }, { unique: true });
likeSchema.index({ owner: 1, createdAt: -1 });
likeSchema.index({ user: 1 });

module.exports = mongoose.model("Like", likeSchema);

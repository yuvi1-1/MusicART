const crypto = require("crypto");
const mongoose = require("mongoose");

// A small group of friends who hear one album a week together.
const clubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // In joining order, which is also the order people take turns picking.
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Anyone with this code can join, so it changes when someone is removed.
    inviteCode: { type: String, required: true, unique: true, default: newInviteCode },
  },
  {
    timestamps: true,
  }
);

clubSchema.index({ members: 1 });

function newInviteCode() {
  return crypto.randomBytes(9).toString("base64url");
}

module.exports = mongoose.model("Club", clubSchema);
module.exports.newInviteCode = newInviteCode;

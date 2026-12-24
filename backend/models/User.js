const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // The name as the person typed it.
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },

    // Lowercase version used in links like /@name, so it must be unique.
    handle: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Empty for people who only use Google.
    password: {
      type: String,
    },

    // Google's permanent id for this person. Their email can change, this cannot.
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [200, "Keep your bio under 200 characters"],
    },

    // Four albums at the top of their gallery. See services/four.js
    four: [
      {
        _id: false,
        albumId: String,
        albumName: String,
        artistName: String,
        art: { type: mongoose.Schema.Types.Mixed },
      },
    ],

    // When they last opened their activity page.
    seenActivityAt: { type: Date },

    // Goes up when the password changes, which signs out every other device.
    sessions: {
      type: Number,
      default: 0,
    },

    avatarUrl: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);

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

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [200, "Keep your bio under 200 characters"],
    },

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

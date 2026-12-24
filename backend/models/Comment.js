const mongoose = require("mongoose");

// This many different people reporting a comment hides it from everyone.
const REPORTS_TO_HIDE = 3;

const commentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    print: { type: mongoose.Schema.Types.ObjectId, ref: "Print", required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    reports: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

commentSchema.index({ print: 1, createdAt: 1 });
commentSchema.index({ owner: 1, createdAt: -1 });
commentSchema.index({ user: 1, createdAt: -1 });

/** Every list and count of comments must use this, or hidden ones come back. */
commentSchema.statics.shown = () => ({ [`reports.${REPORTS_TO_HIDE - 1}`]: { $exists: false } });

module.exports = mongoose.model("Comment", commentSchema);

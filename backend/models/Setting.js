const mongoose = require("mongoose");

// Small values the server creates for itself. See services/secret.js.
const settingSchema = new mongoose.Schema({
  _id: String,
  value: { type: String, required: true },
});

module.exports = mongoose.model("Setting", settingSchema);

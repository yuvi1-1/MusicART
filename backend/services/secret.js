const crypto = require("crypto");
const Setting = require("../models/Setting");

/**
 * The secret that signs log-ins. Set JWT_SECRET to choose your own. Without
 * it, the server makes a random one the first time and keeps it in the
 * database, so hosting needs one less thing to set up.
 */
async function prepareSecret() {
  if (process.env.JWT_SECRET) return;
  const saved = await Setting.findOneAndUpdate(
    { _id: "jwt-secret" },
    { $setOnInsert: { value: crypto.randomBytes(48).toString("base64url") } },
    { upsert: true, returnDocument: "after" }
  );
  process.env.JWT_SECRET = saved.value;
}

module.exports = { prepareSecret };

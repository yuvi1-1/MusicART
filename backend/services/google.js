const crypto = require("crypto");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const { HttpError } = require("../middleware/errors");

// Google signs a short-lived note saying who someone is. This checks the
// signature with Google's public keys, and that the note was written for us.
// https://developers.google.com/identity/gsi/web/guides/verify-google-id-token

const KEYS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const JUST_NOW = 5 * 60;

let keys = new Map();
let keysExpire = 0;

async function loadKeys() {
  const { data, headers } = await axios.get(process.env.GOOGLE_KEYS_URL || KEYS_URL, { timeout: 10_000 });
  keys = new Map(data.keys.map((key) => [key.kid, crypto.createPublicKey({ key, format: "jwk" })]));
  const seconds = Number(/max-age=(\d+)/.exec(headers["cache-control"] || "")?.[1]) || 3600;
  keysExpire = Date.now() + seconds * 1000;
}

async function keyFor(token) {
  const kid = jwt.decode(token, { complete: true })?.header?.kid;
  if (!kid) return null;
  if (Date.now() > keysExpire) await loadKeys();
  return keys.get(kid) || null;
}

async function readGoogleToken(token, { justNow = false } = {}) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw new HttpError(404, "Signing in with Google is not set up here");
  const failed = new HttpError(400, "Google could not confirm who you are. Try again.");
  if (typeof token !== "string") throw failed;

  let key;
  try {
    key = await keyFor(token);
  } catch (error) {
    console.error("Could not load Google's keys:", error.message);
    throw new HttpError(502, "Could not reach Google. Try again in a minute.");
  }
  if (!key) throw failed;

  let note;
  try {
    note = jwt.verify(token, key, { algorithms: ["RS256"], audience, issuer: ISSUERS, clockTolerance: 30 });
  } catch {
    throw failed;
  }
  if (!note.sub || !note.email || note.email_verified !== true) throw failed;
  if (justNow && !(Date.now() / 1000 - note.iat < JUST_NOW)) throw failed;

  const email = note.email.toLowerCase();
  return {
    id: note.sub,
    email,
    firstName: String(note.given_name || note.name || ""),
    // Google runs these mailboxes, so it knows who owns them today. For any
    // other address it only knows who owned it when the account was made.
    provesEmail: /@(gmail|googlemail)\.com$/.test(email) || Boolean(note.hd),
  };
}

module.exports = { readGoogleToken, forgetKeys: () => (keysExpire = 0) };

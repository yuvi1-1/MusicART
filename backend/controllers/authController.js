const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { exportAccount, deleteAccount } = require("../services/account");
const { readFour, publicFour } = require("../services/four");
const { readGoogleToken } = require("../services/google");
const { HttpError } = require("../middleware/errors");

const SHORTEST_PASSWORD = 8;

function generateToken(user) {
  return jwt.sign({ id: user._id, sessions: user.sessions || 0 }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
}

function ownDetails(user) {
  return {
    id: user._id,
    username: user.username,
    handle: user.handle,
    email: user.email,
    bio: user.bio,
    hasPassword: Boolean(user.password),
    hasGoogle: Boolean(user.googleId),
  };
}

/** Only accept text. Objects here could be used to trick the database query. */
function readText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function checkNewPassword(password) {
  if (password.length < SHORTEST_PASSWORD) {
    throw new HttpError(400, `Password must be at least ${SHORTEST_PASSWORD} characters`);
  }
}

function checkName(username) {
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    throw new HttpError(400, "Use 3 to 20 letters, numbers or underscores for your name");
  }
}

async function registerUser(req, res) {
  const username = readText(req.body?.username);
  const email = readText(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !email || !password) {
    throw new HttpError(400, "Fill in your name, email and password");
  }
  checkName(username);
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new HttpError(400, "That email address does not look right");
  }
  checkNewPassword(password);

  const handle = username.toLowerCase();
  const taken = await User.findOne({ $or: [{ email }, { handle }] });
  if (taken) throw takenError(taken.handle === handle);

  try {
    const user = await User.create({
      username,
      handle,
      email,
      password: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ token: generateToken(user), user: ownDetails(user) });
  } catch (error) {
    // Two people can pick the same name in the same second.
    if (error.code === 11000) throw takenError(Boolean(error.keyPattern?.handle));
    throw error;
  }
}

function takenError(isName) {
  return new HttpError(409, isName ? "That name is taken. Try another." : "An account with this email already exists. Log in instead.");
}

async function loginUser(req, res) {
  const email = readText(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password) throw new HttpError(400, "Fill in your email and password");

  const user = await User.findOne({ email });
  if (!user?.password || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(400, "Wrong email or password");
  }

  res.json({ token: generateToken(user), user: ownDetails(user) });
}

/** What the sign-in page needs to know. A client id is public, not a secret. */
function getSignInOptions(req, res) {
  res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null });
}

/** A free name based on the person's first name, for them to keep or change. */
async function suggestName(google) {
  const base = (google.firstName.normalize("NFD").replace(/[^a-zA-Z0-9_]/g, "") || "listener").slice(0, 14).padEnd(3, "_");
  for (const name of [base, ...Array.from({ length: 5 }, () => `${base}${100 + Math.floor(Math.random() * 9900)}`)]) {
    if (!(await User.exists({ handle: name.toLowerCase() }))) return name;
  }
  return "";
}

/**
 * Sign in or sign up with Google.
 *
 * Emails here are never checked when someone registers with a password, so a
 * stranger could have registered yours. When Google proves the email is yours,
 * you get the account, and the old password and log-ins stop working. The same
 * step lets people back in after they forget their password.
 */
async function signInWithGoogle(req, res) {
  const google = await readGoogleToken(req.body?.credential);
  const enter = (user, extra) => res.json({ token: generateToken(user), user: ownDetails(user), ...extra });

  const known = await User.findOne({ googleId: google.id });
  if (known) return enter(known);

  const sameEmail = await User.findOne({ email: google.email });
  if (sameEmail) {
    if (sameEmail.googleId || !google.provesEmail) {
      throw new HttpError(409, "An account with this email already exists. Log in with your password.");
    }
    const hadPassword = Boolean(sameEmail.password);
    sameEmail.googleId = google.id;
    sameEmail.password = undefined;
    sameEmail.sessions = (sameEmail.sessions || 0) + 1;
    await sameEmail.save({ validateModifiedOnly: true });
    return enter(sameEmail, { passwordTurnedOff: hadPassword });
  }

  const username = readText(req.body?.username);
  if (!username) return res.json({ needsName: true, suggestedName: await suggestName(google), email: google.email });
  checkName(username);
  try {
    const user = await User.create({ username, handle: username.toLowerCase(), email: google.email, googleId: google.id });
    res.status(201).json({ token: generateToken(user), user: ownDetails(user) });
  } catch (error) {
    if (error.code === 11000) throw takenError(Boolean(error.keyPattern?.handle));
    throw error;
  }
}

async function getCurrentUser(req, res) {
  res.json({ user: ownDetails(req.user) });
}

async function updateCurrentUser(req, res) {
  req.user.bio = readText(req.body?.bio);
  await req.user.save({ validateModifiedOnly: true });
  res.json({ user: ownDetails(req.user) });
}

async function getFour(req, res) {
  res.json({ four: publicFour(req.user) });
}

/** Four albums that say who you are, for the top of your gallery. */
async function updateFour(req, res) {
  const four = await readFour(req.body?.four);
  await User.updateOne({ _id: req.user._id }, { $set: { four } });
  res.json({ four: publicFour({ four }) });
}

/**
 * Checks it is really them before something that cannot be undone: either
 * their password, or a Google sign-in from the last few minutes.
 */
async function confirmIdentity(req) {
  const user = await User.findById(req.user._id);
  if (req.body?.credential) {
    const google = await readGoogleToken(req.body.credential, { justNow: true });
    if (!user?.googleId || user.googleId !== google.id) throw new HttpError(400, "That is not the Google account you use here");
    return user;
  }
  const typed = typeof req.body?.password === "string" ? req.body.password : "";
  if (!user?.password || !typed || !(await bcrypt.compare(typed, user.password))) {
    throw new HttpError(400, "That is not your current password");
  }
  return user;
}

async function changePassword(req, res) {
  const next = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  checkNewPassword(next);
  const user = await confirmIdentity(req);
  user.password = await bcrypt.hash(next, 10);
  user.sessions = (user.sessions || 0) + 1;
  await user.save({ validateModifiedOnly: true });
  res.json({ token: generateToken(user), user: ownDetails(user) });
}

/** Adds Google to an account that has a password, as a second way in. */
async function connectGoogle(req, res) {
  const user = await confirmIdentity({ user: req.user, body: { password: req.body?.password } });
  const google = await readGoogleToken(req.body?.credential);
  user.googleId = google.id;
  try {
    await user.save({ validateModifiedOnly: true });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, "That Google account already has its own gallery here");
    throw error;
  }
  res.json({ user: ownDetails(user) });
}

async function downloadData(req, res) {
  res.json(await exportAccount(req.user));
}

async function closeAccount(req, res) {
  await deleteAccount(await confirmIdentity(req));
  res.json({ message: "Your account and everything in it has been deleted" });
}

module.exports = {
  getSignInOptions,
  signInWithGoogle,
  connectGoogle,
  changePassword,
  downloadData,
  closeAccount,
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  getFour,
  updateFour,
};

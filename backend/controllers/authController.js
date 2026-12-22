const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { exportAccount, deleteAccount } = require("../services/account");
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

async function registerUser(req, res) {
  const username = readText(req.body?.username);
  const email = readText(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!username || !email || !password) {
    throw new HttpError(400, "Fill in your name, email and password");
  }
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    throw new HttpError(400, "Use 3 to 20 letters, numbers or underscores for your name");
  }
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
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(400, "Wrong email or password");
  }

  res.json({ token: generateToken(user), user: ownDetails(user) });
}

async function getCurrentUser(req, res) {
  res.json({ user: ownDetails(req.user) });
}

async function updateCurrentUser(req, res) {
  req.user.bio = readText(req.body?.bio);
  await req.user.save({ validateModifiedOnly: true });
  res.json({ user: ownDetails(req.user) });
}

/** The signed-in person, if they typed their password correctly. */
async function confirmPassword(req) {
  const typed = typeof req.body?.password === "string" ? req.body.password : "";
  const user = await User.findById(req.user._id);
  if (!user || !typed || !(await bcrypt.compare(typed, user.password))) throw new HttpError(400, "That is not your current password");
  return user;
}

async function changePassword(req, res) {
  const next = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
  checkNewPassword(next);
  const user = await confirmPassword(req);
  user.password = await bcrypt.hash(next, 10);
  user.sessions = (user.sessions || 0) + 1;
  await user.save({ validateModifiedOnly: true });
  res.json({ token: generateToken(user), user: ownDetails(user) });
}

async function downloadData(req, res) {
  res.json(await exportAccount(req.user));
}

async function closeAccount(req, res) {
  await deleteAccount(await confirmPassword(req));
  res.json({ message: "Your account and everything in it has been deleted" });
}

module.exports = {
  changePassword,
  downloadData,
  closeAccount,
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
};

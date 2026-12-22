const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { HttpError } = require("./errors");

async function findUser(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;

  try {
    const { id, sessions = 0 } = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(id).select("-password");
    return user && (user.sessions || 0) === sessions ? user : null;
  } catch (error) {
    // Expired or tampered tokens count as signed out. Database errors do not.
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}

/** The route needs a signed-in user. */
async function protect(req, res, next) {
  req.user = await findUser(req);
  if (!req.user) throw new HttpError(401, "Log in to continue");
  next();
}

/** The route works for everyone, but shows owners a little more. */
async function maybeUser(req, res, next) {
  req.user = await findUser(req);
  next();
}

module.exports = { protect, maybeUser };

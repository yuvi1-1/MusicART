const { rateLimit } = require("express-rate-limit");

const limit = (windowMinutes, max, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test" && !process.env.TEST_LIMITS,
    message: { message },
  });

module.exports = {
  // Everyone shares 100 YouTube searches a day, so nobody gets all of them.
  youtubeLimit: limit(60, 20, "That is a lot of albums. Try YouTube again in an hour."),
  // Slows down password guessing.
  authLimit: limit(15, 20, "Too many attempts. Wait 15 minutes and try again."),
  // Drawing images costs CPU time.
  imageLimit: limit(1, 60, "Too many images at once. Try again in a minute."),
};

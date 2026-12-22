// The entry point on Vercel. Anywhere else, backend/server.js starts the app.
const createApp = require("../backend/app");
const { connect } = require("../backend/services/database");

const app = createApp();

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (error) {
    console.error("Database:", error.message);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ message: "MusicART cannot reach its database. Try again in a minute." }));
  }
  app(req, res);
};

const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ quiet: true });

const musicRoutes = require("./routes/musicRoutes");
const authRoutes = require("./routes/authRoutes");
const printRoutes = require("./routes/printRoutes");
const galleryRoutes = require("./routes/galleryRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const clubRoutes = require("./routes/clubRoutes");
const peopleRoutes = require("./routes/peopleRoutes");
const duetRoutes = require("./routes/duetRoutes");
const listRoutes = require("./routes/listRoutes");
const socialRoutes = require("./routes/socialRoutes");
const pageRoutes = require("./routes/pageRoutes");
const { notFound, handleErrors } = require("./middleware/errors");

function createApp({ siteFolder = path.join(__dirname, "../frontend/dist") } = {}) {
  const app = express();

  // Behind a host's proxy, this makes rate limits count real visitors.
  const proxies = Number(process.env.TRUST_PROXY || (process.env.VERCEL ? 1 : 0));
  if (proxies) app.set("trust proxy", proxies);

  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  app.use("/api/music", musicRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/prints", printRoutes);
  app.use("/api/galleries", galleryRoutes);
  app.use("/api/favorites", favoriteRoutes);
  app.use("/api/clubs", clubRoutes);
  app.use("/api/people", peopleRoutes);
  app.use("/api/duets", duetRoutes);
  app.use("/api/lists", listRoutes);
  app.use("/api", socialRoutes);
  app.use("/api", notFound);

  // In production one server runs everything. In development Vite serves the site.
  if (fs.existsSync(path.join(siteFolder, "index.html"))) {
    app.use(pageRoutes(siteFolder));
  } else {
    app.get("/", (req, res) => res.send("MusicART backend is running"));
  }

  app.use(notFound);
  app.use(handleErrors);
  return app;
}

module.exports = createApp;

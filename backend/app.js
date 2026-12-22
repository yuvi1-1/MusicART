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
const pageRoutes = require("./routes/pageRoutes");
const { notFound, handleErrors } = require("./middleware/errors");

function createApp({ siteFolder = path.join(__dirname, "../frontend/dist") } = {}) {
  const app = express();

  // Behind a host's proxy, this makes rate limits count real visitors.
  if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));

  app.use(cors());
  app.use(express.json({ limit: "20kb" }));

  app.use("/api/music", musicRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/prints", printRoutes);
  app.use("/api/galleries", galleryRoutes);
  app.use("/api/favorites", favoriteRoutes);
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

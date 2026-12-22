const fs = require("fs");
const path = require("path");
const express = require("express");
const User = require("../models/User");
const Print = require("../models/Print");
const albums = require("../services/albums");

// Serves the built website. Chat apps do not run JavaScript, so the title and
// picture of a shared link have to be in the HTML before it leaves the server.

function pageRoutes(siteFolder) {
  const router = express.Router();
  const shell = fs.readFileSync(path.join(siteFolder, "index.html"), "utf8");

  const escape = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function send(req, res, page = {}) {
    const site = (process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    const title = page.title || "MusicART: every album you hear, drawn";
    const description = page.description || "Log an album and MusicART turns it into a print for your own gallery.";
    const tags = [
      `<title>${escape(title)}</title>`,
      `<meta name="description" content="${escape(description)}" />`,
      `<meta property="og:site_name" content="MusicART" />`,
      `<meta property="og:title" content="${escape(title)}" />`,
      `<meta property="og:description" content="${escape(description)}" />`,
      `<meta property="og:url" content="${escape(site + req.path)}" />`,
    ];
    if (page.image) {
      tags.push(
        `<meta property="og:image" content="${escape(site + page.image)}" />`,
        `<meta property="og:image:width" content="1200" />`,
        `<meta property="og:image:height" content="630" />`,
        `<meta name="twitter:card" content="summary_large_image" />`
      );
    }
    // A function, so "$" in an album name is not treated as a pattern.
    const html = shell.replace(/<title>.*?<\/title>/s, () => tags.join("\n    "));
    res.status(page.status || 200).type("html").set("Cache-Control", "no-cache").send(html);
  }

  // If the lookup fails, still send the site. It shows its own message.
  const page = (find) => async (req, res) => {
    const found = await find(req).catch(() => null);
    send(req, res, found || { status: 404 });
  };

  router.use(express.static(siteFolder, { index: false, maxAge: "1h" }));

  router.get("/p/:id", page(async (req) => {
    const print = await Print.findById(req.params.id).populate("user", "username");
    return print?.user && {
      title: `${print.albumName}, as heard by ${print.user.username}`,
      description: `${print.albumName} by ${print.artistName}, rated ${print.art.rating} out of 5 and drawn by MusicART.`,
      image: `/api/prints/${print._id}/preview.png`,
    };
  }));

  router.get("/@:handle", page(async (req) => {
    const owner = await User.findOne({ handle: req.params.handle.toLowerCase() });
    const count = owner && (await Print.countDocuments({ user: owner._id }));
    return owner && {
      title: `${owner.username}'s gallery on MusicART`,
      description: owner.bio || `${count} ${count === 1 ? "print" : "prints"} from the albums ${owner.username} has been hearing.`,
      image: count ? `/api/galleries/${owner.handle}/preview.png` : undefined,
    };
  }));

  router.get("/album/:id", page(async (req) => {
    const album = await albums.getAlbum(req.params.id);
    return {
      title: `${album.name} by ${album.artistName}`,
      description: "See how everyone heard it, then make your own print.",
      image: `/api/music/albums/${album.albumId}/preview.png`,
    };
  }));

  router.get("/{*path}", (req, res) => send(req, res));

  return router;
}

module.exports = pageRoutes;

const fs = require("fs");
const path = require("path");
const express = require("express");
const Club = require("../models/Club");
const User = require("../models/User");
const Print = require("../models/Print");
const List = require("../models/List");
const albums = require("../services/albums");
const artists = require("../services/artists");
const { duetOf } = require("../services/duet");
const { printsOf } = require("../services/year");
const { FOUR, publicFour } = require("../services/four");

// Serves the built website. Chat apps do not run JavaScript, so the title and
// picture of a shared link have to be in the HTML before it leaves the server.

function siteAddress(req) {
  const address =
    process.env.PUBLIC_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`) ||
    `${req.protocol}://${req.get("host")}`;
  return address.replace(/\/$/, "");
}

function pageRoutes(siteFolder) {
  const router = express.Router();
  const shell = fs.readFileSync(path.join(siteFolder, "index.html"), "utf8");

  const escape = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function send(req, res, page = {}) {
    const site = siteAddress(req);
    const title = page.title || "MusicART: every album you hear, drawn";
    const description = page.description || "Log an album and MusicART turns it into a print for your own gallery.";
    const tags = [
      `<title>${escape(title)}</title>`,
      `<meta name="description" content="${escape(description)}" />`,
      `<meta property="og:site_name" content="MusicART" />`,
      `<meta property="og:title" content="${escape(title)}" />`,
      `<meta property="og:description" content="${escape(description)}" />`,
      `<meta property="og:url" content="${escape(site + req.path)}" />`,
      `<meta property="og:image" content="${escape(site + (page.image || "/share.png"))}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
    ];
    // A function, so "$" in an album name is not treated as a pattern.
    const html = shell.replace(/<!--page-->.*<!--\/page-->|<title>.*?<\/title>/s, () => tags.join("\n    "));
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
    return print?.user && !print.isSealed && {
      title: `${print.albumName}, as heard by ${print.user.username}`,
      description: `${print.albumName} by ${print.artistName}, rated ${print.art.rating} out of 5 and drawn by MusicART.`,
      // The time makes chat apps fetch a new picture after an edit.
      image: `/api/prints/${print._id}/preview.png?v=${print.updatedAt.getTime()}`,
    };
  }));

  router.get("/@:handle", page(async (req) => {
    const owner = await User.findOne({ handle: req.params.handle.toLowerCase() });
    const count = owner && (await Print.countDocuments({ user: owner._id, ...Print.open() }));
    if (!owner) return null;
    const four = publicFour(owner);
    const hasFour = four.length === FOUR;
    return {
      title: `${owner.username}'s gallery on MusicART`,
      description:
        owner.bio ||
        (hasFour
          ? `Four favourites: ${four.map((pick) => pick.albumName).join(", ")}.`
          : `${count} ${count === 1 ? "print" : "prints"} from the albums ${owner.username} has been hearing.`),
      image: hasFour || count ? `/api/galleries/${owner.handle}/preview.png${hasFour ? `?v=${owner.updatedAt.getTime()}` : ""}` : undefined,
    };
  }));

  router.get("/four", (req, res) =>
    send(req, res, {
      title: "Which four albums are you?",
      description: "Pick four favourites and MusicART draws them as one picture to share. No account needed.",
      image: "/api/music/featured/four.png",
    })
  );

  router.get("/list/:id", page(async (req) => {
    const list = await List.findById(req.params.id).populate("user", "username");
    return list?.user && list.isPublic && {
      title: `${list.title}, a list by ${list.user.username}`,
      description: list.about || `${list.albums.length} ${list.albums.length === 1 ? "album" : "albums"} on MusicART.`,
      image: list.albums.length ? `/api/lists/${list._id}/preview.png?v=${list.updatedAt.getTime()}` : undefined,
    };
  }));

  router.get("/@:handle/:year", page(async (req) => {
    if (!/^\d{4}$/.test(req.params.year)) return {};
    const owner = await User.findOne({ handle: req.params.handle.toLowerCase() });
    const count = owner && (await printsOf(owner, Number(req.params.year))).length;
    return owner && {
      title: `${owner.username}'s ${req.params.year} in one print`,
      description: `${count} ${count === 1 ? "listen" : "listens"}, one ring each, drawn by MusicART.`,
      image: count ? `/api/galleries/${owner.handle}/years/${req.params.year}/preview.png?v=${count}` : undefined,
    };
  }));

  router.get("/duet/:left", page(async (req) => {
    const owner = await User.findOne({ handle: req.params.left.toLowerCase() });
    return owner && {
      title: `Make a duet with ${owner.username}`,
      description: "Your taste and theirs in one print, with the albums you agree and fight about.",
    };
  }));

  router.get("/duet/:left/:right", page(async (req) => {
    const [left, right] = await Promise.all(
      [req.params.left, req.params.right].map((handle) => User.findOne({ handle: handle.toLowerCase() }))
    );
    if (!left || !right || left._id.equals(right._id)) return null;
    const duet = await duetOf(left, right);
    return {
      title: `${left.username} and ${right.username}, a duet`,
      description:
        duet.percent === null
          ? "Two people's taste in one print, drawn by MusicART."
          : `${duet.percent}% in tune across ${duet.shared.length} ${duet.shared.length === 1 ? "album" : "albums"}. See what they fight about.`,
      image: duet.isReady ? `/api/duets/${left.handle}/${right.handle}/preview.png?v=${duet.counts.join("-")}-${duet.percent}` : undefined,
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

  router.get("/artist/:id", page(async (req) => {
    const artist = await artists.getArtist(req.params.id);
    const first = artist.albums.find((album) => !/ - (Single|EP)$/i.test(album.name)) || artist.albums[0];
    return {
      title: `${artist.name} on MusicART`,
      description: `The story of ${artist.name}, every album, and how people heard them.`,
      image: first ? `/api/music/albums/${first.albumId}/preview.png` : undefined,
    };
  }));

  router.get("/join/:code", page(async (req) => {
    const club = await Club.findOne({ inviteCode: req.params.code }).populate("owner", "username");
    return club && {
      title: `Join ${club.name} on MusicART`,
      description: `${club.owner?.username || "A friend"} invited you to hear one album a week together. Everyone draws it in secret, then you all reveal.`,
    };
  }));

  router.get("/{*path}", (req, res) => send(req, res));

  return router;
}

module.exports = pageRoutes;

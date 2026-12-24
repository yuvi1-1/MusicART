const Print = require("../models/Print");
const { previewImage, fourImage } = require("../services/previewImage");
const { toPublicPrint, describePrints } = require("./printController");
const { listsOf } = require("./listController");
const { FOUR, publicFour } = require("../services/four");
const { printsOf, yearArt, yearFacts, yearsOf } = require("../services/year");
const { same, findOwner, connection } = require("../services/people");
const { HttpError } = require("../middleware/errors");

async function getGallery(req, res) {
  const owner = await findOwner(req.params.handle);
  // Owners see their own hidden club prints. Nobody else does.
  const isOwner = same(owner, req.user);
  const [prints, follow, years, lists] = await Promise.all([
    Print.find({ user: owner._id, ...(isOwner ? {} : Print.open()) })
      .sort({ listenedOn: -1, createdAt: -1 })
      .limit(1000),
    connection(owner, req.user),
    yearsOf(owner),
    listsOf(owner, req.user),
  ]);
  prints.forEach((print) => (print.user = owner));
  res.json({
    owner: { username: owner.username, handle: owner.handle, bio: owner.bio, joined: owner.createdAt },
    follow,
    years,
    lists,
    four: publicFour(owner),
    prints: await describePrints(prints, req.user),
  });
}

async function getGalleryPreview(req, res) {
  const owner = await findOwner(req.params.handle);
  const four = publicFour(owner);
  if (four.length === FOUR) {
    const arts = four.map((pick) => pick.art);
    const png = await fourImage(`four:${JSON.stringify(arts)}`, arts);
    return res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
  }
  const prints = await Print.find({ user: owner._id, ...Print.open() }).sort({ listenedOn: -1, createdAt: -1 }).limit(10);
  if (!prints.length) throw new HttpError(404, "This gallery is empty");
  const key = `gallery:${prints.map((p) => `${p._id}${p.updatedAt.getTime()}`).join()}`;
  const png = await previewImage(key, prints.map((p) => p.art));
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
}

async function findYear(req) {
  const year = /^\d{4}$/.test(req.params.year) ? Number(req.params.year) : 0;
  if (year < 1900 || year > new Date().getUTCFullYear() + 1) throw new HttpError(404, "There is no such year here");
  const owner = await findOwner(req.params.handle);
  return { owner, year, prints: await printsOf(owner, year) };
}

/** One person's year, as one drawing and a few facts. */
async function getYear(req, res) {
  const { owner, year, prints } = await findYear(req);
  const facts = await yearFacts(prints);
  prints.forEach((print) => (print.user = owner));
  res.json({
    owner: { username: owner.username, handle: owner.handle },
    year,
    facts: { ...facts, top: facts.top.map((print) => toPublicPrint(print, req.user)) },
    prints: prints.map((print) => toPublicPrint(print, req.user)),
    art: prints.length ? yearArt(owner, year, prints) : null,
  });
}

async function getYearPreview(req, res) {
  const { owner, year, prints } = await findYear(req);
  if (!prints.length) throw new HttpError(404, "Nothing heard this year yet");
  const art = yearArt(owner, year, prints);
  const png = await previewImage(`year:${JSON.stringify(art)}`, [art]);
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
}

module.exports = { getGallery, getGalleryPreview, getYear, getYearPreview };

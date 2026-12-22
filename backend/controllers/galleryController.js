const User = require("../models/User");
const Print = require("../models/Print");
const { previewImage } = require("../services/previewImage");
const { toPublicPrint } = require("./printController");
const { HttpError } = require("../middleware/errors");

async function findOwner(handle) {
  const owner = await User.findOne({ handle: handle.toLowerCase() });
  if (!owner) throw new HttpError(404, "There is no gallery with that name");
  return owner;
}

async function getGallery(req, res) {
  const owner = await findOwner(req.params.handle);
  // Owners see their own hidden club prints. Nobody else does.
  const isOwner = Boolean(req.user) && owner._id.equals(req.user._id);
  const prints = await Print.find({ user: owner._id, ...(isOwner ? {} : Print.open()) })
    .sort({ listenedOn: -1, createdAt: -1 })
    .limit(1000);
  prints.forEach((print) => (print.user = owner));
  res.json({
    owner: { username: owner.username, handle: owner.handle, bio: owner.bio, joined: owner.createdAt },
    prints: prints.map((print) => toPublicPrint(print, req.user)),
  });
}

async function getGalleryPreview(req, res) {
  const owner = await findOwner(req.params.handle);
  const prints = await Print.find({ user: owner._id, ...Print.open() }).sort({ listenedOn: -1, createdAt: -1 }).limit(10);
  if (!prints.length) throw new HttpError(404, "This gallery is empty");
  const key = `gallery:${prints.map((p) => `${p._id}${p.updatedAt.getTime()}`).join()}`;
  const png = await previewImage(key, prints.map((p) => p.art));
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
}

module.exports = { getGallery, getGalleryPreview };

const List = require("../models/List");
const { MOST_ALBUMS } = List;
const { getAlbum } = require("../services/albums");
const { same } = require("../services/people");
const { shelfImage } = require("../services/previewImage");
const { HttpError } = require("../middleware/errors");

const MOST_LISTS = 100;

const readText = (value) => (typeof value === "string" ? value.trim() : "");

const entryOf = (album) => ({
  albumId: album.albumId, name: album.name, artistName: album.artistName, artworkUrl: album.artworkUrl, palette: album.palette,
});

const describe = (list, viewer) => ({
  id: list._id,
  title: list.title,
  about: list.about,
  isPublic: list.isPublic,
  isOwner: same(list.user, viewer),
  user: { username: list.user.username, handle: list.user.handle },
  updatedAt: list.updatedAt,
  count: list.albums.length,
  albums: list.albums,
});

/** A list as a small card: enough to draw its shelf. */
const summarise = (list, viewer) => ({ ...describe(list, viewer), albums: list.albums.slice(0, 12) });

async function findList(req, { own = false } = {}) {
  const list = await List.findById(req.params.id).populate("user", "username handle");
  if (!list?.user || (!list.isPublic && !same(list.user, req.user))) throw new HttpError(404, "List not found");
  if (own && !same(list.user, req.user)) throw new HttpError(403, "This list belongs to someone else");
  return list;
}

async function createList(req, res) {
  if ((await List.countDocuments({ user: req.user._id })) >= MOST_LISTS) throw new HttpError(400, `You can have up to ${MOST_LISTS} lists`);
  const albums = req.body?.albumId ? [entryOf(await getAlbum(String(req.body.albumId)))] : [];
  const list = await List.create({
    user: req.user._id,
    title: readText(req.body?.title),
    about: readText(req.body?.about),
    isPublic: req.body?.isPublic !== false,
    albums,
  });
  list.user = req.user;
  res.status(201).json({ list: describe(list, req.user) });
}

async function getList(req, res) {
  res.json({ list: describe(await findList(req), req.user) });
}

/** Rename, reorder, add notes or take albums out, all in one save. */
async function updateList(req, res) {
  const list = await findList(req, { own: true });
  const { title, about, isPublic, albums } = req.body || {};
  if (title !== undefined) list.title = readText(title);
  if (about !== undefined) list.about = readText(about);
  if (isPublic !== undefined) list.isPublic = isPublic === true;
  if (albums !== undefined) {
    if (!Array.isArray(albums)) throw new HttpError(400, "Could not read that list. Try again.");
    const known = new Map(list.albums.map((entry) => [entry.albumId, entry.toObject()]));
    const seen = new Set();
    // Only albums already in the list, so nobody can write their own details.
    list.albums = albums.flatMap((entry) => {
      const album = known.get(entry?.albumId);
      if (!album || seen.has(entry.albumId)) return [];
      seen.add(entry.albumId);
      return [{ ...album, note: readText(entry.note) }];
    });
  }
  await list.save();
  res.json({ list: describe(list, req.user) });
}

async function deleteList(req, res) {
  const list = await findList(req, { own: true });
  await list.deleteOne();
  res.json({ message: "List deleted" });
}

async function addAlbum(req, res) {
  const list = await findList(req, { own: true });
  if (!list.albums.some((entry) => entry.albumId === req.params.albumId)) {
    if (list.albums.length >= MOST_ALBUMS) throw new HttpError(400, `A list can hold ${MOST_ALBUMS} albums`);
    list.albums.push(entryOf(await getAlbum(req.params.albumId)));
    await list.save();
  }
  res.json({ list: describe(list, req.user) });
}

async function removeAlbum(req, res) {
  const list = await findList(req, { own: true });
  list.albums = list.albums.filter((entry) => entry.albumId !== req.params.albumId);
  await list.save();
  res.json({ list: describe(list, req.user) });
}

const find = async (filter, viewer, limit) => {
  const lists = await List.find(filter).sort({ updatedAt: -1 }).limit(limit).populate("user", "username handle");
  return lists.filter((list) => list.user).map((list) => summarise(list, viewer));
};

async function getMyLists(req, res) {
  const lists = await find({ user: req.user._id }, req.user, MOST_LISTS);
  // With an album named, also say which lists it is already in.
  const having = req.query.album ? await List.distinct("_id", { user: req.user._id, "albums.albumId": String(req.query.album) }) : [];
  const has = new Set(having.map(String));
  res.json({ lists: lists.map((list) => ({ ...list, hasAlbum: has.has(String(list.id)) })) });
}

/** For the front page: lists with enough in them to be worth opening. */
async function getRecentLists(req, res) {
  res.json({ lists: await find({ isPublic: true, "albums.2": { $exists: true } }, req.user, 6) });
}

async function getListsWithAlbum(req, res) {
  res.json({ lists: await find({ isPublic: true, "albums.albumId": req.params.id }, req.user, 6) });
}

const listsOf = (owner, viewer) => find({ user: owner._id, ...(same(owner, viewer) ? {} : { isPublic: true }) }, viewer, MOST_LISTS);

async function getListPreview(req, res) {
  const list = await findList(req);
  if (!list.isPublic || !list.albums.length) throw new HttpError(404, "Nothing to draw yet");
  const png = await shelfImage(`list:${list._id}:${list.updatedAt.getTime()}`, list.albums.map((entry) => entry.palette));
  res.type("png").set("Cache-Control", "public, max-age=3600, s-maxage=3600").send(png);
}

module.exports = {
  createList, getList, updateList, deleteList, addAlbum, removeAlbum,
  getMyLists, getRecentLists, getListsWithAlbum, getListPreview, listsOf,
};

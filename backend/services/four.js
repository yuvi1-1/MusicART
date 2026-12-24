const { getAlbum } = require("./albums");
const { artOf, isMood, isSeed } = require("./art");
const { HttpError } = require("../middleware/errors");

const FOUR = 4;

/** Checks someone's four and adds everything needed to draw them. */
async function readFour(input) {
  if (!Array.isArray(input) || input.length > FOUR) throw new HttpError(400, "Pick up to four albums");
  const ids = input.map((pick) => String(pick?.albumId ?? ""));
  if (new Set(ids).size !== ids.length) throw new HttpError(400, "Pick four different albums");
  if (!input.every((pick) => isMood(pick?.energy) && isMood(pick.light) && isSeed(pick.seed))) {
    throw new HttpError(400, "Could not read those albums. Try again.");
  }
  const albums = await Promise.all(ids.map((id) => getAlbum(id)));
  return albums.map((album, i) => {
    if (!album.tracks.length) throw new HttpError(400, `${album.name} has no track list, so it cannot be drawn`);
    const { energy, light, seed } = input[i];
    return { albumId: album.albumId, albumName: album.name, artistName: album.artistName, art: artOf(album, { energy, light, seed }) };
  });
}

const publicFour = (user) => (user.four || []).map(({ albumId, albumName, artistName, art }) => ({ albumId, albumName, artistName, art }));

module.exports = { FOUR, readFour, publicFour };

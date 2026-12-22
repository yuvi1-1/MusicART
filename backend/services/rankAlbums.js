// Lowercase words without accents, so "Beyoncé" and "beyonce" match.
const wordsOf = (text) =>
  text
    .normalize("NFD")
    .replace(/\p{Script=Latin}\p{M}+/gu, (letter) => letter[0])
    .normalize("NFC")
    .toLowerCase()
    .replace(/['’]/g, "")
    .match(/[\p{L}\p{M}\p{N}]+/gu) || [];

const isSingle = (name) => / - Single$/i.test(name);
const isEp = (name) => / - EP$/i.test(name);
const isSubset = (some, all) => some.length > 0 && some.every((word) => all.has(word));

function score(album, search) {
  const name = wordsOf(album.name.replace(/ - (Single|EP)$/i, ""));
  const artist = wordsOf(album.artistName || "");

  let points = 0;
  if (isSubset([...search], new Set([...name, ...artist]))) points += 4;
  if (isSubset(name, search)) points += 2;
  if (isSubset(artist, search)) points += 1;
  if (isSingle(album.name)) points -= 2;
  if (isEp(album.name)) points -= 1;
  return points;
}

/**
 * Join several lists of albums, each in Apple's order, into one without
 * repeats. Closest to what was typed comes first, with whole albums ahead of
 * singles. Equal matches keep the best place Apple gave them.
 */
function rankAlbums(term, lists) {
  const search = new Set(wordsOf(term));
  const found = new Map();
  for (const list of lists) {
    const seen = new Set();
    for (const album of list) {
      if (seen.has(album.albumId)) continue;
      const place = seen.size;
      seen.add(album.albumId);
      const known = found.get(album.albumId);
      if (known) known.place = Math.min(known.place, place);
      else found.set(album.albumId, { album, place, points: score(album, search) });
    }
  }
  return [...found.values()]
    .sort((a, b) => b.points - a.points || a.place - b.place)
    .map(({ album }) => album);
}

module.exports = { rankAlbums };

const Print = require("../models/Print");
const { ringOf, secondsOf, paperOf, seedFrom } = require("./ringArt");
const { recordKey } = require("./names");

const MOST_RINGS = 24;

/** Each record a person has printed, by its latest open print. Best loved first. */
async function recordsOf(person) {
  const prints = await Print.find({ user: person._id, ...Print.open() }).sort({ listenedOn: -1, createdAt: -1 }).limit(1000);
  const records = new Map();
  for (const print of prints) if (!records.has(recordKey(print))) records.set(recordKey(print), print);
  return new Map([...records].sort((a, b) => b[1].art.rating - a[1].art.rating));
}

/** 1 when two people heard a record the same way, 0 when they could not be further apart. */
function harmony(a, b) {
  const rating = Math.abs(a.art.rating - b.art.rating) / 4.5;
  const mood = Math.hypot(a.art.energy - b.art.energy, a.art.light - b.art.light) / Math.SQRT2;
  return 1 - (0.65 * rating + 0.35 * mood);
}

/**
 * Two people's taste side by side. Records they share are at the centre,
 * closest agreement first. Then come the ones only one of them has heard.
 */
async function duetOf(left, right) {
  const [mine, theirs] = await Promise.all([recordsOf(left), recordsOf(right)]);
  const shared = [...mine]
    .filter(([key]) => theirs.has(key))
    .map(([key, print]) => ({ left: print, right: theirs.get(key), harmony: harmony(print, theirs.get(key)) }))
    .sort((a, b) => b.harmony - a.harmony);
  const onlyLeft = [...mine].filter(([key]) => !theirs.has(key)).map(([, print]) => print);
  const onlyRight = [...theirs].filter(([key]) => !mine.has(key)).map(([, print]) => print);

  const rows = shared.slice(0, MOST_RINGS).map((pair) => [pair.left, pair.right]);
  for (let i = 0; rows.length < MOST_RINGS && (onlyLeft[i] || onlyRight[i]); i++) rows.push([onlyLeft[i] || null, onlyRight[i] || null]);

  const lengthOf = (row) => {
    const prints = row.filter(Boolean);
    return prints.reduce((sum, print) => sum + secondsOf(print), 0) / prints.length;
  };
  const artistsOf = (records) => new Set([...records.values()].map((print) => print.artistName));
  // Artists they both hear, but through different albums.
  const theirArtists = artistsOf(theirs);
  shared.forEach((pair) => theirArtists.delete(pair.left.artistName));

  return {
    isReady: mine.size > 0 && theirs.size > 0,
    counts: [mine.size, theirs.size],
    shared,
    onlyLeft,
    onlyRight,
    artists: [...artistsOf(mine)].filter((name) => theirArtists.has(name)),
    percent: shared.length ? Math.round((100 * shared.reduce((sum, pair) => sum + pair.harmony, 0)) / shared.length) : null,
    art: rows.length
      ? {
          papers: [0, 1].map((side) => paperOf(rows.map((row) => row[side]).filter(Boolean))),
          sides: [0, 1].map((side) => rows.map((row) => row[side] && ringOf(row[side]))),
          seconds: rows.map(lengthOf),
          seed: seedFrom(`${left._id}${right._id}`),
        }
      : null,
  };
}

module.exports = { duetOf };

const Print = require("../models/Print");
const { ringOf, secondsOf, paperOf, seedFrom } = require("./ringArt");
const { recordKey } = require("./names");

const MOST_RINGS = 400;

/** The most common value, and how often it came up. */
function mostCommon(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  const [value, count] = [...counts].sort((a, b) => b[1] - a[1])[0] || [null, 0];
  return { value, count };
}

const datesIn = (year) => ({ $gte: new Date(Date.UTC(year, 0, 1)), $lt: new Date(Date.UTC(year + 1, 0, 1)) });

/** Everything one person heard in a year, in order. Never includes hidden club prints. */
const printsOf = (owner, year) =>
  Print.find({ user: owner._id, listenedOn: datesIn(year), ...Print.open() }).sort({ listenedOn: 1, createdAt: 1 }).limit(1000);

function yearArt(owner, year, prints) {
  const shown = prints.slice(-MOST_RINGS);
  return {
    papers: [paperOf(shown)],
    sides: [shown.map(ringOf)],
    seconds: shown.map((print) => secondsOf(print)),
    seed: seedFrom(`${owner._id}${year}`),
  };
}

/** True things about the year, worth telling someone. */
async function yearFacts(prints) {
  const { formOf } = await import("../../shared/print-engine.mjs");
  const best = new Map();
  for (const print of prints) {
    const known = best.get(recordKey(print));
    if (!known || print.art.rating >= known.art.rating) best.set(recordKey(print), print);
  }
  // Best rated first. Between equals, the one they came back to more.
  const top = [...best.values()].sort((a, b) => b.art.rating - a.art.rating || b.listenNumber - a.listenNumber).slice(0, 5);

  const albumsBy = [...best.values()].map((print) => print.artistName);
  const artist = mostCommon(albumsBy);
  const mood = mostCommon(prints.map((print) => formOf(print.art.energy, print.art.light)));
  const month = mostCommon(prints.map((print) => print.listenedOn.getUTCMonth()));
  return {
    listens: prints.length,
    albums: best.size,
    seconds: prints.reduce((sum, print) => sum + secondsOf(print), 0),
    top,
    // Only when it says something: one album each is not a favourite.
    artist: artist.count > 1 ? { name: artist.value, albums: artist.count } : null,
    mood: mood.count > prints.length / 3 ? mood.value : null,
    month: prints.length > 4 && month.count > 1 ? { index: month.value, listens: month.count } : null,
  };
}

/** The years someone has prints from, newest first. */
async function yearsOf(owner) {
  const years = await Print.aggregate([
    { $match: { user: owner._id, ...Print.open() } },
    { $group: { _id: { $year: "$listenedOn" }, count: { $sum: 1 } } },
    { $sort: { _id: -1 } },
  ]);
  return years.map(({ _id, count }) => ({ year: _id, count }));
}

module.exports = { printsOf, yearArt, yearFacts, yearsOf };

const { onDark, darkPaper } = require("./palette");

/** One print as a ring in a drawing of many albums. */
const ringOf = (print) => ({
  energy: print.art.energy,
  rating: print.art.rating,
  colour: onDark(print.art.palette[2]),
  accent: onDark(print.art.palette[3]),
});

const secondsOf = (print) => print.art.bands.reduce((sum, band) => sum + band, 0);

/** The most colourful paper among these prints, darkened. */
function paperOf(prints) {
  const spread = (hex) => {
    const parts = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return Math.max(...parts) - Math.min(...parts);
  };
  const colours = prints.map((print) => print.art.palette[0]);
  return darkPaper(colours.sort((a, b) => spread(b) - spread(a))[0] || "#1a1a1a");
}

/** Always the same number for the same text, so a drawing never changes by itself. */
function seedFrom(text) {
  let hash = 7;
  for (const char of text) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return hash % 65536;
}

module.exports = { ringOf, secondsOf, paperOf, seedFrom };

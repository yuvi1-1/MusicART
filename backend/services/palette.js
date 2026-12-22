const axios = require("axios");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

// Turns an album cover into the five colours a print is drawn with:
// [paper, shade, main, accent, ink].
//
// The colour grouping comes from Afterimage (src/engine/palettes.ts). It works
// in Oklab, a colour space where distances match what the eye sees. Unlike
// Afterimage, a print can sit on light paper as well as dark.

const SIZE = 96;

// Raise this when the picking changes, and saved albums get fresh colours the
// next time someone opens them. Prints already hung keep the colours they have.
const PALETTE_VERSION = 2;

async function paletteFromCover(artworkUrl) {
  const { data } = await axios.get(artworkUrl.replace("600x600", "200x200"), {
    responseType: "arraybuffer",
    timeout: 10_000,
    maxContentLength: 5_000_000,
  });
  const image = await loadImage(Buffer.from(data));
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, SIZE, SIZE);
  return paletteFromPixels(ctx.getImageData(0, 0, SIZE, SIZE).data);
}

/** Used when a cover cannot be read. The same album always gets the same colours. */
function standInPalette(albumId) {
  let hash = 7;
  for (const char of String(albumId)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = ((hash % 360) * Math.PI) / 180;
  const at = (L, C, turn = 0) => [L, C * Math.cos(hue + turn), C * Math.sin(hue + turn)];
  return buildPalette({ paper: at(hash % 2 ? 0.2 : 0.93, 0.03), main: at(0.55, 0.11), accent: at(0.7, 0.16, 2.4) });
}

function paletteFromPixels(rgba) {
  const pixels = [];
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] > 32) pixels.push(toOklab(rgba[i], rgba[i + 1], rgba[i + 2]));
  }

  const groups = groupColours(pixels);
  const chroma = (g) => Math.hypot(g.c[1], g.c[2]);
  const hueGap = (a, b) => {
    const d = Math.abs(Math.atan2(a.c[2], a.c[1]) - Math.atan2(b.c[2], b.c[1])) % (2 * Math.PI);
    return Math.min(d, 2 * Math.PI - d);
  };

  // Paper: the colour that covers most of the sleeve.
  const paper = groups[0];
  const rest = groups.filter((g) => g !== paper && g.share >= 0.02);
  const pool = rest.length ? rest : groups;

  // Main: the next big colour, preferring ones with some life in them.
  const main = [...pool].sort((a, b) => weight(b) - weight(a))[0];
  function weight(g) {
    return g.share * (0.3 + 0.7 * Math.min(chroma(g) / 0.1, 1));
  }

  // Accent: the most vivid colour that is clearly different from main.
  const others = pool.filter((g) => g !== main);
  const accentScore = (g) =>
    chroma(g) * Math.sqrt(g.share) * (chroma(g) > 0.03 && chroma(main) > 0.03 ? 0.35 + hueGap(g, main) / Math.PI : 0.6);
  const accent = others.sort((a, b) => accentScore(b) - accentScore(a))[0] || main;

  // A thin bright streak or a small logo is often what people remember about a
  // sleeve, but it is too small to win a group of its own.
  const spot = spotColour(pixels, main.c, paper.c);
  const useSpot = spot && Math.hypot(spot[1], spot[2]) > chroma(accent) * 1.4;

  return buildPalette({ paper: paper.c, main: main.c, accent: useSpot ? spot : accent.c });
}

/** The strongest vivid colour in a hue clearly unlike main, even if it covers very little. */
function spotColour(pixels, main, paper) {
  const HUES = 24;
  const hueOf = (c) => Math.floor(((Math.atan2(c[2], c[1]) / (2 * Math.PI) + 1) % 1) * HUES);
  const mainHue = Math.hypot(main[1], main[2]) > 0.03 ? hueOf(main) : null;

  const bins = Array.from({ length: HUES }, () => []);
  for (const p of pixels) {
    if (Math.hypot(p[1], p[2]) > 0.1 && distance(p, paper) > 0.15) bins[hueOf(p)].push(p);
  }

  let best = null;
  let bestScore = 0;
  for (let h = 0; h < HUES; h++) {
    const gap = mainHue === null ? HUES : Math.min((h - mainHue + HUES) % HUES, (mainHue - h + HUES) % HUES);
    if (gap < 3) continue;
    const near = [...bins[(h + HUES - 1) % HUES], ...bins[h], ...bins[(h + 1) % HUES]];
    if (near.length < pixels.length * 0.005) continue;
    // Average only the most vivid quarter: thin lines blur into what is around them.
    near.sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]));
    const colour = average(near.slice(0, Math.ceil(near.length / 4)));
    const score = Math.hypot(colour[1], colour[2]) * near.length ** 0.25;
    if (score > bestScore) [best, bestScore] = [colour, score];
  }
  return best;
}

/** Moves the picked colours far enough apart to read clearly on the paper. */
function buildPalette({ paper, main, accent }) {
  const isLight = paper[0] > 0.62;

  // Greyish mid-tones make muddy prints, so those go to a clear light or dark.
  // Vivid covers keep more of their colour: an orange sleeve gives orange paper.
  const vivid = Math.hypot(paper[1], paper[2]) > 0.08;
  const sheet = isLight
    ? lift(paper, Math.max(paper[0], vivid ? 0.8 : 0.9), vivid ? 0.92 : 0.55)
    : lift(paper, Math.min(paper[0], vivid ? 0.4 : 0.27), vivid ? 0.9 : 0.8);
  const apart = (colour, gap) => {
    const L = isLight ? Math.min(colour[0], sheet[0] - gap) : Math.max(colour[0], sheet[0] + gap);
    return [L, colour[1], colour[2]];
  };

  const mainInk = apart(main, 0.34);
  let accentInk = apart(accent, 0.3);
  // On covers with almost no colour, separate the accent by brightness instead.
  if (distance(accentInk, mainInk) < 0.12) {
    accentInk = [isLight ? 0.22 : 0.96, accentInk[1], accentInk[2]];
  }
  const shade = blend(sheet, mainInk, 0.45);
  const ink = isLight ? [0.3, mainInk[1] * 0.6, mainInk[2] * 0.6] : [0.93, mainInk[1] * 0.35, mainInk[2] * 0.35];

  return [sheet, shade, mainInk, accentInk, ink].map(toHex);
}

const fromHex = (hex) => toOklab(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

/** The same colour, bright enough to read on dark paper. */
function onDark(hex) {
  const [L, a, b] = fromHex(hex);
  return toHex([Math.min(Math.max(L, 0.64), 0.93), a, b]);
}

/** Dark paper with a hint of a colour in it. */
function darkPaper(hex) {
  const [, a, b] = fromHex(hex);
  const chroma = Math.hypot(a, b) || 1;
  // Dark yellow looks like mud, so warm paper gets less colour than cool paper.
  const keep = Math.min(chroma, b > 0 ? 0.018 : 0.045) / chroma;
  return toHex([0.2, a * keep, b * keep]);
}

/** k-means in Oklab, biggest group first, near-identical groups merged. */
function groupColours(pixels) {
  const count = Math.min(7, pixels.length);
  const centres = [average(pixels)];
  const nearest = pixels.map((p) => distance2(p, centres[0]));
  while (centres.length < count) {
    let far = 0;
    for (let i = 1; i < pixels.length; i++) if (nearest[i] > nearest[far]) far = i;
    if (nearest[far] < 1e-5) break;
    centres.push([...pixels[far]]);
    pixels.forEach((p, i) => (nearest[i] = Math.min(nearest[i], distance2(p, centres.at(-1)))));
  }

  let members;
  for (let round = 0; round < 12; round++) {
    members = centres.map(() => []);
    for (const p of pixels) {
      let best = 0;
      for (let k = 1; k < centres.length; k++) if (distance2(p, centres[k]) < distance2(p, centres[best])) best = k;
      members[best].push(p);
    }
    members.forEach((group, k) => group.length && (centres[k] = average(group)));
  }

  const groups = centres
    .map((c, k) => ({ c, share: members[k].length / pixels.length }))
    .filter((g) => g.share > 0)
    .sort((a, b) => b.share - a.share);

  const merged = [];
  for (const g of groups) {
    const twin = merged.find((m) => distance(m.c, g.c) < 0.045);
    if (twin) twin.share += g.share;
    else merged.push(g);
  }
  return merged.sort((a, b) => b.share - a.share);
}

const distance2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const distance = (a, b) => Math.sqrt(distance2(a, b));
const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lift = ([, a, b], L, keep) => [L, a * keep, b * keep];
const average = (list) => [0, 1, 2].map((i) => list.reduce((sum, p) => sum + p[i], 0) / list.length);

function toOklab(r8, g8, b8) {
  const [r, g, b] = [r8, g8, b8].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toHex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((v) => {
      const c = Math.max(0, Math.min(1, v));
      const e = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(e * 255).toString(16).padStart(2, "0");
    })
    .join("")}`;
}

module.exports = { paletteFromCover, paletteFromPixels, standInPalette, onDark, darkPaper, PALETTE_VERSION };

const { createCanvas } = require("@napi-rs/canvas");
const Cache = require("./cache");

// The picture that appears when a MusicART link is pasted into a chat.
const WIDTH = 1200;
const HEIGHT = 630;
const WALL = "#d3d6d8";

const images = new Cache(200);

/** One print fills the picture; several hang side by side on the wall. */
async function previewImage(key, arts) {
  const known = images.get(key);
  if (known) return known;

  // The engine is an ES module so the website can share it.
  const { layoutPrint, paintPrint } = await import("../../shared/print-engine.mjs");
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");
  const papers = arts.length === 1 ? arts[0].papers || [arts[0].palette[0]] : [WALL];
  papers.forEach((paper, i) => {
    ctx.fillStyle = paper;
    ctx.fillRect((WIDTH / papers.length) * i, 0, WIDTH, HEIGHT);
  });

  if (arts.length === 1) {
    // Drawings of many albums leave more room above and below, so zoom in.
    const height = arts[0].papers ? HEIGHT * 1.2 : HEIGHT;
    const width = (height * 4) / 5;
    paintPrint(ctx, layoutPrint(arts[0]), { x: (WIDTH - width) / 2, y: (HEIGHT - height) / 2, width });
  } else {
    const perRow = arts.length > 5 ? 5 : arts.length;
    const rows = arts.length >= 10 ? 2 : 1;
    const shown = arts.slice(0, perRow * rows);
    const gap = 24;
    const width = Math.min((WIDTH - gap * (perRow + 1)) / perRow, (((HEIGHT - gap * (rows + 1)) / rows) * 4) / 5);
    const height = (width * 5) / 4;
    const left = (WIDTH - perRow * width - (perRow - 1) * gap) / 2;
    const top = (HEIGHT - rows * height - (rows - 1) * gap) / 2;
    shown.forEach((art, i) => {
      const column = i % perRow;
      const row = Math.floor(i / perRow);
      paintPrint(ctx, layoutPrint(art, 0.6), { x: left + column * (width + gap), y: top + row * (height + gap), width });
    });
  }

  const png = await canvas.encode("png");
  images.set(key, png);
  return png;
}

/** Four albums side by side, each on its own colour from edge to edge. */
async function fourImage(key, arts) {
  const known = images.get(key);
  if (known) return known;
  const { layoutPrint, paintPrint } = await import("../../shared/print-engine.mjs");
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");
  const width = WIDTH / arts.length;
  arts.forEach((art, i) => {
    ctx.fillStyle = art.palette[0];
    ctx.fillRect(width * i, 0, width, HEIGHT);
    paintPrint(ctx, layoutPrint(art, 0.7), { x: width * i, y: (HEIGHT - width * 1.25) / 2, width });
  });
  const png = await canvas.encode("png");
  images.set(key, png);
  return png;
}

/** A list, as records on a shelf. */
async function shelfImage(key, palettes) {
  const known = images.get(key);
  if (known) return known;
  const { paintShelf } = await import("../../shared/print-engine.mjs");
  const canvas = createCanvas(WIDTH, HEIGHT);
  paintShelf(canvas.getContext("2d"), palettes.slice(0, 24), { width: WIDTH, height: HEIGHT });
  const png = await canvas.encode("png");
  images.set(key, png);
  return png;
}

module.exports = { previewImage, fourImage, shelfImage };

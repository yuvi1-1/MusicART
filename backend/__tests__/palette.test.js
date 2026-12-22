const { createCanvas } = require("@napi-rs/canvas");
const { useApp } = require("./support/setup");
const { paletteFromPixels, PALETTE_VERSION } = require("../services/palette");
const Album = require("../models/Album");

function paletteOf(draw) {
  const ctx = createCanvas(96, 96).getContext("2d");
  draw(ctx);
  return paletteFromPixels(ctx.getImageData(0, 0, 96, 96).data);
}
const fill = (ctx, colour, ...box) => {
  ctx.fillStyle = colour;
  ctx.fillRect(...box);
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

it("keeps a thin bright streak as the accent", () => {
  const [, , , accent] = paletteOf((ctx) => {
    fill(ctx, "#2b2233", 0, 0, 96, 96);
    fill(ctx, "#8d7aa0", 0, 30, 96, 40);
    fill(ctx, "#e8502e", 0, 10, 60, 2);
  });
  const [r, g, b] = rgb(accent);
  expect(r).toBeGreaterThan(g + 60);
  expect(r).toBeGreaterThan(b + 60);
});

it("does not invent a colour for a grey cover", () => {
  const palette = paletteOf((ctx) => {
    fill(ctx, "#dddddd", 0, 0, 96, 96);
    fill(ctx, "#333333", 20, 20, 50, 50);
  });
  for (const colour of palette) {
    const parts = rgb(colour);
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThan(6);
  }
});

describe("saved albums", () => {
  const t = useApp();

  it("get fresh colours once when the picker changes", async () => {
    await t.api.get("/api/music/albums/1001");
    const stale = ["#000000", "#000000", "#000000", "#000000", "#000000"];
    await Album.updateOne({ albumId: "1001" }, { palette: stale, paletteVersion: PALETTE_VERSION - 1 });

    const res = await t.api.get("/api/music/albums/1001");
    expect(res.body.album.palette).not.toEqual(stale);
    expect((await Album.findOne({ albumId: "1001" })).paletteVersion).toBe(PALETTE_VERSION);
  });
});

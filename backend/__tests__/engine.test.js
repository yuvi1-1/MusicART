const engine = import("../../shared/print-engine.mjs");

const art = { palette: ["#10202b", "#1f4a5c", "#3f8f9b", "#f2a541", "#e9f1e4"], bands: [92, 231, 204], energy: 0.3, light: 0.8, rating: 5, favouriteTrack: 1, seed: 4 };

it("draws the same print from the same log, and a different one from another", async () => {
  const { layoutPrint } = await engine;
  expect(layoutPrint(art)).toEqual(layoutPrint(art));
  expect(layoutPrint(art).lines[40].points).not.toEqual(layoutPrint({ ...art, seed: 5 }).lines[40].points);
});

it("stays on the sheet for every mood and album size", async () => {
  const { layoutPrint } = await engine;
  const strays = [];
  for (const bands of [[1400], [200, 200], [92, 231, 204], Array.from({ length: 60 }, (_, i) => 60 + i)]) {
    for (let energy = 0; energy <= 1; energy += 0.1) {
      for (let light = 0; light <= 1; light += 0.1) {
        const seed = Math.round(energy * 50 + light * 900);
        for (const { points } of layoutPrint({ ...art, bands, energy, light, seed }, 0.2).lines) {
          for (let i = 0; i < points.length; i += 2) {
            const inside = points[i] > 10 && points[i] < 390 && points[i + 1] > 10 && points[i + 1] < 490;
            if (!inside) strays.push({ bands: bands.length, energy, light });
          }
        }
      }
    }
  }
  expect(strays).toEqual([]);
});

it("gives longer songs more lines and draws less for lower ratings", async () => {
  const { layoutPrint } = await engine;
  const { lines } = layoutPrint(art);
  const count = (track) => lines.filter((l) => l.track === track).length;
  expect(count(1)).toBeGreaterThan(count(0) * 2);
  const length = (rating) => layoutPrint({ ...art, rating }).lines.reduce((sum, l) => sum + l.points.length, 0);
  expect(length(1)).toBeLessThan(length(3));
  expect(length(3)).toBeLessThan(length(5));
});

import type { Art, RingArt } from "../types";

// Invented records for the front page, so visitors see prints before searching.

interface Sample {
  name: string;
  artist: string;
  art: Art;
}

const monsoon = { palette: ["#10202b", "#1f4a5c", "#3f8f9b", "#f2a541", "#e9f1e4"], bands: [92, 231, 204, 268, 187, 312, 176, 355] };
const garden = { palette: ["#e4ecd9", "#a9bf9a", "#4f7a55", "#d6455d", "#22382c"], bands: [121, 244, 301, 163, 412, 198, 149, 276, 225, 96] };
const summer = { palette: ["#1b1420", "#6b2737", "#e0533d", "#ffd166", "#f7e8d0"], bands: [178, 155, 202, 143, 221, 167, 134, 240, 151, 196, 172, 288] };
const planets = { palette: ["#ece8f4", "#a9a4d6", "#5b57a6", "#ff7a59", "#23214a"], bands: [334, 486, 402, 298, 561] };

export const HERO: Sample = {
  name: "Concrete Summer",
  artist: "Dry Dock",
  art: { ...summer, energy: 0.8, light: 0.78, rating: 5, favouriteTrack: 7, seed: 21 },
};

export const FORM_SAMPLES: Record<"tide" | "ring" | "storm" | "bloom", Sample> = {
  tide: { name: "Monsoon Radio", artist: "The Late Locals", art: { ...monsoon, energy: 0.2, light: 0.2, rating: 5, favouriteTrack: 3, seed: 11 } },
  ring: { name: "Glass Garden", artist: "Nila Rao", art: { ...garden, energy: 0.2, light: 0.85, rating: 4.5, favouriteTrack: 4, seed: 5 } },
  storm: { name: "Paper Planets", artist: "Ona Vale", art: { ...planets, energy: 0.85, light: 0.15, rating: 5, favouriteTrack: 1, seed: 8 } },
  bloom: { name: "Glass Garden", artist: "Nila Rao", art: { ...garden, energy: 0.78, light: 0.9, rating: 5, favouriteTrack: 3, seed: 14 } },
};

const INKS = [
  ["#4c9aa6", "#f2a541"], ["#e0533d", "#ffd166"], ["#8a86dc", "#ff8a6b"], ["#6fa378", "#ef7186"],
  ["#d9578f", "#ffe0b5"], ["#e8973a", "#7fc4c0"], ["#5f9fd0", "#f7c5b8"], ["#b9b4ac", "#ef7a5b"],
];

/** Rings with a repeatable mix of moods and ratings. */
const rings = (count: number, step: number) =>
  Array.from({ length: count }, (_, i) => {
    const [colour, accent] = INKS[(i * step + step) % INKS.length];
    return { colour, accent, energy: ((i * 37 * step + 11) % 100) / 100, rating: [5, 4, 5, 3.5, 4.5, 5, 2.5, 5, 4][(i * step) % 9] };
  });
const lengths = (count: number) => Array.from({ length: count }, (_, i) => 1700 + ((i * 611) % 1900));

export const YEAR: RingArt = { papers: ["#17131c"], sides: [rings(17, 3)], seconds: lengths(17), seed: 6 };
export const DUET: RingArt = { papers: ["#2b1a26", "#122a2c"], sides: [rings(8, 3), rings(8, 5)], seconds: lengths(8), seed: 9 };

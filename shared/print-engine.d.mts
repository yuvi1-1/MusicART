export type Form = "tide" | "ring" | "bloom" | "storm";

/** Everything the engine needs to draw one print. */
export interface Art {
  engine?: number;
  /** [paper, shade, main, accent, ink] as #rrggbb */
  palette: string[];
  /** Track lengths in seconds, in album order. */
  bands: number[];
  energy: number;
  light: number;
  rating: number;
  favouriteTrack: number | null;
  seed: number;
}

/** One album in a drawing of many. */
export interface Ring {
  energy: number;
  rating: number;
  colour: string;
  accent: string;
}

/** Many albums on one sheet: one side for a year, two for a duet. */
export interface RingArt {
  /** Dark paper for each side. */
  papers: string[];
  /** From the centre out. Null where that person has no album. */
  sides: (Ring | null)[][];
  /** How wide each ring is. */
  seconds: number[];
  seed: number;
}

export interface PrintLayout {
  paper: string;
  rightPaper?: string;
  lines: { points: Float32Array; track: number; color: string; alpha: number; width: number }[];
  label: { x: number; y: number; r: number; color: string } | null;
}

export const ENGINE_VERSION: number;
export const SHEET_WIDTH: number;
export const SHEET_HEIGHT: number;
export function seededRandom(seed: number): () => number;
export function formOf(energy: number, light: number): Form;
export function bandColour(palette: string[], count: number, track: number, favourite?: number | null, position?: number): string;
export function layoutPrint(art: Art | RingArt, detail?: number): PrintLayout;
export function paintPrint(
  ctx: CanvasRenderingContext2D,
  layout: PrintLayout,
  options?: { x?: number; y?: number; width?: number; progress?: number }
): void;
export function paintShelf(
  ctx: CanvasRenderingContext2D,
  palettes: string[][],
  box: { x?: number; y?: number; width: number; height: number }
): void;

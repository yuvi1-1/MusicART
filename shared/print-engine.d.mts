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

export interface PrintLayout {
  paper: string;
  lines: { points: Float32Array; track: number; color: string; alpha: number; width: number }[];
  label: { x: number; y: number; r: number; color: string } | null;
}

export const ENGINE_VERSION: number;
export const SHEET_WIDTH: number;
export const SHEET_HEIGHT: number;
export function seededRandom(seed: number): () => number;
export function formOf(energy: number, light: number): Form;
export function bandColour(palette: string[], count: number, track: number, favourite?: number | null, position?: number): string;
export function layoutPrint(art: Art, detail?: number): PrintLayout;
export function paintPrint(
  ctx: CanvasRenderingContext2D,
  layout: PrintLayout,
  options?: { x?: number; y?: number; width?: number; progress?: number }
): void;

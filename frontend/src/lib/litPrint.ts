import { SHEET_WIDTH, type PrintLayout } from "../../../shared/print-engine.mjs";

// Draws a print with one song lit up: the rest fades back, and the song's band
// fills with colour as it plays and shakes with the sound.

/** Small prints get fewer lines, because too many blur together. */
export const detailFor = (cssWidth: number) => (cssWidth > 330 ? 1 : cssWidth > 180 ? 0.6 : 0.4);

const SHAKE = 30;

interface Light {
  /** The finished print, already drawn. */
  base: HTMLCanvasElement;
  track: number;
  /** How much of the band is filled in, 0 to 1. */
  progress: number;
  accent: string;
  wave: Uint8Array | null;
}

export function paintLit(ctx: CanvasRenderingContext2D, layout: PrintLayout, { base, track, progress, accent, wave }: Light) {
  const { width, height } = ctx.canvas;
  const scale = width / SHEET_WIDTH;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(base, 0, 0, width, height);
  ctx.fillStyle = layout.paper;
  ctx.globalAlpha = 0.68;
  ctx.fillRect(0, 0, width, height);

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const band = layout.lines.filter((line) => line.track === track);
  band.forEach((line, i) => {
    // The outer lines of a band swing further, like loose strings.
    const points = wave ? shaken(line.points, wave, SHAKE * (0.45 + (0.55 * i) / band.length)) : line.points;
    const last = points.length / 2 - 1;
    const filled = Math.round(last * progress);
    ctx.lineWidth = line.width * 1.15;
    if (filled < last) stroke(ctx, points, filled, last, line.color);
    if (filled > 0) stroke(ctx, points, 0, filled, accent, 1.7);
  });
}

function stroke(ctx: CanvasRenderingContext2D, points: Float32Array, from: number, to: number, color: string, boost = 1) {
  const width = ctx.lineWidth;
  ctx.lineWidth = width * boost;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[from * 2], points[from * 2 + 1]);
  for (let i = from + 1; i <= to; i++) ctx.lineTo(points[i * 2], points[i * 2 + 1]);
  ctx.stroke();
  ctx.lineWidth = width;
}

/** Pushes a line sideways by the sound wave, keeping both ends still. */
function shaken(points: Float32Array, wave: Uint8Array, reach: number) {
  const count = points.length / 2;
  const out = new Float32Array(points.length);
  for (let i = 0; i < count; i++) {
    const before = Math.max(0, i - 1) * 2;
    const after = Math.min(count - 1, i + 1) * 2;
    const dx = points[after] - points[before];
    const dy = points[after + 1] - points[before + 1];
    const length = Math.hypot(dx, dy) || 1;
    const at = i / (count - 1);
    // Averaging neighbours keeps the line smooth.
    const s = Math.floor(at * (wave.length - 9));
    let level = 0;
    for (let k = 0; k < 8; k++) level += wave[s + k] - 128;
    const push = (level / 8 / 128) * reach * Math.min(1, at * 12, (1 - at) * 12);
    out[i * 2] = points[i * 2] - (dy / length) * push;
    out[i * 2 + 1] = points[i * 2 + 1] + (dx / length) * push;
  }
  return out;
}

/** The song whose band is nearest to a point on the sheet, or null. */
export function trackAt(layout: PrintLayout, x: number, y: number) {
  let best = 22 ** 2;
  let track: number | null = null;
  for (const line of layout.lines) {
    for (let i = 0; i < line.points.length; i += 4) {
      const gap = (line.points[i] - x) ** 2 + (line.points[i + 1] - y) ** 2;
      if (gap < best) [best, track] = [gap, line.track];
    }
  }
  return track;
}

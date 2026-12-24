// The MusicART print engine.
//
// Turns one album log into one artwork. Used by the website (canvas in the
// browser) and by the server (link preview images), so a print always looks
// the same wherever it is drawn. It needs no libraries.
//
// What each input controls:
//   palette         five colours from the cover: [paper, shade, main, accent, ink]
//   bands           track lengths in seconds; every track becomes one band
//   energy, light   mood, 0 to 1; picks and bends the form
//   rating          0.5 to 5; how much of the drawing is finished
//   favouriteTrack  index into bands, drawn in the accent colour (or null)
//   seed            small variations, so no two logs match
//
// It also draws many albums on one sheet, for a year or a duet. See layoutRings.

export const ENGINE_VERSION = 1;

// Prints are laid out on a 400 x 500 sheet and scaled to any size.
export const SHEET_WIDTH = 400;
export const SHEET_HEIGHT = 500;

const AREA = { left: 28, right: 372, top: 34, bottom: 466 };
const TAU = Math.PI * 2;

/** Repeatable random numbers: the same seed always gives the same sequence. */
export function seededRandom(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 2D noise between -1 and 1. */
function seededNoise(seed) {
  const random = seededRandom(seed);
  const grid = Float32Array.from({ length: 256 }, () => random() * 2 - 1);
  const ease = (t) => t * t * (3 - 2 * t);
  const at = (x, y) => grid[(x * 57 + y * 131) & 255];
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = ease(x - i);
    const v = ease(y - j);
    const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
    const bottom = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
    return top * (1 - v) + bottom * v;
  };
}

function mixHex(a, b, t) {
  const read = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const x = read(a);
  const y = read(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
}

/** The colour of one track's band, from shade at the centre to ink at the edge. */
export function bandColour(palette, count, track, favourite = null, position = 0.5) {
  const [, shade, main, accent, ink] = palette;
  // A one-track release has nothing to stand out from, so it keeps the ramp.
  if (track === favourite && count > 1) return accent;
  const ramp = count > 2 ? track / (count - 1) : position;
  return ramp < 0.5 ? mixHex(shade, main, ramp * 2) : mixHex(main, ink, (ramp - 0.5) * 1.5);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Which of the four forms a mood gives. Names are used across the site. */
export function formOf(energy, light) {
  if (energy < 0.5) return light < 0.5 ? "tide" : "ring";
  return light < 0.5 ? "storm" : "bloom";
}

/**
 * Work out every line of a print. Slow part; do it once and paint many times.
 * detail 1 is full quality. Small thumbnails look cleaner with less.
 */
export function layoutPrint(art, detail = 1) {
  if (art.sides) return layoutRings(art, detail);
  const { palette, energy, light, rating, seed } = art;
  const bands = art.bands.length ? art.bands : [1];
  const favourite = art.favouriteTrack ?? -1;
  const [paper, , , accent] = palette;

  const noise = seededNoise(seed);
  const random = seededRandom(seed + 9);
  const petals = 3 + Math.floor(random() * 4);
  const spin = random() * TAU;
  const cy = 250 - (light - 0.5) * 50;

  // The four forms. u runs along a line, v runs across the record.
  const wild = Math.max(0, energy - 0.5);
  const tide = (u, v) => {
    const sway = 8 + energy * 46;
    const y = 62 + v * 376 + sway * (noise(u * 2.2 + 3, v * 2.4) + 0.45 * noise(u * 5 + 9, v * 5));
    return [28 + u * 344, y];
  };
  const ring = (u, v) => {
    const angle = spin + u * TAU;
    const wobble = Math.min(energy, 0.5) * 30 + 2;
    const r = 24 + v * 148 + wobble * noise(Math.cos(angle) * 1.3 + 5, Math.sin(angle) * 1.3 + v * 2.2);
    return [200 + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };
  const bloom = (u, v) => {
    const angle = spin + u * TAU;
    const reach = (0.1 + wild * 0.62) * Math.cos(petals * angle + v * 1.6) * (0.35 + v * 0.65);
    const r = (24 + v * 148) * (1 + reach) + 7 * noise(Math.cos(angle) * 1.3 + 5, Math.sin(angle) * 1.3 + v * 2.2);
    return [200 + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };
  const storm = (u, v) => {
    const angle = spin + u * TAU * 1.35 + v * 2.6;
    const r = 16 + v * 168;
    const x = 200 + r * 1.02 * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    const tear = 20 + wild * 95;
    return [x + tear * noise(x / 88, y / 88 + 4), y + tear * noise(x / 88 + 7, y / 88)];
  };

  // Near the middle of the mood range the forms melt into each other, so
  // moving the mood never makes the drawing jump.
  const e = smoothstep(0.42, 0.58, energy);
  const l = smoothstep(0.42, 0.58, light);
  const mixOf = [
    [tide, (1 - e) * (1 - l)],
    [ring, (1 - e) * l],
    [storm, e * (1 - l)],
    [bloom, e * l],
  ].filter(([, weight]) => weight > 0.001);

  const place = (u, v) => {
    if (mixOf.length === 1) return mixOf[0][0](u, v);
    let x = 0;
    let y = 0;
    for (const [form, weight] of mixOf) {
      const p = form(u, v);
      x += p[0] * weight;
      y += p[1] * weight;
    }
    return [x, y];
  };

  // Measure the drawing, then fit it inside the margins of the sheet.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i <= 80; i++) {
    for (let j = 0; j <= 12; j++) {
      const [x, y] = place(i / 80, j / 12);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const fit = Math.min(1, (AREA.right - AREA.left) / (maxX - minX), (AREA.bottom - AREA.top) / (maxY - minY));
  const halfW = ((maxX - minX) * fit) / 2;
  const halfH = ((maxY - minY) * fit) / 2;
  const toX = clamp(midX, AREA.left + halfW, AREA.right - halfW);
  const toY = clamp(midY, AREA.top + halfH, AREA.bottom - halfH);

  const total = bands.reduce((sum, s) => sum + s, 0) || 1;
  const gap = bands.length > 1 ? Math.min(0.012, 0.22 / bands.length) : 0;
  const usable = 1 - gap * (bands.length - 1);
  const lineCount = Math.round(120 * detail);
  const steps = Math.round(240 * Math.sqrt(detail));
  const finished = clamp(rating / 5, 0.1, 1);

  const lines = [];
  let start = 0;
  bands.forEach((seconds, track) => {
    const width = (seconds / total) * usable;
    const count = Math.max(bands.length > 24 ? 1 : 2, Math.round(width * lineCount));
    const isFavourite = track === favourite && bands.length > 1;

    for (let j = 0; j < count; j++) {
      const v = start + (width * (j + 0.5)) / count;
      const fray = (noise(j * 0.37 + track * 3, track * 1.7) * 0.5 + (random() - 0.5) * 0.35) * 0.16;
      const end = finished >= 0.99 ? 1 : clamp(finished + fray, 0.05, 1);
      const last = Math.max(1, Math.round(steps * end));

      const points = new Float32Array((last + 1) * 2);
      for (let s = 0; s <= last; s++) {
        const [x, y] = place(s / steps, v);
        points[s * 2] = toX + (x - midX) * fit;
        points[s * 2 + 1] = toY + (y - midY) * fit;
      }

      lines.push({
        points,
        track,
        color: bandColour(palette, bands.length, track, favourite, v),
        alpha: isFavourite ? 1 : 0.62 + 0.38 * Math.abs(noise(j * 0.6, track + 20)),
        width: ((isFavourite ? 1.9 : 0.85 + 0.5 * Math.abs(noise(j * 0.9 + 4, track))) / Math.sqrt(detail)),
      });
    }
    start += width + gap;
  });

  // Round forms get a centre label, like a record.
  const label = l > 0.6
    ? { x: toX + (200 - midX) * fit, y: toY + (cy - midY) * fit, r: 7 * fit, color: accent }
    : null;

  return { paper, lines, label };
}

const RING_CENTRE = 10;
const RING_REACH = 150;
// Half the gap between the two sides of a duet, like the fold of a sleeve.
const FOLD = 5;

/**
 * Several albums on one sheet, like the rings of a tree. The first album is at
 * the centre. Each ring is as wide as its album is long, shakes with how wild
 * the listen felt, and only closes if the album got five stars.
 *
 * A year has one side, going all the way round. A duet has two, left and
 * right, which start together at the top and meet at the bottom.
 *
 * art: { papers, sides: [[ring or null, ...], ...], seconds: [...], seed }
 * ring: { energy, rating, colour, accent }
 */
function layoutRings({ papers, sides, seconds, seed }, detail) {
  const random = seededRandom(seed);
  const waves = [2, 3, 4, 6, 9].map((k) => ({ k, at: random() * TAU, turn: (random() - 0.5) * 7, size: 1 / k ** 0.55 }));
  const noise = seededNoise(seed + 5);
  const isDuet = sides.length === 2;

  const total = seconds.reduce((sum, s) => sum + s, 0) || 1;
  const gap = seconds.length > 1 ? Math.min(0.014, 0.3 / seconds.length) : 0;
  const usable = 1 - gap * (seconds.length - 1);
  const spans = [];
  let start = 0;
  for (const s of seconds) {
    const width = (s / total) * usable;
    spans.push({ start, width });
    start += width + gap;
  }

  // How much the drawing shakes at each distance from the centre. It eases
  // from one album to the next, so neighbouring rings never cross.
  const shakeOf = (rings) => {
    const stops = rings.flatMap((ring, i) => (ring ? [[spans[i].start + spans[i].width / 2, 0.6 + 15 * ring.energy ** 1.8]] : []));
    return (v) => {
      const next = stops.findIndex(([at]) => at >= v);
      if (next === -1) return stops[stops.length - 1][1];
      if (next === 0) return stops[0][1];
      const [from, low] = stops[next - 1];
      const [to, high] = stops[next];
      return low + (high - low) * smoothstep(from, to, v);
    };
  };
  const radius = (angle, v, shake) => {
    const bend = waves.reduce((sum, w) => sum + w.size * Math.sin(w.k * angle + w.at + w.turn * v), 0);
    return RING_CENTRE + v * RING_REACH + shake * (0.25 + 0.75 * v) * bend;
  };

  const steps = Math.round(300 * Math.sqrt(detail));
  const lines = [];
  let reach = 1;
  sides.forEach((rings, side) => {
    if (!rings.some(Boolean)) return;
    const shakeAt = shakeOf(rings);
    // A year runs clockwise from the top. A duet's left half runs the other way.
    const direction = isDuet && side === 0 ? -1 : 1;
    const sweep = isDuet ? TAU / 2 : TAU;
    const shift = isDuet ? direction * FOLD : 0;

    rings.forEach((ring, track) => {
      if (!ring) return;
      const { start: from, width } = spans[track];
      const count = Math.max(rings.length > 40 ? 1 : 2, Math.round(width * 116 * detail));
      for (let j = 0; j < count; j++) {
        const v = from + (width * (j + 0.5)) / count;
        const shake = shakeAt(v);
        const fray = ring.rating >= 5 ? 0 : 0.012 * noise(j * 0.8, track * 2.3 + side);
        const last = Math.max(2, Math.round(steps * clamp(ring.rating / 5 + fray, 0.06, 1)));
        const points = new Float32Array((last + 1) * 2);
        for (let s = 0; s <= last; s++) {
          const angle = direction * (s / steps) * sweep - TAU / 4;
          const r = radius(angle, v, shake);
          reach = Math.max(reach, r + FOLD);
          points[s * 2] = shift + r * Math.cos(angle);
          points[s * 2 + 1] = r * Math.sin(angle);
        }
        lines.push({
          points,
          track,
          // The outer edge of each ring takes the album's accent colour.
          color: count > 3 && j >= count * 0.8 ? ring.accent : ring.colour,
          alpha: 0.72 + 0.28 * Math.abs(noise(j * 0.6, track + 20)),
          width: (0.95 + 0.45 * Math.abs(noise(j * 0.9 + 4, track))) / Math.sqrt(detail),
        });
      }
    });
  });

  // Fill the sheet, whatever shape the shaking made.
  const fit = 180 / reach;
  for (const { points } of lines) {
    for (let i = 0; i < points.length; i += 2) {
      points[i] = 200 + points[i] * fit;
      points[i + 1] = 250 + points[i + 1] * fit;
    }
  }
  if (isDuet) lines.sort((a, b) => a.track - b.track);

  const label = isDuet ? null : { x: 200, y: 250, r: 4, color: sides[0][seconds.length - 1].accent };
  return { paper: papers[0], rightPaper: papers[1], lines, label };
}

/**
 * Paint a layout onto a 2D canvas context.
 * progress 0 to 1 draws the print on, track by track, like a needle crossing a record.
 */
export function paintPrint(ctx, layout, { x = 0, y = 0, width = SHEET_WIDTH, progress = 1 } = {}) {
  const scale = width / SHEET_WIDTH;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  ctx.clip();
  ctx.fillStyle = layout.paper;
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
  if (layout.rightPaper) {
    ctx.fillStyle = layout.rightPaper;
    ctx.fillRect(SHEET_WIDTH / 2, 0, SHEET_WIDTH / 2, SHEET_HEIGHT);
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const count = layout.lines.length;
  layout.lines.forEach((line, i) => {
    const shown = progress >= 1 ? 1 : clamp((progress - (i / count) * 0.6) / 0.4, 0, 1);
    if (shown <= 0) return;
    const last = Math.max(1, Math.round((line.points.length / 2 - 1) * shown));
    ctx.beginPath();
    ctx.moveTo(line.points[0], line.points[1]);
    for (let s = 1; s <= last; s++) ctx.lineTo(line.points[s * 2], line.points[s * 2 + 1]);
    ctx.strokeStyle = line.color;
    ctx.globalAlpha = line.alpha;
    ctx.lineWidth = line.width;
    ctx.stroke();
  });

  ctx.globalAlpha = 1;
  if (layout.label) {
    ctx.fillStyle = layout.label.color;
    ctx.beginPath();
    ctx.arc(layout.label.x, layout.label.y, layout.label.r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Paint albums as records standing on a shelf, seen from the side. Each spine
 * is its cover's colours, with the title band at a height of its own.
 */
export function paintShelf(ctx, palettes, { x = 0, y = 0, width, height }) {
  const count = palettes.length;
  palettes.forEach(([paper, shade, main, accent], i) => {
    // Whole pixels, so no gaps show between spines.
    const left = Math.round(x + (width * i) / count);
    const right = Math.round(x + (width * (i + 1)) / count);
    const wide = right - left;
    const at = seededRandom(parseInt(main.slice(1), 16) + i * 7);
    const top = 0.12 + 0.42 * at();
    const tall = 0.2 + 0.22 * at();
    const bar = (colour, from, size) => {
      ctx.fillStyle = colour;
      ctx.fillRect(left, y + height * from, wide, height * size);
    };
    bar(paper, 0, 1);
    bar(main, top, tall);
    bar(accent, top + tall + 0.025, 0.035);
    bar(shade, 0.9, 0.1);
    if (i > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(left, y, Math.max(1, Math.round(height / 320)), height);
    }
  });
}

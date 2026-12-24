import { layoutPrint, paintPrint, paintShelf } from "../../../shared/print-engine.mjs";
import type { AlbumList, Art, Pick, Print, RingArt } from "../types";
import { plural, shortCredit, shortName } from "./words";

const FONT = '"Anek Latin Variable", "Anek Devanagari Variable", sans-serif';

/** What goes on a picture made for sharing. */
export interface Poster {
  /** One print, four on one sheet, or the colours of the records on a shelf. */
  art: Art | RingArt | Art[] | { shelf: string[][] };
  title: string;
  subtitle: string;
  rating?: number;
  /** A few short lines under the subtitle. */
  lines?: string[];
  /** Where people can see it, like "/@asha". */
  path: string;
}

export const printPoster = (print: Print): Poster => ({
  art: print.art,
  title: print.albumName,
  subtitle: print.artistName,
  rating: print.art.rating,
  path: `/@${print.user.handle}`,
});

export const fourPoster = (picks: Pick[], user: { username: string; handle: string } | null): Poster => ({
  art: picks.map((pick) => pick.art),
  title: user ? `${user.username}’s four` : "My four",
  subtitle: "",
  lines: picks.map((pick) => `${shortName(pick.albumName)}, ${shortCredit(pick.artistName)}`),
  path: user ? `/@${user.handle}` : "/four",
});

export const listPoster = (list: AlbumList): Poster => ({
  art: { shelf: list.albums.map((album) => album.palette) },
  title: list.title,
  subtitle: `${plural(list.count, "album")}, picked by ${list.user.username}`,
  lines: list.albums.slice(0, 4).map((album) => `${shortName(album.name)}, ${shortCredit(album.artistName)}`),
  path: `/@${list.user.handle}`,
});

/** A 1080 x 1920 picture, the size of an Instagram or WhatsApp story. */
export async function storyImage({ art, title, subtitle, rating, lines = [], path }: Poster): Promise<Blob> {
  const words = [title, subtitle, ...lines].join(" ");
  await Promise.all([document.fonts.load(`800 72px ${FONT}`, words), document.fonts.load(`500 40px ${FONT}`, words)]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d3d6d8";
  ctx.fillRect(0, 0, 1080, 1920);
  const top = lines.length ? 130 : 200;
  if (Array.isArray(art)) {
    art.forEach((one, i) => paintPrint(ctx, layoutPrint(one, 0.8), { x: (i % 2) * 540, y: Math.floor(i / 2) * 675, width: 540 }));
  } else if ("shelf" in art) paintShelf(ctx, art.shelf, { x: 90, y: top, width: 900, height: 1125 });
  else paintPrint(ctx, layoutPrint(art, "papers" in art ? 1.5 : 1), { x: 90, y: top, width: 900 });

  ctx.fillStyle = "#000";
  ctx.textBaseline = "alphabetic";
  let y = Array.isArray(art) ? 1462 : top + 1230;
  let size = 76;
  ctx.font = `800 ${size}px ${FONT}`;
  while (size > 48 && ctx.measureText(title).width > 900) ctx.font = `800 ${--size}px ${FONT}`;
  for (const line of wrap(ctx, title, 900, 2)) {
    ctx.fillText(line, 90, y);
    y += size * 1.05;
  }
  ctx.font = `500 42px ${FONT}`;
  if (subtitle) ctx.fillText(wrap(ctx, subtitle, 900, 1)[0], 90, y + 4);
  else y -= 66;
  if (rating !== undefined) drawStars(ctx, rating, 90, y + 44, 46);

  ctx.font = `500 36px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(wrap(ctx, line, 900, 1)[0], 90, y + 78 + i * 50));
  ctx.font = `500 34px ${FONT}`;
  ctx.fillText(`${location.host}${path}`, 90, 1800);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not make the image. Try again."))), "image/png")
  );
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  const shown = lines.slice(0, maxLines);
  let last = shown[shown.length - 1];
  const cut = lines.length > maxLines;
  while (last.length > 1 && ctx.measureText(cut ? `${last}…` : last).width > width) last = last.slice(0, -1);
  shown[shown.length - 1] = cut || last !== lines[shown.length - 1] ? `${last.trimEnd()}…` : last;
  return shown;
}

function drawStars(ctx: CanvasRenderingContext2D, rating: number, x: number, y: number, size: number) {
  const star = new Path2D("M12 1.8l3.1 6.5 7.1.9-5.200 4.900 1.300 7L12 17.700l-6.300 3.400 1.300-7L1.800 9.200l7.100-.9z");
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(x + i * size * 1.12, y);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fill(star);
    ctx.beginPath();
    ctx.rect(0, 0, 24 * Math.max(0, Math.min(1, rating - i)), 24);
    ctx.clip();
    ctx.fillStyle = "#000";
    ctx.fill(star);
    ctx.restore();
  }
}

/** Opens the phone's share sheet, or saves the picture where there is none. */
export async function sharePoster(poster: Poster): Promise<"shared" | "saved" | "cancelled"> {
  const blob = await storyImage(poster);
  const name = `${poster.title.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "print"}.png`;
  const file = new File([blob], name, { type: "image/png" });

  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }

  saveFile(blob, name);
  return "saved";
}

/** Puts a file in the person's downloads. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Opens the phone's share sheet for a link, or copies it where there is none. */
export async function shareLink(text: string, url: string): Promise<string> {
  if (matchMedia("(pointer: coarse)").matches && navigator.share) {
    try {
      await navigator.share({ text, url });
      return "";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "Copied. Paste it in your group chat.";
  } catch {
    return `Copy this link: ${url}`;
  }
}

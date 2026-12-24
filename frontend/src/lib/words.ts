import { useEffect } from "react";
import { formOf, type Form } from "../../../shared/print-engine.mjs";
import type { Art, Print } from "../types";

export const FORMS: Record<Form, { one: string; many: string; mood: string }> = {
  tide: { one: "Tide", many: "Tides", mood: "calm and heavy" },
  ring: { one: "Ring", many: "Rings", mood: "calm and light" },
  storm: { one: "Storm", many: "Storms", mood: "wild and heavy" },
  bloom: { one: "Bloom", many: "Blooms", mood: "wild and light" },
};

export const formFor = (art: Art) => FORMS[formOf(art.energy, art.light)];

// Listening dates are plain days, so read them without shifting time zones.
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
export const monthOf = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });

/** "3 hours ago", or the date once it is more than a week old. */
export function ago(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${plural(minutes, "minute")} ago`;
  if (minutes < 1440) return `${plural(Math.floor(minutes / 60), "hour")} ago`;
  if (minutes < 10080) return `${plural(Math.floor(minutes / 1440), "day")} ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

/** Today where the person is, as 2026-12-22. */
export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function duration(ms: number) {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function listenText(n: number) {
  if (n < 2) return "";
  const names = ["Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth"];
  return `${names[n - 2] ?? `Number ${n}`} listen`;
}

export function printLabel(print: Pick<Print, "albumName" | "artistName" | "art">, by?: string) {
  return `Print of ${print.albumName} by ${print.artistName}${by ? `, heard by ${by}` : ""}. ${formFor(print.art).one}, ${print.art.rating} out of 5.`;
}

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | MusicART` : "MusicART: every album you hear, drawn";
  }, [title]);
}

/** Short titles spread out, long ones tighten up, like the spine of a record. */
export function titleWidth(title: string) {
  const width = title.length <= 14 ? "title-wide" : title.length <= 30 ? "" : "title-tight";
  return /\p{M}/u.test(title.normalize("NFC")) ? `${width} title-tall` : width;
}

/** An album's name as people say it, without "(Original Motion Picture Soundtrack)". */
export const shortName = (name: string) =>
  name.replace(/\s*[([][^)\]]*(soundtrack|deluxe|edition|remaster|expanded)[^)\]]*[)\]]/gi, "").replace(/ - (Single|EP)$/i, "") || name;

/** "Manan Bhardwaj, Vishal Mishra, Pritam and 10 more", when an album credits a crowd. */
export function shortCredit(artistName: string) {
  const names = artistName.split(/, | & /);
  return names.length > 4 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : artistName;
}

/** Splits "Rockstar (Original Motion Picture Soundtrack)" into its name and the rest. */
export function splitName(name: string): [string, string] {
  const kind = / - (Single|EP)$/i.exec(name);
  const title = kind ? name.slice(0, kind.index) : name;
  const [, main, rest] = /^(.+?)\s*[([]([^()[\]]+)[)\]]$/.exec(title) ?? [];
  return main ? [main, rest] : [title, kind?.[1] ?? ""];
}

/**
 * How big a title can be and still fit, in hundredths of the screen's width:
 * the size it would like, and the most its longest word allows.
 */
export function titleSize(title: string): [number, number] {
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length), 4);
  const lines = title.length <= 14 ? 1 : title.length <= 36 ? 2 : 3;
  const most = 138 / longest;
  return [Math.min(13, most, 150 / (title.length / lines + 1)), Math.min(26, most)];
}

/** "31 hours", for how much music a year held. */
export function musicTime(seconds: number) {
  const hours = seconds / 3600;
  return hours < 2 ? plural(Math.round(seconds / 60), "minute") : plural(Math.round(hours), "hour");
}

/** The year people are looking back on: this one in December, the last one in January. */
export function yearInReview(now = new Date()) {
  if (now.getMonth() === 11) return now.getFullYear();
  return now.getMonth() === 0 ? now.getFullYear() - 1 : null;
}

/** "4 days left", for the end of a club's week. */
export function timeLeft(iso: string) {
  const hours = (new Date(iso).getTime() - Date.now()) / 3600000;
  if (hours <= 0) return "Time is up";
  if (hours < 1) return "Less than an hour left";
  if (hours < 36) return `${plural(Math.round(hours), "hour")} left`;
  return `${plural(Math.round(hours / 24), "day")} left`;
}

import { formOf } from "../../../shared/print-engine.mjs";
import type { Print } from "../types";
import { FORMS } from "./words";

const names = (prints: Print[]) => {
  const all = prints.map((print) => print.user.username);
  return all.length === 1 ? all[0] : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
};

/** A few things worth arguing about after a reveal. */
export function compare(prints: Print[]): string[] {
  if (prints.length < 2) return [];
  const lines: string[] = [];

  const byRating = [...prints].sort((a, b) => b.art.rating - a.art.rating);
  const best = byRating[0];
  const worst = byRating[byRating.length - 1];
  const gap = best.art.rating - worst.art.rating;
  if (gap >= 1.5) lines.push(`${best.user.username} gave it ${best.art.rating}. ${worst.user.username} gave it ${worst.art.rating}.`);
  else if (gap === 0) lines.push(`Everyone gave it ${best.art.rating}.`);
  else lines.push(`You nearly agreed: every rating was between ${worst.art.rating} and ${best.art.rating}.`);

  const bySong = new Map<string, Print[]>();
  for (const print of prints) {
    if (print.favouriteTrackName) bySong.set(print.favouriteTrackName, [...(bySong.get(print.favouriteTrackName) ?? []), print]);
  }
  const [song, fans] = [...bySong].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (song && fans && fans.length > 1) {
    lines.push(fans.length === prints.length ? `Everyone picked ${song}.` : `${names(fans)} picked the same song, ${song}.`);
  } else if (bySong.size === prints.length) {
    lines.push("Nobody picked the same song.");
  }

  let far: [Print, Print] | null = null;
  let distance = 0;
  for (const a of prints) {
    for (const b of prints) {
      const d = Math.hypot(a.art.energy - b.art.energy, a.art.light - b.art.light);
      if (d > distance) [far, distance] = [[a, b], d];
    }
  }
  const form = (print: Print) => formOf(print.art.energy, print.art.light);
  if (prints.every((print) => form(print) === form(prints[0]))) lines.push(`You all drew ${FORMS[form(prints[0])].many.toLowerCase()}.`);
  else if (far && form(far[0]) !== form(far[1])) {
    lines.push(`${far[0].user.username} heard a ${FORMS[form(far[0])].one.toLowerCase()} where ${far[1].user.username} heard a ${FORMS[form(far[1])].one.toLowerCase()}.`);
  }
  return lines;
}

import { useSyncExternalStore } from "react";
import type { Pick } from "../types";
import { api } from "./api";

// Four favourites picked but not yet on a gallery. They wait in the browser, so
// nobody needs an account to make the picture.

const KEY = "musicart_four";
export const FOUR = 4;
const listeners = new Set<() => void>();
let draft: Pick[] | null = read();

function read(): Pick[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(saved) ? saved.slice(0, FOUR) : null;
  } catch {
    return null;
  }
}

export function setFourDraft(next: Pick[] | null) {
  draft = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage can be blocked. The picks then last until the tab closes.
  }
  listeners.forEach((listener) => listener());
}

export function useFourDraft() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => draft
  );
}

/** Puts four on the signed-in person's gallery. */
export async function saveFour(picks: Pick[]) {
  const four = picks.map(({ albumId, art }) => ({ albumId, energy: art.energy, light: art.light, seed: art.seed }));
  await api("/auth/me/four", { method: "PUT", body: { four } });
  setFourDraft(null);
}

/** After signing in: keep what was picked, unless their gallery already has four. */
export async function claimFour() {
  if (!draft?.length) return;
  try {
    const { four } = await api<{ four: Pick[] }>("/auth/me/four");
    if (!four.length) await saveFour(draft);
  } catch {
    // They stay in the browser, and the page for picking shows them.
  }
}

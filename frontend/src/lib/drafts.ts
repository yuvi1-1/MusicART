import { useSyncExternalStore } from "react";
import type { Art, LogInput } from "../types";
import { api } from "./api";

// Prints made before signing up. They wait in the browser and move into the
// person's gallery as soon as they have an account.

export interface Draft {
  id: string;
  albumName: string;
  artistName: string;
  art: Art;
  input: LogInput;
}

const KEY = "musicart_drafts";
const listeners = new Set<() => void>();
let drafts: Draft[] = read();

function read(): Draft[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function save(next: Draft[]) {
  drafts = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage can be blocked. Drafts then last until the tab closes.
  }
  listeners.forEach((listener) => listener());
}

export function addDraft(draft: Omit<Draft, "id">) {
  save([...drafts, { ...draft, id: `${Date.now()}` }]);
}

export function removeDraft(id: string) {
  save(drafts.filter((draft) => draft.id !== id));
}

/** Send waiting prints to the server. Any that fail stay as drafts. */
export async function claimDrafts() {
  for (const draft of [...drafts]) {
    try {
      await api("/prints", { method: "POST", body: draft.input });
      removeDraft(draft.id);
    } catch {
      return false;
    }
  }
  return true;
}

export function useDrafts() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => drafts
  );
}

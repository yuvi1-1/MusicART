import type { Art } from "../../shared/print-engine.mjs";

export type { Art };

export interface AlbumSummary {
  albumId: string;
  name: string;
  artistName: string;
  artworkUrl: string;
  genre: string;
  releaseDate?: string;
  albumUrl: string;
}

export interface Track {
  id: string;
  name: string;
  durationMs: number;
  previewUrl: string;
}

export interface Album extends AlbumSummary {
  tracks: Track[];
  palette: string[];
}

export interface Print {
  id: string;
  user: { username: string; handle: string };
  isOwner: boolean;
  albumId: string;
  albumName: string;
  artistName: string;
  favouriteTrackName: string;
  listenedOn: string;
  listenNumber: number;
  note: string;
  noteVisibility?: "everyone" | "me";
  /** Yours, and hidden from everyone else until your club finishes. */
  isSealed?: boolean;
  art: Art;
}

/** What the composer sends to the server. */
export interface LogInput {
  albumId: string;
  rating: number;
  energy: number;
  light: number;
  favouriteTrack: number | null;
  seed: number;
  listenedOn: string;
  note: string;
  noteVisibility: "everyone" | "me";
  clubId?: string;
}

export interface User {
  id: string;
  username: string;
  handle: string;
  email: string;
  bio: string;
}

export interface Favorite extends AlbumSummary {
  _id: string;
  albumName: string;
}

export interface Person {
  id: string;
  username: string;
  handle: string;
}

export interface Round {
  id: string;
  number: number;
  albumId: string;
  albumName: string;
  artistName: string;
  artworkUrl: string;
  pickedBy: string;
  endsAt: string;
}

export interface ClubDetails {
  club: {
    id: string;
    name: string;
    isOwner: boolean;
    inviteCode: string;
    isFull: boolean;
    members: Person[];
    nextPicker: Person;
  };
  current: (Round & { members: (Person & { isDone: boolean })[]; myPrint: Print | null; canCancel: boolean }) | null;
  past: (Round & { prints: Print[] })[];
}

export interface ClubSummary {
  id: string;
  name: string;
  memberCount: number;
  round: { id: string; albumId: string; albumName: string; isOpen: boolean } | null;
  iAmDone: boolean;
  waitingFor: number;
}

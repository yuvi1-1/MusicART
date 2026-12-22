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

import { useSyncExternalStore } from "react";
import type { AlbumSummary, Track } from "../types";
import { splitName } from "./words";

// Where people listen to whole songs. Most apps have no free way to look up
// an exact album, so those open on a search for it, which always works.

export interface FullAlbumIds {
  spotifyId?: string | null;
  youtubeId?: string | null;
}

export interface MusicApp {
  id: string;
  name: string;
  album: (album: AlbumSummary, ids?: FullAlbumIds) => string;
  song: (album: AlbumSummary, track: Track) => string;
  artist: (name: string) => string;
}

// Film albums can credit a dozen artists, and searching for all of them finds nothing.
const oneArtist = ({ artistName }: AlbumSummary) => (artistName.length > 40 ? artistName.split(/,|&/)[0].trim() : artistName);
const albumWords = (album: AlbumSummary) => encodeURIComponent(`${splitName(album.name)[0]} ${oneArtist(album)}`);
const songWords = (album: AlbumSummary, track: Track) => encodeURIComponent(`${splitName(track.name)[0]} ${oneArtist(album)}`);

function appleSong(album: AlbumSummary, track: Track) {
  if (!album.albumUrl) return `https://music.apple.com/search?term=${songWords(album, track)}`;
  const url = new URL(album.albumUrl);
  url.searchParams.set("i", track.id);
  return url.href;
}

export const APPS: MusicApp[] = [
  {
    id: "spotify",
    name: "Spotify",
    album: (album, ids) => (ids?.spotifyId ? `https://open.spotify.com/album/${ids.spotifyId}` : `https://open.spotify.com/search/${albumWords(album)}/albums`),
    song: (album, track) => `https://open.spotify.com/search/${songWords(album, track)}/tracks`,
    artist: (name) => `https://open.spotify.com/search/${encodeURIComponent(name)}/artists`,
  },
  {
    id: "youtube",
    name: "YouTube Music",
    album: (album, ids) => (ids?.youtubeId ? `https://music.youtube.com/playlist?list=${ids.youtubeId}` : `https://music.youtube.com/search?q=${albumWords(album)}`),
    song: (album, track) => `https://music.youtube.com/search?q=${songWords(album, track)}`,
    artist: (name) => `https://music.youtube.com/search?q=${encodeURIComponent(name)}`,
  },
  {
    id: "apple",
    name: "Apple Music",
    album: (album) => album.albumUrl || `https://music.apple.com/search?term=${albumWords(album)}`,
    song: appleSong,
    artist: (name) => `https://music.apple.com/search?term=${encodeURIComponent(name)}`,
  },
  {
    id: "jiosaavn",
    name: "JioSaavn",
    album: (album) => `https://www.jiosaavn.com/search/album/${albumWords(album)}`,
    song: (album, track) => `https://www.jiosaavn.com/search/song/${songWords(album, track)}`,
    artist: (name) => `https://www.jiosaavn.com/search/artist/${encodeURIComponent(name)}`,
  },
  {
    id: "amazon",
    name: "Amazon Music",
    album: (album) => `https://music.amazon.com/search/${albumWords(album)}`,
    song: (album, track) => `https://music.amazon.com/search/${songWords(album, track)}`,
    artist: (name) => `https://music.amazon.com/search/${encodeURIComponent(name)}`,
  },
];

// The app someone picks is remembered on their device, and offered first.
const KEY = "musicart_app";
const listeners = new Set<() => void>();
let chosen: string | null = null;
try {
  chosen = localStorage.getItem(KEY);
} catch {
  // Storage can be blocked. The choice then lasts until the tab closes.
}

export function chooseApp(id: string) {
  chosen = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // As above.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The person's app, or null if they have not picked one. */
export function useChosenApp() {
  const id = useSyncExternalStore(subscribe, () => chosen);
  return APPS.find((app) => app.id === id) ?? null;
}

import type { Album, Art } from "../types";

/** The album as nobody in particular heard it: calm, light and finished. */
export const plainArt = (album: Album, mood: Partial<Pick<Art, "energy" | "light">> = {}): Art => ({
  palette: album.palette,
  bands: album.tracks.map((track) => Math.round(track.durationMs / 1000) || 180),
  energy: 0.2,
  light: 0.8,
  rating: 5,
  favouriteTrack: null,
  seed: Number(album.albumId) % 65536,
  ...mood,
});

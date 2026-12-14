import { API_BASE_URL } from "./config";
import type { Album, Track } from "../types/music";

const API_URL = `${API_BASE_URL}/api/music`;

export async function searchAlbums(query: string): Promise<Album[]> {
  const response = await fetch(`${API_URL}/search?q=${encodeURIComponent(query)}`);

  if (!response.ok) {
    throw new Error("Failed to search albums");
  }

  return response.json();
}

export async function getAlbumTracks(albumId: string): Promise<Track[]> {
  const response = await fetch(`${API_URL}/albums/${albumId}/tracks`);

  if (!response.ok) {
    throw new Error("Failed to fetch album tracks");
  }

  return response.json();
}
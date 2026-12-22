import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Album } from "../types";

// Plays Apple's 30-second song previews. Apple allows this on pages about the
// music, beside a link to it and a credit, so the player bar always shows both
// and stops when the person leaves those pages.
// https://performance-partners.apple.com/search-api

export interface Playing {
  album: Album;
  track: number;
  isPaused: boolean;
  /** The clip would not load. */
  hasFailed: boolean;
}

const listeners = new Set<() => void>();
let playing: Playing | null = null;
let audio: HTMLAudioElement | null = null;
let context: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let samples: Uint8Array<ArrayBuffer> | null = null;

function set(next: Playing | null) {
  playing = next;
  listeners.forEach((listener) => listener());
}
const change = (changes: Partial<Playing>) => playing && set({ ...playing, ...changes });

export const wantsLessMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function getAudio() {
  if (audio) return audio;
  audio = new Audio();
  audio.addEventListener("ended", () => playNext());
  audio.addEventListener("play", () => change({ isPaused: false }));
  audio.addEventListener("pause", () => !audio!.ended && change({ isPaused: true }));

  // Reading the sound wave lets the print move with it. On iPhones this would
  // make songs obey the silent switch, so there the print only fills in.
  if (!wantsLessMotion() && !/iPhone|iPad/.test(navigator.userAgent) && window.AudioContext) {
    audio.crossOrigin = "anonymous";
    context = new AudioContext();
    analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    samples = new Uint8Array(analyser.fftSize);
    context.createMediaElementSource(audio).connect(analyser);
    analyser.connect(context.destination);
  }
  return audio;
}

export function playTrack(album: Album, track: number) {
  const url = album.tracks[track]?.previewUrl;
  if (!url) return;
  if (playing?.album.albumId === album.albumId && playing.track === track && !playing.hasFailed) return togglePause();
  const player = getAudio();
  void context?.resume();
  set({ album, track, isPaused: false, hasFailed: false });
  player.src = url;
  player.play().catch((error: Error) => {
    // Picking another song stops this one loading, which is not a problem.
    if (error.name !== "AbortError") change({ isPaused: true, hasFailed: true });
  });
}

export function togglePause() {
  if (!audio || !playing) return;
  if (audio.paused) {
    void context?.resume();
    audio.play().catch(() => change({ isPaused: true, hasFailed: true }));
  } else audio.pause();
}

export function playNext() {
  if (!playing) return;
  const { album, track } = playing;
  const next = album.tracks.findIndex((song, i) => i > track && song.previewUrl);
  if (next === -1) stop();
  else playTrack(album, next);
}

export function stop() {
  audio?.pause();
  if (playing) set(null);
}

/** How much of the clip has played, 0 to 1. */
export const played = () => (audio?.duration ? audio.currentTime / audio.duration : 0);

/** The sound wave right now, 128 being silence, or null if it cannot be read. */
export function soundWave() {
  if (!analyser || !samples || !playing || playing.isPaused) return null;
  analyser.getByteTimeDomainData(samples);
  return samples;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePlaying = () => useSyncExternalStore(subscribe, () => playing);

/** Which track of this album is playing, or null. */
export function usePlayingTrack(albumId?: string) {
  const now = usePlaying();
  return now && now.album.albumId === albumId ? now.track : null;
}

/** Runs before every frame the browser draws, while `isOn`. */
export function useEachFrame(isOn: boolean, draw: () => void) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => {
    if (!isOn) return;
    let frame = 0;
    const step = () => {
      latest.current();
      frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [isOn]);
}

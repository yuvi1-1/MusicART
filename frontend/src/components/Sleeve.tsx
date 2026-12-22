import { useEffect, useRef, useState } from "react";
import { bandColour } from "../../../shared/print-engine.mjs";
import type { Album } from "../types";
import { duration } from "../lib/words";

interface Props {
  album: Album;
  favourite?: number | null;
  onPick?: (track: number | null) => void;
}

/**
 * The back of the record sleeve: the track list in the album's own colours.
 * Each bar matches that song's band in the print. With onPick, tapping a song
 * makes it the favourite. Without it, songs with a clip can be played.
 */
function Sleeve({ album, favourite = null, onPick }: Props) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [paper, , , accent, ink] = album.palette;
  const longest = Math.max(...album.tracks.map((track) => track.durationMs), 1);

  useEffect(() => () => audio.current?.pause(), []);

  function play(id: string, url: string) {
    audio.current?.pause();
    if (playing === id) return setPlaying(null);
    audio.current = new Audio(url);
    audio.current.onended = () => setPlaying(null);
    audio.current.play().then(() => setPlaying(id), () => setPlaying(null));
  }

  return (
    <ol className="sleeve" style={{ background: paper, color: ink }}>
      {album.tracks.map((track, i) => {
        const picked = favourite === i;
        const row = (
          <>
            <span className="sleeve-name">{track.name}</span>
            <span className="sleeve-time">{duration(track.durationMs)}</span>
            <span className="sleeve-bar" style={{ width: `${(track.durationMs / longest) * 100}%`, background: bandColour(album.palette, album.tracks.length, i, favourite) }} />
          </>
        );
        if (onPick) {
          return (
            <li key={track.id}>
              <button type="button" aria-pressed={picked} className={picked ? "is-picked" : ""} onClick={() => onPick(picked ? null : i)}>
                {row}
              </button>
            </li>
          );
        }
        return (
          <li key={track.id}>
            {track.previewUrl ? (
              <button type="button" aria-label={`${playing === track.id ? "Stop" : "Play a clip of"} ${track.name}`} onClick={() => play(track.id, track.previewUrl)}
                style={playing === track.id ? { color: accent } : undefined}>
                {row}
              </button>
            ) : (
              <div>{row}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default Sleeve;

import { useRef } from "react";
import { bandColour } from "../../../shared/print-engine.mjs";
import type { Album } from "../types";
import { played, playTrack, useEachFrame, usePlaying } from "../lib/player";
import { duration } from "../lib/words";
import { Icon } from "./PlayerBar";

interface Props {
  album: Album;
  favourite?: number | null;
  onPick?: (track: number | null) => void;
}

/**
 * The back of the record sleeve: the track list in the album's own colours.
 * Each bar matches that song's band in the print. With onPick, tapping a song
 * makes it the favourite. Without it, tapping a song plays its preview.
 */
function Sleeve({ album, favourite = null, onPick }: Props) {
  const now = usePlaying();
  const fill = useRef<HTMLSpanElement>(null);
  const [paper, , , accent, ink] = album.palette;
  const longest = Math.max(...album.tracks.map((track) => track.durationMs), 1);
  const playing = !onPick && now?.album.albumId === album.albumId ? now.track : null;

  useEachFrame(playing !== null, () => {
    if (fill.current) fill.current.style.transform = `scaleX(${played()})`;
  });

  return (
    <ol className={onPick ? "sleeve" : "sleeve sleeve-plays"} style={{ background: paper, color: ink }}>
      {album.tracks.map((track, i) => {
        const picked = favourite === i;
        const isPlaying = playing === i;
        const row = (
          <>
            {!onPick && track.previewUrl && <Icon name={isPlaying && !now?.isPaused ? "pause" : "play"} />}
            <span className="sleeve-name">{track.name}</span>
            <span className="sleeve-time">{duration(track.durationMs)}</span>
            <span className="sleeve-bar" style={{ width: `${(track.durationMs / longest) * 100}%`, background: bandColour(album.palette, album.tracks.length, i, favourite) }}>
              {isPlaying && <span ref={fill} style={{ background: accent }} />}
            </span>
          </>
        );
        if (onPick) {
          return (
            <li key={track.id}>
              <button type="button" aria-pressed={picked} className={picked ? "is-picked" : ""} onClick={() => onPick(picked ? null : i)}>{row}</button>
            </li>
          );
        }
        return (
          <li key={track.id}>
            {track.previewUrl ? (
              <button type="button" className={isPlaying ? "is-playing" : ""} onClick={() => playTrack(album, i)}
                aria-label={`${isPlaying && !now?.isPaused ? "Pause" : "Play a preview of"} ${track.name}`}>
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

import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { APPS, useChosenApp } from "../lib/apps";
import { played, playNext, stop, togglePause, useEachFrame, usePlaying } from "../lib/player";

const ICONS = {
  play: "M7 4l13 8-13 8z",
  pause: "M6 4h4.500v16H6zM13.500 4H18v16h-4.500z",
  next: "M5 4l10 8-10 8zM16.500 4H19v16h-2.500z",
  close: "M5.300 3.900l6.700 6.700 6.700-6.700 1.400 1.400-6.700 6.700 6.700 6.700-1.400 1.400-6.700-6.700-6.700 6.700-1.400-1.400 6.700-6.700-6.700-6.700z",
};

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

/** What is playing, where to hear all of it, and the credit Apple asks for. */
function PlayerBar() {
  const now = usePlaying();
  const { pathname } = useLocation();
  const app = useChosenApp() ?? APPS[0];
  const line = useRef<HTMLSpanElement>(null);
  const isMusicPage = /^\/(album|artist|p)\//.test(pathname);

  useEffect(() => {
    if (!isMusicPage) stop();
  }, [isMusicPage]);
  useEachFrame(Boolean(now), () => {
    if (line.current) line.current.style.transform = `scaleX(${played()})`;
  });

  if (!now || !isMusicPage) return null;
  const { album, isPaused, hasFailed } = now;
  const track = album.tracks[now.track];
  const [paper, , , accent, ink] = album.palette;
  const apple = APPS.find((other) => other.id === "apple")!;

  return (
    <aside className="player" aria-label="Player" style={{ background: ink, color: paper }}>
      <span className="player-line"><span ref={line} style={{ background: accent }} /></span>
      <button type="button" aria-label={isPaused ? "Play" : "Pause"} onClick={togglePause}><Icon name={isPaused ? "play" : "pause"} /></button>
      <button type="button" aria-label="Next song" onClick={playNext}><Icon name="next" /></button>
      <p className="player-song" aria-live="polite">
        <b>{track.name}</b>
        {hasFailed ? <span>This clip would not play. Try the next song.</span> : <Link to={`/album/${album.albumId}`}>{album.name}, {album.artistName}</Link>}
      </p>
      <p className="player-credit">
        Preview provided courtesy of iTunes. <a href={apple.song(album, track)} target="_blank" rel="noreferrer">Get it on Apple Music</a>
      </p>
      {app.id !== "apple" && (
        <a className="player-app" href={app.song(album, track)} target="_blank" rel="noreferrer" onClick={stop}>Whole song on {app.name}</a>
      )}
      <button type="button" aria-label="Close player" onClick={stop}><Icon name="close" /></button>
    </aside>
  );
}

export default PlayerBar;

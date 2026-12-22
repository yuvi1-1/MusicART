import { useEffect, useRef, useState, type MouseEvent } from "react";
import { layoutPrint, SHEET_WIDTH, type PrintLayout } from "../../../shared/print-engine.mjs";
import { detailFor, paintLit, trackAt } from "../lib/litPrint";
import { played, playTrack, soundWave, useEachFrame, usePlaying } from "../lib/player";
import type { Album, Art } from "../types";
import PrintCanvas from "./PrintCanvas";

interface Props {
  /** Leave out while it is loading. */
  album?: Album;
  art: Art;
  label: string;
  drawOn?: boolean;
}

/** A print you can play: press a band to hear its song. The song list does the same for keyboards. */
function PlayablePrint({ album, art, label, drawOn }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const layout = useRef<{ art: Art; detail: number; lines: PrintLayout } | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const now = usePlaying();
  const playing = album && now?.album.albumId === album.albumId ? now.track : null;
  const lit = pointed ?? playing;

  // Track lengths come from the album, so a print made before Apple changed
  // the track list may not match it any more.
  const canPlay = album?.tracks.length === art.bands.length && album.tracks.some((track) => track.previewUrl);

  function getLayout() {
    const detail = detailFor(sheet.current!.clientWidth);
    if (layout.current?.art !== art || layout.current.detail !== detail) layout.current = { art, detail, lines: layoutPrint(art, detail) };
    return layout.current.lines;
  }

  function draw() {
    const canvas = light.current;
    const base = sheet.current?.querySelector<HTMLCanvasElement>(".print");
    if (!canvas || !base?.width || lit === null) return;
    if (canvas.width !== base.width) {
      canvas.width = base.width;
      canvas.height = base.height;
    }
    const isPlaying = lit === playing;
    paintLit(canvas.getContext("2d")!, getLayout(), {
      base,
      track: lit,
      progress: isPlaying ? played() : 0,
      accent: art.palette[art.favouriteTrack === lit ? 4 : 3],
      wave: isPlaying ? soundWave() : null,
    });
  }

  useEachFrame(playing !== null && lit === playing && !now?.isPaused, draw);
  useEffect(draw);

  function trackUnder(event: MouseEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = SHEET_WIDTH / box.width;
    return trackAt(getLayout(), (event.clientX - box.left) * scale, (event.clientY - box.top) * scale);
  }

  return (
    <figure className={canPlay ? "playable" : ""}>
      <div
        ref={sheet}
        className={lit === null ? "playable-sheet" : "playable-sheet is-lit"}
        onPointerMove={(event) => canPlay && event.pointerType === "mouse" && setPointed(trackUnder(event))}
        onPointerLeave={() => setPointed(null)}
        onClick={(event) => {
          const track = canPlay ? trackUnder(event) : null;
          if (track !== null) playTrack(album!, track);
        }}
      >
        <PrintCanvas art={art} label={label} drawOn={drawOn} />
        <canvas ref={light} aria-hidden="true" />
      </div>
      {canPlay && <figcaption>{lit === null ? "Press a band to hear its song" : album.tracks[lit]?.name}</figcaption>}
    </figure>
  );
}

export default PlayablePrint;

import { useState, type PointerEvent } from "react";
import type { Art } from "../types";
import { formFor } from "../lib/words";
import PrintCanvas from "./PrintCanvas";

interface Props {
  art: Art;
  label: string;
  onMood: (energy: number, light: number) => void;
  drawOn?: boolean;
  /** Let a finger scroll the page past the print. Taps still set the mood. */
  scrollPast?: boolean;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** The print is its own mood control: drag across it and it redraws. */
function MoodPrint({ art, label, onMood, drawOn, scrollPast = false }: Props) {
  const [dragging, setDragging] = useState(false);

  function move(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    onMood(clamp(1 - (event.clientY - box.top) / box.height), clamp((event.clientX - box.left) / box.width));
  }

  return (
    <div className="mood">
      <span className="mood-top" aria-hidden="true">Wild</span>
      <span className="mood-left" aria-hidden="true">Heavy</span>
      <div
        className="mood-sheet"
        style={{ touchAction: scrollPast ? "pan-y" : "none" }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
          move(event);
        }}
        onPointerMove={(event) => dragging && move(event)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <PrintCanvas art={art} label={label} quick={dragging} drawOn={drawOn} />
        <span className="mood-dot" aria-hidden="true" style={{ left: `${art.light * 100}%`, top: `${(1 - art.energy) * 100}%` }} />
      </div>
      <span className="mood-right" aria-hidden="true">Light</span>
      <span className="mood-bottom" aria-hidden="true">Calm</span>

      {/* The same control for keyboards and screen readers. */}
      <div className="mood-keys">
        <label>
          Calm to wild
          <input type="range" min="0" max="100" value={Math.round(art.energy * 100)} aria-valuetext={formFor(art).mood}
            onChange={(event) => onMood(Number(event.target.value) / 100, art.light)} />
        </label>
        <label>
          Heavy to light
          <input type="range" min="0" max="100" value={Math.round(art.light * 100)} aria-valuetext={formFor(art).mood}
            onChange={(event) => onMood(art.energy, Number(event.target.value) / 100)} />
        </label>
      </div>
    </div>
  );
}

export default MoodPrint;

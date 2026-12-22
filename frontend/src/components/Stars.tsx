import type { KeyboardEvent, PointerEvent } from "react";

const STAR = "M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.300 3.400 1.300-7L1.800 9.200l7.100-.9z";

function Row({ rating }: { rating: number }) {
  return (
    <svg viewBox="0 0 132 24" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <g key={i} transform={`translate(${i * 27} 0)`}>
            <path d={STAR} className="star-empty" />
            {fill > 0 && <path d={STAR} className="star-full" style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }} />}
          </g>
        );
      })}
    </svg>
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} out of 5 stars`}>
      <Row rating={rating} />
    </span>
  );
}

/** Tap or drag for half stars. Arrow keys work too. */
export function StarInput({ value, onChange }: { value: number; onChange: (rating: number) => void }) {
  const set = (rating: number) => onChange(Math.max(0.5, Math.min(5, rating)));

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    set(Math.ceil(((event.clientX - box.left) / box.width) * 10) / 2);
  }

  function key(event: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 };
    if (event.key in steps) set(value + steps[event.key]);
    else if (event.key === "Home") set(0.5);
    else if (event.key === "End") set(5);
    else return;
    event.preventDefault();
  }

  return (
    <div className="star-input">
      <div
        className="stars stars-large"
        role="slider"
        tabIndex={0}
        aria-label="Rating"
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={value}
        aria-valuetext={`${value} out of 5 stars`}
        onKeyDown={key}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          point(event);
        }}
        onPointerMove={(event) => event.buttons > 0 && point(event)}
      >
        <Row rating={value} />
      </div>
      <span className="star-number" aria-hidden="true">{value.toFixed(1)}</span>
    </div>
  );
}

import { useEffect, useRef } from "react";
import { layoutPrint, paintPrint, type PrintLayout } from "../../../shared/print-engine.mjs";
import type { Art, RingArt } from "../types";

interface Props {
  art: Art | RingArt;
  label: string;
  /** Draw the print on, track by track, the first time it appears. */
  drawOn?: boolean;
  /** Use fewer lines while the person is dragging, so it keeps up. */
  quick?: boolean;
}

const DRAW_ON_MS = 2200;

/** One print, sharp at any size. Waits until it is on screen before drawing. */
function PrintCanvas({ art, label, drawOn = false, quick = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = useRef(false);

  useEffect(() => {
    const element = canvas.current!;
    const layouts = new Map<number, PrintLayout>();
    let visible = false;
    let frame = 0;

    const paint = (progress = 1) => {
      const cssWidth = element.clientWidth;
      if (!cssWidth) return;
      const width = Math.round(cssWidth * Math.min(window.devicePixelRatio || 1, 2));
      if (element.width !== width) {
        element.width = width;
        element.height = Math.round(width * 1.25);
      }
      // Small prints get fewer lines, because too many blur together.
      const detail = quick ? 0.4 : cssWidth > 330 ? 1 : cssWidth > 180 ? 0.6 : 0.4;
      const ctx = element.getContext("2d")!;
      if (!layouts.has(detail)) layouts.set(detail, layoutPrint(art, detail));
      paintPrint(ctx, layouts.get(detail)!, { width, progress });
    };

    const show = () => {
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!drawOn || drawn.current || still) return paint();
      drawn.current = true;
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / DRAW_ON_MS);
        paint(progress);
        if (progress < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !visible) {
          visible = true;
          show();
        }
      },
      { rootMargin: "600px" }
    );
    const resized = new ResizeObserver(() => visible && element.width !== 0 && paint());
    seen.observe(element);
    resized.observe(element);
    return () => {
      seen.disconnect();
      resized.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [art, drawOn, quick]);

  // Shown until the drawing is ready.
  const papers = "papers" in art ? art.papers : [art.palette[0]];
  const paper = papers.length > 1 ? `linear-gradient(90deg, ${papers[0]} 50%, ${papers[1]} 50%)` : papers[0];

  return <canvas ref={canvas} className="print" role="img" aria-label={label} aria-hidden={!label || undefined} style={{ background: paper }} />;
}

export default PrintCanvas;

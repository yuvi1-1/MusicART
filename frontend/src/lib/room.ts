import { useLayoutEffect } from "react";

// A page about one record takes on that record's colours, header and all, like
// walking into its sleeve. Everything on the page already uses the variables in
// index.css, so changing them on the page itself is enough.

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
const brightness = (hex: string) => {
  const [r, g, b] = channels(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Black or white, whichever reads better on a colour. */
export const textOn = (hex: string) => (brightness(hex) > 0.18 ? "#000000" : "#ffffff");

function coloursOf([paper, , , accent, ink]: string[]): Record<string, string> {
  const isDark = brightness(paper) < brightness(ink);
  return {
    "--wall": paper,
    "--wall-deep": mix(paper, ink, 0.13),
    "--paper": mix(paper, isDark ? "#000000" : "#ffffff", isDark ? 0.3 : 0.6),
    "--ink": ink,
    "--on-ink": paper,
    "--quiet": mix(ink, paper, 0.2),
    "--line": mix(paper, ink, 0.38),
    "--link": ink,
    "--button": accent,
    "--button-deep": mix(accent, ink, 0.25),
    "--on-button": textOn(accent),
    "--alert": ink,
  };
}

let leaving = 0;

/**
 * Paint the whole page in a record's colours until the person leaves it.
 * Only fade where one record gives way to another: text is hard to read
 * halfway through.
 */
export function useRoom(palette?: string[], fades = false) {
  const key = palette?.length === 5 ? palette.join() : "";
  useLayoutEffect(() => {
    if (!key) return;
    clearTimeout(leaving);
    const colours = coloursOf(key.split(","));
    const { style } = document.documentElement;
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    for (const [name, value] of Object.entries(colours)) style.setProperty(name, value);
    style.transition = fades ? "background-color 0.6s" : "";
    bar?.setAttribute("content", colours["--wall"]);
    return () => {
      // Wait a moment: the next page may bring colours of its own.
      leaving = window.setTimeout(() => {
        style.transition = "";
        for (const name of Object.keys(colours)) style.removeProperty(name);
        bar?.setAttribute("content", "#d3d6d8");
      }, 200);
    };
  }, [key, fades]);
}

import type { CSSProperties } from "react";

export type Palette = { bg: string; surface: string; glow: string };

export const paletteVars = (p: Palette) => `--bg:${p.bg};--surface:${p.surface};--glow:${p.glow}`;
export const paletteStyle = (p: Palette) => ({ "--bg": p.bg, "--surface": p.surface, "--glow": p.glow }) as CSSProperties;

export const defaultPalette: Palette = palette(250, 0.15);

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

function palette(h: number, s: number): Palette {
  return { bg: hslToHex(h, Math.min(s, 0.5), 0.09), surface: hslToHex(h, Math.min(s, 0.4), 0.15), glow: hslToHex(h, Math.max(s, 0.7), 0.64) };
}

/** Picks the cover's most vivid colour (from raw RGB bytes) and builds a dark page around it. */
export function paletteFromPixels(rgb: Uint8Array | Buffer): Palette {
  let best = { score: 0.12, h: 0, s: 0 }; // below this the cover is greyscale: keep the default
  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [h, s, l] = rgbToHsl(rgb[i], rgb[i + 1], rgb[i + 2]);
    const score = l < 0.15 || l > 0.9 ? 0 : s * (1 - Math.abs(l - 0.55) * 1.4);
    if (score > best.score) best = { score, h, s };
  }
  return best.s ? palette(best.h, best.s) : defaultPalette;
}

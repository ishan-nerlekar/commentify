// The dot-matrix display's text, shared by client components.

const GLYPHS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789#%&*+<>/=?";

/** 130000 → "02:10", the way the display shows time. */
export function lcdClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * `text` mid-glitch, `ms` after it started: character i has settled once ms >= start + i * gap,
 * the rest are random glyphs. Spaces never glitch, so words keep their shape.
 */
export function glitchText(text: string, start: number, gap: number, ms: number, rand = Math.random): string {
  return [...text].map((ch, i) => (ch === " " || ms >= start + i * gap ? ch : GLYPHS[Math.floor(rand() * GLYPHS.length)])).join("");
}

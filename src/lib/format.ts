export function timeAgo(date: Date | string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(date).getTime()) / 1000);
  if (s < 60) return "just now";
  const units: [number, string][] = [
    [60 * 60 * 24 * 365, "y"],
    [60 * 60 * 24 * 7, "w"],
    [60 * 60 * 24, "d"],
    [60 * 60, "h"],
    [60, "m"],
  ];
  const [size, unit] = units.find(([size]) => s >= size)!;
  return `${Math.floor(s / size)}${unit}`;
}

export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** 130000 → "2:10" */
export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const ADJ = ["quiet", "midnight", "velvet", "neon", "lofi", "golden", "static", "paper", "hazy", "late", "slow", "electric"];
const NOUN = ["bassline", "chorus", "bridge", "vinyl", "encore", "falsetto", "riff", "b_side", "outro", "hook", "reverb", "tape"];

/** A handle to start from, like "velvet_bridge_42". */
export function randomHandle(): string {
  const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
  return `${pick(ADJ)}_${pick(NOUN)}_${Math.floor(Math.random() * 90 + 10)}`;
}

import type { Pick } from "./picks";

export type Side = { picks: Pick[]; moments: { trackId: string; atMs: number }[] };
export type Match = { score: number; sharedTracks: string[]; sharedArtists: string[]; sharedMoments: { trackId: string; atMs: number }[] };

const artistsOf = (p: Pick[]) => new Set(p.flatMap((x) => x.artists.split(",").map((a) => a.trim().toLowerCase())).filter(Boolean));

/** How alike two people's ears are: shared songs count most, then shared artists, then moments marked within 3 seconds. */
export function tasteMatch(a: Side, b: Side): Match {
  const bTracks = new Set(b.picks.map((p) => p.trackId));
  const sharedTracks = a.picks.map((p) => p.trackId).filter((t) => bTracks.has(t));
  const bArtists = artistsOf(b.picks);
  const sharedArtists = [...artistsOf(a.picks)].filter((x) => bArtists.has(x));
  const sharedMoments = a.moments.filter((m) => b.moments.some((n) => n.trackId === m.trackId && Math.abs(n.atMs - m.atMs) <= 3000));
  // Never 0: even strangers get a number worth sending back.
  const score = Math.min(99, 18 + 22 * sharedTracks.length + 12 * sharedArtists.length + 4 * sharedMoments.length);
  return { score, sharedTracks, sharedArtists, sharedMoments };
}

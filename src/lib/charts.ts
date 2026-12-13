import { cacheLife } from "next/cache";
import { search } from "./spotify/cached";
import type { Hit } from "./spotify/search";

// Apple Music's public most-played charts: official, keyless, refreshed daily. There is no worldwide feed, so we
// combine ten of the biggest markets. Spotify no longer offers its charts to apps on our tier.
const STORES = ["us", "gb", "in", "br", "mx", "de", "fr", "jp", "ca", "au"];
const feed = (store: string, kind: Kind) => `https://rss.marketingtools.apple.com/api/v2/${store}/music/most-played/25/${kind}.json`;

type Kind = "albums" | "songs";
type Entry = { name: string; artistName: string };
export type ChartItem = { id: string; title: string; image: string | null; rank: number };

/** "Jailer 2 (Original Motion Picture Soundtrack)" and "AUJLA SZN 1 - EP" → "jailer 2", "aujla szn 1". */
const core = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/\s+-\s+(ep|single)$/, "")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The Spotify album or song that is this chart entry: the same title at its core, by a shared artist. A title that only starts
 * the same ("Dhurandhar" vs "Dhurandhar The Revenge") counts only with a shared artist, and a compilation only on an exact title.
 */
export function matchHit(name: string, artist: string, hits: Hit[]): Hit | null {
  const want = core(name);
  if (!want) return null;
  const various = artist === "Various Artists";
  const artists = artist.toLowerCase().split(/,|&/).map((a) => a.trim()).filter(Boolean);
  const shares = (h: Hit) => artists.some((a) => h.artists.toLowerCase().includes(a));
  const exact = hits.filter((h) => core(h.name) === want);
  return (
    exact.find((h) => various || shares(h)) ??
    (various ? null : hits.find((h) => shares(h) && (core(h.name).startsWith(want) || want.startsWith(core(h.name))))) ??
    null
  );
}

/** One worldwide ranking from several stores' charts: a title scores 26 minus its rank in each store it charts in. */
export function combine(charts: Entry[][]): Entry[] {
  const score = new Map<string, { entry: Entry; points: number }>();
  for (const chart of charts)
    chart.slice(0, 25).forEach((entry, i) => {
      const key = `${core(entry.name)}|${entry.artistName.toLowerCase().split(/,|&/)[0].trim()}`;
      const s = score.get(key) ?? { entry, points: 0 };
      s.points += 25 - i;
      score.set(key, s);
    });
  return [...score.values()].sort((a, b) => b.points - a.points).map((s) => s.entry);
}

/** This week's most-played albums or songs worldwide, found on Spotify, in chart order. Empty if no chart can be read. */
export async function topChart(kind: Kind, limit = 12): Promise<ChartItem[]> {
  "use cache";
  // One store at a time with one retry: Apple turns away bursts, and a chart missing big markets isn't worldwide.
  const charts: Entry[][] = [];
  for (const store of STORES)
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(feed(store, kind));
        if (res.ok) {
          const results = ((await res.json())?.feed?.results ?? []) as Entry[];
          if (results.length) charts.push(results);
          break;
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 400));
    }
  const entries = combine(charts);
  if (!entries.length) {
    cacheLife({ stale: 30, revalidate: 60, expire: 120 }); // try again soon
    return [];
  }
  // A few searches at a time, stopping once there are enough: Spotify rate-limits bursts.
  const found: ChartItem[] = [];
  for (let i = 0; i < Math.min(entries.length, limit + 6) && found.length < limit; i += 3) {
    const batch = await Promise.all(
      entries.slice(i, i + 3).map(async (e, j) => {
        const r = await search(`${core(e.name)} ${e.artistName.split(/,|&/)[0]}`);
        const hit = r.ok ? matchHit(e.name, e.artistName, kind === "albums" ? r.albums : r.tracks) : null;
        if (!hit) console.warn(`chart ${kind}: no Spotify match for "${e.name}" by ${e.artistName}`, r.ok ? (kind === "albums" ? r.albums : r.tracks).slice(0, 3).map((h) => `${h.name} / ${h.artists}`) : r.reason);
        return hit && { id: hit.id, title: hit.name, image: hit.image, rank: i + j + 1 };
      }),
    );
    found.push(...batch.filter((a): a is ChartItem => !!a));
  }
  // Too few matches or stores means something was failing: retry soon instead of keeping it for an hour.
  if (found.length < Math.min(4, limit) || charts.length < STORES.length - 2) cacheLife({ stale: 30, revalidate: 60, expire: 120 });
  else cacheLife("hours");
  return found.slice(0, limit);
}
